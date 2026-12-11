import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Excalidraw } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import { Trash2, Wifi, WifiOff, Save, Users, Crown } from 'lucide-react';
import { api } from '../services/api';
import type { WhiteboardResponse } from '../types/whiteboard';
import type { AuthUser } from '../types/task';

interface SabhaSadanProps {
  user: AuthUser;
  members: { id: string; name: string; color: string; role: string }[];
}

// WebSocket endpoint for live whiteboard sync.
// Set VITE_WS_URL in frontend/.env.production after you create your own
// WebSocket API (see the "Optional" section of the deployment guide).
// If it is left blank, the board still saves and loads over HTTPS —
// only live multi-user collaboration is disabled.
const WS_URL = (import.meta.env.VITE_WS_URL || '').trim();

export const SabhaSadan: React.FC<SabhaSadanProps> = ({ user, members }) => {
  const [boardData, setBoardData] = useState<WhiteboardResponse | null>(null);
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [error, setError] = useState('');
  const [showConfirmClear, setShowConfirmClear] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const excalidrawApiRef = useRef<any>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isRemoteUpdate = useRef(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const lastSavedElementsRef = useRef<string>('');

  // Load board on mount
  useEffect(() => {
    mountedRef.current = true;
    api.getWhiteboard().then(data => {
      if (mountedRef.current) {
        setBoardData(data);
        // Seed the "last saved" marker so the initial onChange is a no-op
        lastSavedElementsRef.current = JSON.stringify(data.elements || []);
      }
    }).catch(err => {
      console.error('Failed to load whiteboard:', err);
      if (mountedRef.current) setError('Failed to load whiteboard');
    });
    return () => { mountedRef.current = false; };
  }, []);

  // WebSocket connection with auto-reconnect
  useEffect(() => {
    const connect = () => {
      if (!mountedRef.current) return;
      if (!WS_URL) { setWsStatus('disconnected'); return; }
      try {
        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;

        ws.onopen = () => {
          if (mountedRef.current) setWsStatus('connected');
        };
        ws.onclose = () => {
          if (!mountedRef.current) return;
          setWsStatus('disconnected');
          reconnectTimerRef.current = setTimeout(connect, 3000);
        };
        ws.onerror = () => {
          if (mountedRef.current) setWsStatus('disconnected');
        };
        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (msg.action === 'sync' && msg.data && msg.data._from) {
              // Apply remote update to the canvas via the Excalidraw API
              isRemoteUpdate.current = true;
              if (excalidrawApiRef.current) {
                excalidrawApiRef.current.updateScene({
                  elements: msg.data.elements || [],
                  appState: { ...msg.data.appState, collaborators: undefined },
                });
              }
              // Also update local state so a refresh keeps it
              setBoardData(prev => prev ? {
                ...prev,
                elements: msg.data.elements || [],
                appState: msg.data.appState || {},
                files: msg.data.files || {},
              } : prev);
              lastSavedElementsRef.current = JSON.stringify(msg.data.elements || []);
              setTimeout(() => { isRemoteUpdate.current = false; }, 150);
            }
          } catch { /* ignore malformed messages */ }
        };
      } catch {
        if (mountedRef.current) {
          setWsStatus('disconnected');
          reconnectTimerRef.current = setTimeout(connect, 3000);
        }
      }
    };

    connect();
    return () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      mountedRef.current = false;
      wsRef.current?.close();
    };
  }, []);

  // Debounced save + broadcast — only when elements actually change
  const handleChange = useCallback((elements: readonly any[], appState: any, files: any) => {
    if (isRemoteUpdate.current) return;

    // Excalidraw fires onChange on every appState change (cursor, hover, selection).
    // Only persist when the drawn elements actually changed.
    const elementsJson = JSON.stringify(elements);
    if (elementsJson === lastSavedElementsRef.current) return;

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    setSaveStatus('saving');

    // Strip volatile fields that shouldn't be persisted/broadcast
    const { collaborators, ...cleanAppState } = appState || {};

    saveTimeoutRef.current = setTimeout(async () => {
      try {
        await api.saveWhiteboard({ elements: [...elements], appState: cleanAppState, files });
        lastSavedElementsRef.current = elementsJson;
        if (mountedRef.current) setSaveStatus('saved');
        // Broadcast to other clients via WebSocket
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({
            action: 'sync',
            data: { elements: [...elements], appState: cleanAppState, files },
          }));
        }
      } catch {
        if (mountedRef.current) setSaveStatus('error');
      }
    }, 1200);
  }, []);

  const handleClear = async () => {
    try {
      await api.clearWhiteboard();
      isRemoteUpdate.current = true;
      if (excalidrawApiRef.current) {
        excalidrawApiRef.current.updateScene({ elements: [], appState: {} });
      }
      setBoardData({ elements: [], appState: {}, files: {}, last_modified: '', modified_by: '' });
      lastSavedElementsRef.current = '[]';
      setTimeout(() => { isRemoteUpdate.current = false; }, 150);
      setShowConfirmClear(false);
      // Broadcast clear to all clients
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ action: 'sync', data: { elements: [], appState: {}, files: {} } }));
      }
    } catch (err: any) {
      setError(err.message || 'Failed to clear board');
    }
  };

  const isAdmin = user.role === 'admin';

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl p-4 shadow-lg shadow-lime-500/5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-lg font-bold text-lime-900 flex items-center gap-2">
              <Crown className="w-5 h-5 text-lime-600" />
              Sabha-Sadan
            </h2>
            <p className="text-xs text-lime-600 mt-0.5">Official meeting. Unofficial nonsense.</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
              wsStatus === 'connected' ? 'bg-emerald-50 text-emerald-700' : wsStatus === 'connecting' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-600'
            }`}>
              {wsStatus === 'connected' ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {wsStatus === 'connected' ? 'Live' : wsStatus === 'connecting' ? 'Connecting' : 'Offline'}
            </div>
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
              saveStatus === 'error' ? 'bg-red-50 text-red-600' : 'bg-lime-50 text-lime-700'
            }`}>
              <Save className="w-3 h-3" />
              {saveStatus === 'saved' ? 'Saved' : saveStatus === 'saving' ? 'Saving...' : 'Save failed'}
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700">
              <Users className="w-3 h-3" />
              {members.length}
            </div>
            {isAdmin && (
              <button
                onClick={() => setShowConfirmClear(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-300 text-red-600 hover:bg-red-50 text-xs font-medium transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear Board
              </button>
            )}
          </div>
        </div>
        {boardData?.modified_by && (
          <p className="text-[10px] text-lime-500 mt-1">
            Last edit by {boardData.modified_by}
            {boardData.last_modified ? ` • ${new Date(boardData.last_modified).toLocaleString()}` : ''}
          </p>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError('')} className="text-red-500 hover:text-red-700">✕</button>
        </div>
      )}

      {/* Confirm Clear Modal */}
      {showConfirmClear && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h3 className="text-base font-bold text-lime-900 mb-2">Clear entire board?</h3>
            <p className="text-sm text-lime-600 mb-4">This will erase ALL drawings for the entire team. This cannot be undone.</p>
            <div className="flex gap-2">
              <button onClick={() => setShowConfirmClear(false)} className="flex-1 py-2 rounded-xl border border-lime-200 text-lime-700 text-xs font-semibold">Cancel</button>
              <button onClick={handleClear} className="flex-1 py-2 rounded-xl bg-red-500 text-white text-xs font-semibold">Clear Everything</button>
            </div>
          </div>
        </div>
      )}

      {/* Whiteboard Canvas */}
      <div className="bg-white/70 backdrop-blur-xl border border-lime-200/60 rounded-2xl shadow-lg shadow-lime-500/5 overflow-hidden" style={{ height: 'calc(100vh - 220px)', minHeight: '500px' }}>
        {boardData ? (
          <Excalidraw
            excalidrawAPI={(api) => { excalidrawApiRef.current = api; }}
            initialData={{
              elements: boardData.elements,
              appState: { ...boardData.appState, theme: 'light' },
              files: boardData.files,
            }}
            onChange={handleChange}
            theme="light"
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="w-8 h-8 border-2 border-lime-400/50 border-t-lime-500 rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm text-lime-600">Loading whiteboard...</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
