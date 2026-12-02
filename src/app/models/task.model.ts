export type TaskCategory = 'study' | 'work' | 'home' | 'other';

export const TASK_CATEGORIES: TaskCategory[] = [
  'study',
  'work',
  'home',
  'other',
];

export interface TaskLocation {
  latitude: number;
  longitude: number;
  label?: string | null;
}

export interface Task {
  id: string;
  title: string;
  description?: string | null;
  completed: boolean;
  createdAt: number;
  category: TaskCategory;
  dueDate?: number | null;
  photoUrl?: string | null;
  photoPath?: string | null;
  location?: TaskLocation | null;
  userId?: string | null;
}

export type TaskFilter = 'all' | 'active' | 'completed';

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  category: TaskCategory;
  dueDate?: number | null;
  photoBlob?: Blob | null;
  location?: TaskLocation | null;
}
