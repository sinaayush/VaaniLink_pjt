import type { ExtractedTask, Task, TaskCreateInput, TaskUpdateInput, Member, AuthUser, LoginResponse } from '../types/task';

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '');
const API_BASE = configuredApiUrl
  ? (configuredApiUrl.endsWith('/api') ? configuredApiUrl : `${configuredApiUrl}/api`)
  : import.meta.env.DEV
    ? '/api'
    : null;

const getApiUrl = (path: string): string | null => API_BASE ? `${API_BASE}${path}` : null;

const getAudioFilename = (mimeType: string): string => {
  const normalizedType = mimeType.toLowerCase();
  if (normalizedType.includes('mp4') || normalizedType.includes('m4a')) return 'voice_recording.m4a';
  if (normalizedType.includes('ogg')) return 'voice_recording.ogg';
  if (normalizedType.includes('wav')) return 'voice_recording.wav';
  return 'voice_recording.webm';
};

const getUserTimezone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
};

const getAuthHeaders = (): Record<string, string> => {
  const headers: Record<string, string> = {};
  const token = localStorage.getItem('vaanilink_token');
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
};

const getCustomKeyHeaders = (): Record<string, string> => {
  const headers: Record<string, string> = {
    'X-User-Timezone': getUserTimezone(),
    ...getAuthHeaders(),
  };
  const groq = localStorage.getItem('groq_api_key');
  if (groq) headers['X-Groq-Key'] = groq;
  return headers;
};

