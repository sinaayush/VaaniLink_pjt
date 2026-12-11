import React, { useState, useRef } from 'react';
import { Mic, Square, Loader2, Keyboard, Sparkles, AlertCircle, Globe } from 'lucide-react';
import { api } from '../services/api';
import type { ExtractedTask } from '../types/task';

interface SpeechRecognitionEvent extends Event {
  results: {
    [index: number]: {
      [index: number]: {
        transcript: string;
      };
      isFinal: boolean;
    };
    length: number;
  };
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: (event: SpeechRecognitionEvent) => void;
  onerror: (event: SpeechRecognitionErrorEvent) => void;
  onend: () => void;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}

interface ExtendedWindow extends Window {
  SpeechRecognition?: new () => SpeechRecognitionInstance;
  webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
}

interface VoiceRecorderProps {
  onTaskExtracted: (task: ExtractedTask) => void;
  onOpenSettings?: () => void;
}

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({ onTaskExtracted, onOpenSettings }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showTextInput, setShowTextInput] = useState(false);
  const [typedText, setTypedText] = useState('');
  const [selectedLang] = useState<string>('en-IN');

  const timerRef = useRef<number | null>(null);
  const speechRecognizerRef = useRef<SpeechRecognitionInstance | null>(null);
  const speechRecognitionEndedRef = useRef<Promise<void> | null>(null);
  const resolveSpeechRecognitionEndedRef = useRef<(() => void) | null>(null);
  const speechRecognitionErrorRef = useRef<string | null>(null);
  const liveTextBufferRef = useRef<string>('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Auto-detect language — no manual selection needed


  const cleanupAudioResources = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  const startRecording = async () => {
    setErrorMsg(null);
    setLiveTranscript('');
    liveTextBufferRef.current = '';
    audioChunksRef.current = [];
    mediaRecorderRef.current = null;
    speechRecognizerRef.current = null;
    speechRecognitionEndedRef.current = null;
    resolveSpeechRecognitionEndedRef.current = null;
    speechRecognitionErrorRef.current = null;

    let stream: MediaStream | null = null;

    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;

        let mimeType = '';
        if (typeof MediaRecorder !== 'undefined') {
          if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) mimeType = 'audio/webm;codecs=opus';
          else if (MediaRecorder.isTypeSupported('audio/webm')) mimeType = 'audio/webm';
          else if (MediaRecorder.isTypeSupported('audio/mp4')) mimeType = 'audio/mp4';
          else if (MediaRecorder.isTypeSupported('audio/ogg')) mimeType = 'audio/ogg';

          const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
          mediaRecorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) {
              audioChunksRef.current.push(event.data);
            }
          };
          mediaRecorder.start(250);
          mediaRecorderRef.current = mediaRecorder;
        }
      }
    } catch (err) {
      console.warn('Microphone stream error:', err);
      const errorName = err instanceof Error ? err.name : '';
      const message = errorName === 'NotAllowedError' || errorName === 'SecurityError'
        ? 'Microphone access was denied. Allow microphone access for this site in your browser settings, then try again.'
        : errorName === 'NotFoundError'
          ? 'No microphone was found. Connect or enable a microphone, or type your task instead.'
          : 'Could not access the microphone. Check that it is connected, unmuted, and not being used by another app.';
      setErrorMsg(message);
      setShowTextInput(true);
      return;
    }

    const extWin = window as unknown as ExtendedWindow;
    const SpeechRec = extWin.SpeechRecognition || extWin.webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const recognizer = new SpeechRec();
        recognizer.continuous = true;
        recognizer.interimResults = true;
        recognizer.lang = selectedLang;
        speechRecognitionEndedRef.current = new Promise<void>((resolve) => {
          resolveSpeechRecognitionEndedRef.current = resolve;
        });

        recognizer.onresult = (event: SpeechRecognitionEvent) => {
          let fullTranscript = '';
          for (let i = 0; i < event.results.length; i++) {
            fullTranscript += event.results[i][0].transcript + ' ';
          }
          const trimmed = fullTranscript.trim();
          if (trimmed) {
            liveTextBufferRef.current = trimmed;
            setLiveTranscript(trimmed);
          }
        };

        recognizer.onerror = (event) => {
          speechRecognitionErrorRef.current = event.error;
          console.warn('SpeechRecognition notice:', event.error);
        };

        recognizer.onend = () => {
          resolveSpeechRecognitionEndedRef.current?.();
        };

        recognizer.start();
        speechRecognizerRef.current = recognizer;
      } catch (err) {
        speechRecognitionEndedRef.current = null;
        resolveSpeechRecognitionEndedRef.current = null;
        console.warn('Web Speech API start error:', err);
      }
    }

    if (!mediaRecorderRef.current && !speechRecognizerRef.current) {
      setErrorMsg('Voice recording is not supported in this browser. Try Chrome or Edge on a secure connection, or type your task.');
      setShowTextInput(true);
      return;
    }

    setIsRecording(true);
    setRecordingSeconds(0);
    timerRef.current = window.setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
  };

  const stopRecording = async () => {
    const speechRecognitionEnded = speechRecognitionEndedRef.current;
    if (speechRecognizerRef.current) {
      try {
        speechRecognizerRef.current.stop();
      } catch {
        // Ignored
      }
    }

    let recordedBlob: Blob | null = null;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        const mediaRecorder = mediaRecorderRef.current;
        await new Promise<void>((resolve) => {
          mediaRecorder.onstop = () => resolve();
          mediaRecorder.stop();
        });
        if (audioChunksRef.current.length > 0) {
          recordedBlob = new Blob(audioChunksRef.current, { type: mediaRecorder.mimeType || 'audio/webm' });
        }
      } catch (e) {
        console.warn('Error stopping MediaRecorder:', e);
      }
    }

    if (speechRecognitionEnded) {
      let timeoutId: number | undefined;
      await Promise.race([
        speechRecognitionEnded,
        new Promise<void>((resolve) => {
          timeoutId = window.setTimeout(resolve, 2000);
        }),
      ]);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    }

    cleanupAudioResources();
    setIsRecording(false);
    setIsProcessing(true);
    setErrorMsg(null);

    const spokenText = (liveTextBufferRef.current || liveTranscript).trim();
    const recognitionError = speechRecognitionErrorRef.current;

    try {
      if (spokenText.length >= 2) {
        const task = await api.processVoiceText(spokenText);
        onTaskExtracted(task);
      } else if (recordedBlob && recordedBlob.size > 500) {
        setLiveTranscript('AI transcribing recorded voice...');
        const task = await api.processVoiceAudio(recordedBlob, selectedLang);
        onTaskExtracted(task);
      } else {
        if (recognitionError === 'not-allowed' || recognitionError === 'service-not-allowed') {
          setErrorMsg('Browser speech recognition was blocked. Check browser permissions and network access, or type your task.');
        } else if (recognitionError === 'network') {
          setErrorMsg('Browser speech recognition could not reach its recognition service. Check your internet connection or type your task.');
        } else {
          setErrorMsg('No clear speech was recognized. Speak closer to the microphone, check the selected language, or type your task.');
        }
        setShowTextInput(true);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to parse task';
      setErrorMsg(msg);
      setShowTextInput(true);
    } finally {
      setIsProcessing(false);
    }
  };

  const processDirectText = async (text: string): Promise<boolean> => {
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const task = await api.processVoiceText(text);
      onTaskExtracted(task);
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to parse task';
      setErrorMsg(msg);
      return false;
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedText.trim() || isProcessing) return;
    const succeeded = await processDirectText(typedText);
    if (succeeded) {
      setTypedText('');
      setShowTextInput(false);
    }
  };

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const s = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="relative rounded-3xl bg-gradient-to-b from-slate-900/95 to-slate-950/95 border border-slate-800/80 p-6 sm:p-8 text-center shadow-2xl backdrop-blur-xl">

        <div className={`absolute -inset-0.5 rounded-3xl bg-gradient-to-r ${isRecording ? 'from-rose-500 to-indigo-500 opacity-40 blur-xl' : 'from-indigo-500/20 to-purple-500/20 opacity-30 blur-lg'} -z-10 transition-all duration-500`} />

        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 mb-4">
          <div className="flex items-center space-x-1.5">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span className="text-xs font-semibold tracking-wider uppercase text-indigo-300">
              {isRecording ? 'Listening...' : isProcessing ? 'AI Processing...' : 'Voice AI Task Creator'}
            </span>
          </div>

          <div className="flex items-center space-x-1 bg-slate-950/70 border border-slate-800 rounded-xl px-2 py-1">
            <Globe className="w-3 h-3 text-indigo-400 flex-shrink-0" />
            <span className="text-[11px] text-slate-300">Auto-detect</span>
          </div>
        </div>

        {/* Live Speech Feedback */}
        <div className="min-h-12 flex items-center justify-center px-4 mb-4">
          {isRecording && liveTranscript ? (
            <div className="w-full flex items-center gap-2 p-2.5 rounded-2xl bg-indigo-950/50 border border-indigo-500/40 text-xs text-indigo-200 animate-fade-in">
              <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse flex-shrink-0" />
              <p className="line-clamp-2 text-left font-medium">"{liveTranscript}"</p>
            </div>
          ) : (
            <p className="text-xs sm:text-sm text-slate-400 italic">
              Tap the microphone and speak naturally
            </p>
          )}
        </div>

        {/* Mic Button */}
        <div className="relative inline-flex items-center justify-center my-2">
          {isRecording && (
            <>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-rose-500/30 animate-ping pointer-events-none" />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-indigo-500/20 animate-pulse pointer-events-none" />
            </>
          )}
          <button
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isProcessing}
            aria-label={isRecording ? 'Stop Recording' : 'Start Recording'}
            className={`relative z-10 w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center shadow-xl transition-all duration-300 active:scale-95 ${
              isRecording
                ? 'bg-gradient-to-tr from-rose-600 to-rose-500 text-white shadow-rose-600/40 ring-4 ring-rose-500/30'
                : isProcessing
                ? 'bg-slate-800 text-slate-400 cursor-not-allowed'
                : 'bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-600 text-white shadow-indigo-600/40 hover:shadow-indigo-500/50 hover:scale-105 ring-4 ring-indigo-500/20'
            }`}
          >
            {isProcessing ? (
              <Loader2 className="w-8 h-8 animate-spin text-indigo-300" />
            ) : isRecording ? (
              <Square className="w-8 h-8 fill-current" />
            ) : (
              <Mic className="w-9 h-9 sm:w-10 sm:h-10" />
            )}
          </button>
        </div>

        {/* Timer */}
        <div className="mt-4">
          {isRecording ? (
            <div className="flex items-center justify-center space-x-2">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
              <span className="text-sm font-semibold text-rose-400 font-mono">
                {formatSeconds(recordingSeconds)}
              </span>
              <span className="text-xs text-slate-400 font-medium">
                Tap to Finish Speaking
              </span>
            </div>
          ) : isProcessing ? (
            <p className="text-xs font-medium text-indigo-300 animate-pulse">
              AI transcribing & extracting task...
            </p>
          ) : (
            <p className="text-xs font-medium text-slate-300">
              Tap to Speak <span className="text-slate-500">•</span> Multilingual Voice Recognition
            </p>
          )}
        </div>

        {/* Error Banner */}
        {errorMsg && (
          <div className="mt-4 p-3 rounded-2xl bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs flex flex-col items-center gap-1.5 text-center">
            <div className="flex items-center gap-1.5 font-semibold">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>Voice Notice</span>
            </div>
            <p className="text-[11px] text-slate-300">{errorMsg}</p>
            {onOpenSettings && /api key/i.test(errorMsg) && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="mt-1 text-[11px] text-indigo-400 hover:underline font-semibold"
              >
                Configure AI Keys in Settings →
              </button>
            )}
          </div>
        )}

        {/* Text Input Fallback */}
        {showTextInput && (
          <form onSubmit={handleTextSubmit} className="mt-4 space-y-2">
            <div className="flex items-center gap-2 text-slate-400 text-xs">
              <Keyboard className="w-3.5 h-3.5" />
              <span>Type your task instead:</span>
            </div>
            <input
              type="text"
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              placeholder="Speak or type your task in any language"
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
            />
            <button
              type="submit"
              disabled={isProcessing || !typedText.trim()}
              className="w-full py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {isProcessing ? 'Processing...' : 'Create Task'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
