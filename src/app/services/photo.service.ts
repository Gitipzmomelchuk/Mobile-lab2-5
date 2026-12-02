import { Injectable, inject } from '@angular/core';
import {
  Camera,
  MediaResult,
  MediaType,
} from '@capacitor/camera';
import {
  Storage,
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from '@angular/fire/storage';
import { Capacitor } from '@capacitor/core';

export interface PickedPhoto {
  blob: Blob;
  previewUrl: string;
}

@Injectable({
  providedIn: 'root',
})
export class PhotoService {
  private readonly storage = inject(Storage);

  async takeFromCamera(): Promise<PickedPhoto | null> {
    const result = await Camera.takePhoto({ quality: 85 });
    return this.toPickedPhoto(result);
  }

  async pickFromGallery(): Promise<PickedPhoto | null> {
    const { results } = await Camera.chooseFromGallery({
      quality: 85,
      allowMultipleSelection: false,
    });
    if (!results.length) {
      return null;
    }
    return this.toPickedPhoto(results[0]);
  }

  async uploadTaskPhoto(
    userId: string,
    taskId: string,
    blob: Blob
  ): Promise<{ photoUrl: string; photoPath: string }> {
    const photoPath = `tasks/${userId}/${taskId}/photo.jpg`;
    const storageRef = ref(this.storage, photoPath);
    await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
    const photoUrl = await getDownloadURL(storageRef);
    return { photoUrl, photoPath };
  }

  async deletePhoto(photoPath: string): Promise<void> {
    if (!photoPath) {
      return;
    }
    try {
      await deleteObject(ref(this.storage, photoPath));
    } catch {}
  }

  private async toPickedPhoto(
    media: MediaResult
  ): Promise<PickedPhoto | null> {
    if (media.type !== MediaType.Photo) {
      return null;
    }

    let blob: Blob | null = null;

    if (media.webPath) {
      const response = await fetch(media.webPath);
      blob = await response.blob();
    } else if (media.thumbnail) {
      blob = this.base64ToBlob(media.thumbnail);
    } else if (media.uri && Capacitor.isNativePlatform()) {
      const response = await fetch(Capacitor.convertFileSrc(media.uri));
      blob = await response.blob();
    }

    if (!blob) {
      return null;
    }

    return {
      blob,
      previewUrl: URL.createObjectURL(blob),
    };
  }

  private base64ToBlob(base64: string): Blob {
    const normalized = base64.includes(',') ? base64.split(',')[1] : base64;
    const binary = atob(normalized);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: 'image/jpeg' });
  }
}
