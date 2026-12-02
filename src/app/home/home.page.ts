import { Component, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { User } from '@angular/fire/auth';
import { ActionSheet, ActionSheetButtonStyle } from '@capacitor/action-sheet';
import { Capacitor } from '@capacitor/core';
import { ActionSheetController, ToastController } from '@ionic/angular';
import { Observable } from 'rxjs';
import { TranslateService } from '@ngx-translate/core';
import {
  Task,
  TaskCategory,
  TaskFilter,
  TASK_CATEGORIES,
  TaskLocation,
} from '../models/task.model';
import { AuthService } from '../services/auth.service';
import { BiometricService } from '../services/biometric.service';
import { DatePickerService } from '../services/date-picker.service';
import { GeolocationService } from '../services/geolocation.service';
import { HapticsService } from '../services/haptics.service';
import { LanguageService } from '../services/language.service';
import { PickedPhoto, PhotoService } from '../services/photo.service';
import { TaskService } from '../services/task.service';
import { getCategoryColor } from '../utils/map-markers.util';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage implements OnDestroy {
  newTaskTitle = '';
  newTaskDescription = '';
  newDueDate: number | null = null;
  newCategory: TaskCategory = 'other';
  newLocation: TaskLocation | null = null;
  pendingPhoto: PickedPhoto | null = null;
  editingId: string | null = null;
  editingTitle = '';
  editingDescription = '';
  isSaving = false;
  dateModalOpen = false;
  draftDueDate = '';

  readonly categories = TASK_CATEGORIES;
  readonly filterKeys: { value: TaskFilter; key: string }[] = [
    { value: 'all', key: 'FILTERS.ALL' },
    { value: 'active', key: 'FILTERS.ACTIVE' },
    { value: 'completed', key: 'FILTERS.COMPLETED' },
  ];

  readonly user$: Observable<User | null>;

  constructor(
    public taskService: TaskService,
    public languageService: LanguageService,
    private authService: AuthService,
    private photoService: PhotoService,
    private datePickerService: DatePickerService,
    private geolocationService: GeolocationService,
    private hapticsService: HapticsService,
    private biometricService: BiometricService,
    private translate: TranslateService,
    private router: Router,
    private actionSheetCtrl: ActionSheetController,
    private toastCtrl: ToastController
  ) {
    this.user$ = this.authService.user$;
  }

  ngOnDestroy(): void {
    this.revokePhotoPreview();
  }

  getUserLabel(user: User | null): string {
    return user?.displayName || user?.email || this.translate.instant('AUTH.USER');
  }

  toggleLanguage(): void {
    this.languageService.toggleLanguage();
  }

  openMap(): void {
    void this.router.navigateByUrl('/map');
  }

  async logout(): Promise<void> {
    this.biometricService.resetSession();
    await this.authService.signOut();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  get tasks(): Task[] {
    return this.taskService.getTasks();
  }

  get activeCount(): number {
    return this.taskService.getActiveCount();
  }

  get completedCount(): number {
    return this.taskService.getCompletedCount();
  }

  get currentFilter(): TaskFilter {
    return this.taskService.filter;
  }

  get dueDateLabel(): string {
    if (!this.newDueDate) {
      return this.translate.instant('HOME.DUE_NOT_SET');
    }
    const locale = this.translate.currentLang === 'en' ? 'en-GB' : 'uk-UA';
    return new Date(this.newDueDate).toLocaleString(locale);
  }

  get locationLabel(): string {
    return (
      this.newLocation?.label || this.translate.instant('HOME.LOCATION_NOT_SET')
    );
  }

  categoryKey(category: TaskCategory): string {
    return `CATEGORIES.${category.toUpperCase()}`;
  }

  getCategoryColor(category: TaskCategory): string {
    return getCategoryColor(category);
  }

  async pickDueDate(): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      const picked = await this.datePickerService.pickDateTime(this.newDueDate);
      if (picked) {
        this.newDueDate = picked;
      }
      return;
    }

    const base = this.newDueDate ? new Date(this.newDueDate) : new Date();
    this.draftDueDate = base.toISOString();
    this.dateModalOpen = true;
  }

  confirmDueDate(): void {
    const parsed = new Date(this.draftDueDate).getTime();
    if (!Number.isNaN(parsed)) {
      this.newDueDate = parsed;
    }
    this.dateModalOpen = false;
  }

  clearDueDate(): void {
    this.newDueDate = null;
  }

  async addCurrentLocation(): Promise<void> {
    this.newLocation = await this.geolocationService.getCurrentLocation();
    if (!this.newLocation) {
      await this.presentToast('HOME.LOCATION_ERROR');
    }
  }

  clearLocation(): void {
    this.newLocation = null;
  }

  async takePhoto(): Promise<void> {
    try {
      const photo = await this.photoService.takeFromCamera();
      this.setPendingPhoto(photo);
    } catch {
      // User cancelled the camera.
    }
  }

  async pickPhotoFromGallery(): Promise<void> {
    try {
      const photo = await this.photoService.pickFromGallery();
      this.setPendingPhoto(photo);
    } catch {
      // User cancelled the gallery.
    }
  }

  removePendingPhoto(): void {
    this.revokePhotoPreview();
    this.pendingPhoto = null;
  }

  async addTask(): Promise<void> {
    if (!this.newTaskTitle.trim() || this.isSaving) {
      return;
    }

    this.isSaving = true;
    try {
      const created = await this.taskService.addTask({
        title: this.newTaskTitle,
        description: this.newTaskDescription,
        category: this.newCategory,
        dueDate: this.newDueDate,
        photoBlob: this.pendingPhoto?.blob ?? null,
        location: this.newLocation,
      });

      if (created) {
        await this.hapticsService.taskAdded();
        this.newTaskTitle = '';
        this.newTaskDescription = '';
        this.newDueDate = null;
        this.newCategory = 'other';
        this.newLocation = null;
        this.removePendingPhoto();
        const warning = this.taskService.consumeWarning();
        if (warning) {
          await this.presentToast(warning);
        }
      }
    } catch {
      await this.presentToast('HOME.SAVE_ERROR');
    } finally {
      this.isSaving = false;
    }
  }

  onFilterChange(event: CustomEvent): void {
    this.taskService.setFilter(event.detail.value as TaskFilter);
  }

  async onCompletedToggle(task: Task, event: Event): Promise<void> {
    const checked = !!(event as CustomEvent).detail?.checked;
    if (checked === task.completed) {
      return;
    }
    await this.setCompleted(task, checked);
  }

  async setCompleted(task: Task, completed: boolean): Promise<void> {
    await this.taskService.setCompleted(task.id, completed);
    if (completed) {
      await this.hapticsService.taskCompleted();
    } else {
      await this.hapticsService.taskUncompleted();
    }
  }

  async confirmRemoveTask(task: Task): Promise<void> {
    if (await this.askToDelete(task)) {
      await this.taskService.removeTask(task);
    }
  }

  async clearCompleted(): Promise<void> {
    await this.taskService.clearCompleted();
  }

  startEdit(task: Task): void {
    this.editingId = task.id;
    this.editingTitle = task.title;
    this.editingDescription = task.description || '';
  }

  cancelEdit(): void {
    this.editingId = null;
    this.editingTitle = '';
    this.editingDescription = '';
  }

  async saveEdit(id: string): Promise<void> {
    if (
      await this.taskService.updateTask(
        id,
        this.editingTitle,
        this.editingDescription
      )
    ) {
      this.cancelEdit();
    }
  }

  trackById(_index: number, task: Task): string {
    return task.id;
  }

  isOverdue(task: Task): boolean {
    if (!task.dueDate || task.completed) {
      return false;
    }
    return task.dueDate < Date.now();
  }

  formatDate(ms: number): string {
    const locale = this.translate.currentLang === 'en' ? 'en-GB' : 'uk-UA';
    return new Date(ms).toLocaleString(locale);
  }

  private async askToDelete(task: Task): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
      const result = await ActionSheet.showActions({
        title: this.translate.instant('HOME.DELETE_TITLE'),
        message: `"${task.title}" ${this.translate.instant('HOME.DELETE_MSG')}`,
        options: [
          {
            title: this.translate.instant('HOME.DELETE'),
            style: ActionSheetButtonStyle.Destructive,
          },
          {
            title: this.translate.instant('HOME.CANCEL'),
            style: ActionSheetButtonStyle.Cancel,
          },
        ],
      });
      return result.index === 0;
    }

    const sheet = await this.actionSheetCtrl.create({
      header: this.translate.instant('HOME.DELETE_TITLE'),
      subHeader: task.title,
      buttons: [
        {
          text: this.translate.instant('HOME.DELETE'),
          role: 'destructive',
        },
        {
          text: this.translate.instant('HOME.CANCEL'),
          role: 'cancel',
        },
      ],
    });
    await sheet.present();
    const dismissed = await sheet.onDidDismiss();
    return dismissed.role === 'destructive';
  }

  private async presentToast(key: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message: this.translate.instant(key),
      duration: 2800,
      position: 'bottom',
      color: 'danger',
    });
    await toast.present();
  }

  private setPendingPhoto(photo: PickedPhoto | null): void {
    this.revokePhotoPreview();
    this.pendingPhoto = photo;
  }

  private revokePhotoPreview(): void {
    if (this.pendingPhoto?.previewUrl) {
      URL.revokeObjectURL(this.pendingPhoto.previewUrl);
    }
  }
}
