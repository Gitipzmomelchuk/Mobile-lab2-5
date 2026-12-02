import { Injectable, inject, OnDestroy } from '@angular/core';
import {
  Firestore,
  Timestamp,
  addDoc,
  collection,
  collectionData,
  deleteDoc,
  doc,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from '@angular/fire/firestore';
import { BehaviorSubject, Subscription, map } from 'rxjs';
import {
  CreateTaskInput,
  TASK_CATEGORIES,
  Task,
  TaskCategory,
  TaskFilter,
} from '../models/task.model';
import { AuthService } from './auth.service';
import { PhotoService } from './photo.service';

type DataMode = 'unknown' | 'cloud' | 'local';

@Injectable({
  providedIn: 'root',
})
export class TaskService implements OnDestroy {
  private readonly firestore = inject(Firestore);
  private readonly photoService = inject(PhotoService);
  private readonly authService = inject(AuthService);

  private readonly tasksSubject = new BehaviorSubject<Task[]>([]);
  readonly tasks$ = this.tasksSubject.asObservable();

  private tasks: Task[] = [];
  private tasksSub?: Subscription;
  private userSub?: Subscription;
  private mode: DataMode = 'unknown';
  private modeWait?: Promise<void>;
  private resolveMode?: () => void;
  private activeUid: string | null = null;
  private warning: string | null = null;
  filter: TaskFilter = 'all';

  constructor() {
    this.userSub = this.authService.user$.subscribe((user) => {
      this.tasksSub?.unsubscribe();
      this.tasks = [];
      this.tasksSubject.next([]);
      this.mode = 'unknown';
      this.activeUid = user?.uid ?? null;
      this.modeWait = new Promise((resolve) => {
        this.resolveMode = resolve;
      });

      if (!user) {
        this.finishMode('local');
        return;
      }

      const tasksQuery = query(
        collection(this.firestore, `users/${user.uid}/tasks`),
        orderBy('createdAt', 'desc')
      );

      this.tasksSub = collectionData(tasksQuery, { idField: 'id' })
        .pipe(
          map((docs) =>
            docs.map((item) =>
              this.mapTask(item as Record<string, unknown> & { id: string })
            )
          )
        )
        .subscribe({
          next: (tasks) => {
            if (this.mode !== 'cloud') {
              const local = this.readLocal(user.uid);
              this.finishMode('cloud');
              if (!tasks.length && local.length) {
                void this.migrateLocalTasks(user.uid, local);
              }
            }
            this.tasks = tasks;
            this.tasksSubject.next(tasks);
          },
          error: (error) => {
            console.warn('Firestore tasks unavailable, using local list', error);
            this.finishMode('local');
            this.publish(this.readLocal(user.uid));
          },
        });
    });
  }

  ngOnDestroy(): void {
    this.tasksSub?.unsubscribe();
    this.userSub?.unsubscribe();
  }

  consumeWarning(): string | null {
    const warning = this.warning;
    this.warning = null;
    return warning;
  }

  getTasks(): Task[] {
    return this.applyFilter(this.tasks);
  }

  getAllTasks(): Task[] {
    return [...this.tasks];
  }

  getTasksWithLocation(): Task[] {
    return this.tasks.filter(
      (task) =>
        task.location?.latitude != null && task.location?.longitude != null
    );
  }

  getActiveCount(): number {
    return this.tasks.filter((task) => !task.completed).length;
  }

  getCompletedCount(): number {
    return this.tasks.filter((task) => task.completed).length;
  }

  async addTask(input: CreateTaskInput): Promise<Task | null> {
    const user = this.authService.currentUser;
    const trimmed = input.title.trim();
    if (!user || !trimmed) {
      return null;
    }

    await this.ensureMode();
    try {
      if (this.mode === 'local') {
        return await this.addTaskLocal(user.uid, trimmed, input);
      }
      return await this.addTaskCloud(user.uid, trimmed, input);
    } catch (error) {
      console.warn('Cloud save failed, keeping the task on this device', error);
      this.finishMode('local');
      return this.addTaskLocal(user.uid, trimmed, input);
    }
  }

  async setCompleted(id: string, completed: boolean): Promise<void> {
    const user = this.authService.currentUser;
    if (!user) {
      return;
    }
    await this.ensureMode();
    if (this.mode === 'local') {
      this.publish(
        this.tasks.map((task) => (task.id === id ? { ...task, completed } : task)),
        user.uid
      );
      return;
    }
    await updateDoc(doc(this.firestore, `users/${user.uid}/tasks`, id), {
      completed,
    });
  }

  async updateTask(
    id: string,
    title: string,
    description: string
  ): Promise<boolean> {
    const trimmed = title.trim();
    const user = this.authService.currentUser;
    if (!user || !trimmed) {
      return false;
    }
    await this.ensureMode();
    const nextDescription = description.trim();
    if (this.mode === 'local') {
      this.publish(
        this.tasks.map((task) =>
          task.id === id
            ? { ...task, title: trimmed, description: nextDescription }
            : task
        ),
        user.uid
      );
      return true;
    }
    await updateDoc(doc(this.firestore, `users/${user.uid}/tasks`, id), {
      title: trimmed,
      description: nextDescription,
    });
    return true;
  }

  async removeTask(task: Task): Promise<void> {
    const user = this.authService.currentUser;
    if (!user) {
      return;
    }
    await this.ensureMode();

    if (this.mode === 'local') {
      this.publish(
        this.tasks.filter((item) => item.id !== task.id),
        user.uid
      );
      return;
    }

    if (task.photoPath) {
      await this.photoService.deletePhoto(task.photoPath);
    }
    await deleteDoc(doc(this.firestore, `users/${user.uid}/tasks`, task.id));
  }

  async clearCompleted(): Promise<void> {
    const user = this.authService.currentUser;
    if (!user) {
      return;
    }
    await this.ensureMode();

    const completed = this.tasks.filter((task) => task.completed);
    if (!completed.length) {
      return;
    }

    if (this.mode === 'local') {
      this.publish(
        this.tasks.filter((task) => !task.completed),
        user.uid
      );
      return;
    }

    const batch = writeBatch(this.firestore);
    for (const task of completed) {
      if (task.photoPath) {
        await this.photoService.deletePhoto(task.photoPath);
      }
      batch.delete(doc(this.firestore, `users/${user.uid}/tasks`, task.id));
    }
    await batch.commit();
  }

  setFilter(filter: TaskFilter): void {
    this.filter = filter;
  }

  private async addTaskCloud(
    uid: string,
    title: string,
    input: CreateTaskInput
  ): Promise<Task | null> {
    const col = collection(this.firestore, `users/${uid}/tasks`);
    const docRef = await addDoc(col, {
      title,
      description: input.description?.trim() || '',
      completed: false,
      category: input.category,
      userId: uid,
      createdAt: serverTimestamp(),
      dueDate: input.dueDate ? Timestamp.fromMillis(input.dueDate) : null,
      photoUrl: null,
      photoPath: null,
      latitude: input.location?.latitude ?? null,
      longitude: input.location?.longitude ?? null,
      locationLabel: input.location?.label ?? null,
    });

    let photoUrl: string | null = null;
    let photoPath: string | null = null;

    if (input.photoBlob) {
      try {
        const uploaded = await this.photoService.uploadTaskPhoto(
          uid,
          docRef.id,
          input.photoBlob
        );
        photoUrl = uploaded.photoUrl;
        photoPath = uploaded.photoPath;
        await updateDoc(docRef, { photoUrl, photoPath });
      } catch (error) {
        console.warn('Photo upload failed', error);
        this.warning = 'HOME.PHOTO_ERROR';
      }
    }

    return {
      id: docRef.id,
      title,
      description: input.description?.trim() || '',
      completed: false,
      category: input.category,
      createdAt: Date.now(),
      dueDate: input.dueDate ?? null,
      photoUrl,
      photoPath,
      location: input.location ?? null,
      userId: uid,
    };
  }

  private async addTaskLocal(
    uid: string,
    title: string,
    input: CreateTaskInput
  ): Promise<Task> {
    let photoUrl: string | null = null;
    if (input.photoBlob) {
      photoUrl = await this.blobToDataUrl(input.photoBlob);
    }

    const task: Task = {
      id: `local-${Date.now()}`,
      title,
      description: input.description?.trim() || '',
      completed: false,
      category: input.category,
      createdAt: Date.now(),
      dueDate: input.dueDate ?? null,
      photoUrl,
      photoPath: null,
      location: input.location ?? null,
      userId: uid,
    };
    this.publish([task, ...this.tasks], uid);
    return task;
  }

  private async migrateLocalTasks(uid: string, local: Task[]): Promise<void> {
    for (const task of local) {
      try {
        await addDoc(collection(this.firestore, `users/${uid}/tasks`), {
          title: task.title,
          description: task.description || '',
          completed: task.completed,
          category: task.category,
          userId: uid,
          createdAt: Timestamp.fromMillis(task.createdAt || Date.now()),
          dueDate: task.dueDate ? Timestamp.fromMillis(task.dueDate) : null,
          photoUrl:
            task.photoUrl && task.photoUrl.length < 200_000 ? task.photoUrl : null,
          photoPath: null,
          latitude: task.location?.latitude ?? null,
          longitude: task.location?.longitude ?? null,
          locationLabel: task.location?.label ?? null,
        });
      } catch (error) {
        console.warn('Could not migrate a local task', error);
      }
    }
    localStorage.removeItem(this.localKey(uid));
  }

  private async ensureMode(): Promise<void> {
    if (this.mode !== 'unknown') {
      return;
    }
    if (this.modeWait) {
      await Promise.race([
        this.modeWait,
        new Promise((resolve) => setTimeout(resolve, 4000)),
      ]);
    }
    if (this.mode === 'unknown') {
      this.finishMode('local');
      if (this.activeUid) {
        this.publish(this.readLocal(this.activeUid));
      }
    }
  }

  private finishMode(mode: DataMode): void {
    this.mode = mode;
    this.resolveMode?.();
    this.resolveMode = undefined;
  }

  private publish(tasks: Task[], uid = this.activeUid): void {
    this.tasks = tasks;
    this.tasksSubject.next(tasks);
    if (uid && this.mode === 'local') {
      localStorage.setItem(this.localKey(uid), JSON.stringify(tasks));
    }
  }

  private readLocal(uid: string): Task[] {
    try {
      const raw = localStorage.getItem(this.localKey(uid));
      return raw ? (JSON.parse(raw) as Task[]) : [];
    } catch {
      return [];
    }
  }

  private localKey(uid: string): string {
    return `todo-tasks-${uid}`;
  }

  private blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  private applyFilter(tasks: Task[]): Task[] {
    switch (this.filter) {
      case 'active':
        return tasks.filter((task) => !task.completed);
      case 'completed':
        return tasks.filter((task) => task.completed);
      default:
        return tasks;
    }
  }

  private mapTask(data: Record<string, unknown> & { id: string }): Task {
    const lat = data['latitude'] as number | null | undefined;
    const lng = data['longitude'] as number | null | undefined;
    const category = (data['category'] as TaskCategory) || 'other';

    return {
      id: data.id,
      title: String(data['title'] ?? ''),
      description: String(data['description'] ?? ''),
      completed: Boolean(data['completed']),
      category: TASK_CATEGORIES.includes(category) ? category : 'other',
      createdAt: this.toMillis(data['createdAt']) ?? Date.now(),
      dueDate: this.toMillis(data['dueDate']),
      photoUrl: (data['photoUrl'] as string) ?? null,
      photoPath: (data['photoPath'] as string) ?? null,
      userId: (data['userId'] as string) ?? null,
      location:
        lat != null && lng != null
          ? {
              latitude: lat,
              longitude: lng,
              label: (data['locationLabel'] as string) ?? null,
            }
          : null,
    };
  }

  private toMillis(value: unknown): number | null {
    if (value == null) {
      return null;
    }
    if (value instanceof Timestamp) {
      return value.toMillis();
    }
    if (typeof value === 'number') {
      return value;
    }
    if (
      typeof value === 'object' &&
      value !== null &&
      'seconds' in value &&
      typeof (value as { seconds: unknown }).seconds === 'number'
    ) {
      return (value as { seconds: number }).seconds * 1000;
    }
    if (
      typeof value === 'object' &&
      value !== null &&
      'toMillis' in value &&
      typeof (value as Timestamp).toMillis === 'function'
    ) {
      return (value as Timestamp).toMillis();
    }
    return null;
  }
}