export const api = {
  // Auth
  async login(memberId: string, pin: string): Promise<LoginResponse> {
    const url = getApiUrl('/auth/login');
    if (!url) throw new Error('Backend URL is not configured');
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ member_id: memberId, pin }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => null);
      throw new Error(err?.detail || 'Login failed');
    }
    return response.json();
  },

  async logout(): Promise<void> {
    const url = getApiUrl('/auth/logout');
    if (!url) return;
    await fetch(url, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    localStorage.removeItem('vaanilink_token');
    localStorage.removeItem('vaanilink_user');
  },

  async getMe(): Promise<AuthUser> {
    const url = getApiUrl('/auth/me');
    if (!url) throw new Error('Backend URL is not configured');
    const response = await fetch(url, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) throw new Error('Not authenticated');
    return response.json();
  },

  // Members
  async getMembersPublic(): Promise<Member[]> {
    const url = getApiUrl('/team/members/public');
    if (!url) throw new Error('Backend URL is not configured');
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch members');
    return response.json();
  },

  async getMembers(): Promise<Member[]> {
    const url = getApiUrl('/team/members');
    if (!url) throw new Error('Backend URL is not configured');
    const response = await fetch(url, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch members');
    return response.json();
  },

  async createMember(data: { name: string; color: string; role: string; pin: string }): Promise<Member> {
    const url = getApiUrl('/team/members');
    if (!url) throw new Error('Backend URL is not configured');
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data),
    });
    if (response.status === 401) { localStorage.removeItem('vaanilink_token'); localStorage.removeItem('vaanilink_user'); window.location.reload(); throw new Error('Session expired'); }
    if (!response.ok) {
      const err = await response.json().catch(() => null);
      throw new Error(err?.detail || 'Failed to create member');
    }
    return response.json();
  },

  async updateMember(id: string, data: Partial<{ name: string; color: string; role: string; pin: string }>): Promise<Member> {
    const url = getApiUrl(`/team/members/${id}`);
    if (!url) throw new Error('Backend URL is not configured');
    const response = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data),
    });
    if (response.status === 401) { localStorage.removeItem('vaanilink_token'); localStorage.removeItem('vaanilink_user'); window.location.reload(); throw new Error('Session expired'); }
    if (!response.ok) {
      const err = await response.json().catch(() => null);
      throw new Error(err?.detail || 'Failed to update member');
    }
    return response.json();
  },

  async deleteMember(id: string): Promise<void> {
    const url = getApiUrl(`/team/members/${id}`);
    if (!url) throw new Error('Backend URL is not configured');
    const response = await fetch(url, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (response.status === 401) { localStorage.removeItem('vaanilink_token'); localStorage.removeItem('vaanilink_user'); window.location.reload(); throw new Error('Session expired'); }
    if (!response.ok) {
      const err = await response.json().catch(() => null);
      throw new Error(err?.detail || 'Failed to delete member');
    }
  },

  // Whiteboard
  async getWhiteboard(): Promise<import('../types/whiteboard').WhiteboardResponse> {
    const url = getApiUrl('/whiteboard');
    if (!url) throw new Error('Backend URL is not configured');
    const response = await fetch(url, { headers: getAuthHeaders() });
    if (response.status === 401) { localStorage.removeItem('vaanilink_token'); localStorage.removeItem('vaanilink_user'); window.location.reload(); throw new Error('Session expired'); }
    if (!response.ok) throw new Error('Failed to load whiteboard');
    return response.json();
  },

  async saveWhiteboard(data: { elements: any[]; appState: any; files: any }): Promise<import('../types/whiteboard').WhiteboardResponse> {
    const url = getApiUrl('/whiteboard');
    if (!url) throw new Error('Backend URL is not configured');
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data),
    });
    if (response.status === 401) { localStorage.removeItem('vaanilink_token'); localStorage.removeItem('vaanilink_user'); window.location.reload(); throw new Error('Session expired'); }
    if (!response.ok) throw new Error('Failed to save whiteboard');
    return response.json();
  },

  async clearWhiteboard(): Promise<void> {
    const url = getApiUrl('/whiteboard');
    if (!url) throw new Error('Backend URL is not configured');
    const response = await fetch(url, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (response.status === 401) { localStorage.removeItem('vaanilink_token'); localStorage.removeItem('vaanilink_user'); window.location.reload(); throw new Error('Session expired'); }
    if (!response.ok) throw new Error('Failed to clear whiteboard');
  },

  // Voice
  async processVoiceText(text: string): Promise<ExtractedTask> {
    const processTextUrl = getApiUrl('/voice/process-text');
    if (!processTextUrl) {
      throw new Error('Backend URL is not configured. Set VITE_API_URL or run the backend locally.');
    }
    const response = await fetch(processTextUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getCustomKeyHeaders(),
      },
      body: JSON.stringify({
        text,
        user_timezone: getUserTimezone(),
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw new Error(errorData?.detail || `Task extraction failed (HTTP ${response.status}).`);
    }

    return response.json();
  },

  async processVoiceAudio(audioBlob: Blob, language?: string): Promise<ExtractedTask> {
    const processAudioUrl = getApiUrl('/voice/process-audio');
    if (!processAudioUrl) {
      throw new Error('Backend URL is not configured. Set VITE_API_URL or run the backend locally.');
    }

    const formData = new FormData();
    formData.append('file', audioBlob, getAudioFilename(audioBlob.type));
    formData.append('user_timezone', getUserTimezone());
    if (language) {
      formData.append('language', language);
    }

    const response = await fetch(processAudioUrl, {
      method: 'POST',
      headers: getCustomKeyHeaders(),
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw new Error(errorData?.detail || `Audio transcription failed (HTTP ${response.status}).`);
    }

    return response.json();
  },

  // Tasks
  async getTasks(assignedTo?: string): Promise<Task[]> {
    const params = assignedTo ? `?assigned_to=${assignedTo}` : '';
    const url = getApiUrl(`/tasks${params}`);
    if (!url) throw new Error('Backend URL is not configured');
    const response = await fetch(url, {
      headers: getAuthHeaders(),
    });
    if (response.status === 401) { localStorage.removeItem('vaanilink_token'); localStorage.removeItem('vaanilink_user'); window.location.reload(); throw new Error('Session expired'); }
    if (!response.ok) throw new Error(`Failed to fetch tasks: ${response.status}`);
    return response.json();
  },

  async createTask(task: TaskCreateInput): Promise<Task> {
    const url = getApiUrl('/tasks');
    if (!url) throw new Error('Backend URL is not configured');
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(task),
    });
    if (response.status === 401) { localStorage.removeItem('vaanilink_token'); localStorage.removeItem('vaanilink_user'); window.location.reload(); throw new Error('Session expired'); }
    if (!response.ok) throw new Error(`Failed to create task: ${response.status}`);
    return response.json();
  },

  async updateTask(id: string, updates: TaskUpdateInput): Promise<Task> {
    const url = getApiUrl(`/tasks/${id}`);
    if (!url) throw new Error('Backend URL is not configured');
    const response = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(updates),
    });
    if (!response.ok) throw new Error(`Failed to update task: ${response.status}`);
    return response.json();
  },

  async toggleTask(id: string): Promise<Task> {
    const url = getApiUrl(`/tasks/${id}/toggle`);
    if (!url) throw new Error('Backend URL is not configured');
    const response = await fetch(url, {
      method: 'PATCH',
      headers: getAuthHeaders(),
    });
    if (!response.ok) throw new Error(`Failed to toggle task: ${response.status}`);
    return response.json();
  },

  async deleteTask(id: string): Promise<void> {
    const url = getApiUrl(`/tasks/${id}`);
    if (!url) throw new Error('Backend URL is not configured');
    const response = await fetch(url, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (response.status === 401) { localStorage.removeItem('vaanilink_token'); localStorage.removeItem('vaanilink_user'); window.location.reload(); throw new Error('Session expired'); }
    if (!response.ok) throw new Error(`Failed to delete task: ${response.status}`);
  },
};
