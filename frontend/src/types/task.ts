export type PriorityType = 'low' | 'high';
export type CategoryType = 'work' | 'study' | 'personal' | 'health' | 'finance' | 'general';
export type StatusType = 'pending' | 'completed';
export type RoleType = 'admin' | 'member';

export interface ExtractedTask {
  title: string;
  description?: string | null;
  scheduled_date?: string | null;
  scheduled_time?: string | null;
  priority: PriorityType;
  category: CategoryType;
  reminder_required: boolean;
  original_transcript: string;
  language: string;
  confidence?: number;
  assigned_to?: string | null;
}

export interface Task {
  id: string;
  title: string;
  description?: string | null;
  scheduled_date?: string | null;
  scheduled_time?: string | null;
  priority: PriorityType;
  category: CategoryType;
  status: StatusType;
  reminder_required: boolean;
  original_transcript?: string | null;
  language?: string | null;
  assigned_to?: string | null;
  created_at: string;
}

export interface TaskCreateInput {
  title: string;
  description?: string | null;
  scheduled_date?: string | null;
  scheduled_time?: string | null;
  priority: PriorityType;
  category: CategoryType;
  reminder_required: boolean;
  original_transcript?: string | null;
  language?: string | null;
  assigned_to?: string | null;
}

export type TaskUpdateInput = Partial<TaskCreateInput>;

export interface Member {
  id: string;
  name: string;
  color: string;
  role: RoleType;
  pin: string;
}

export interface AuthUser {
  id: string;
  name: string;
  color: string;
  role: RoleType;
}

export interface LoginResponse {
  token: string;
  member: Member;
}
