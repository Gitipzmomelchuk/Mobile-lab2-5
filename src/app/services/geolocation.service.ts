import { Injectable } from '@angular/core';
import { Geolocation } from '@capacitor/geolocation';
import { TaskLocation } from '../models/task.model';

@Injectable({
  providedIn: 'root',
})
export class GeolocationService {
  async getCurrentLocation(): Promise<TaskLocation | null> {
    try {
      let perm = await Geolocation.checkPermissions();
      if (perm.location !== 'granted') {
        perm = await Geolocation.requestPermissions();
      }
      if (perm.location === 'denied') {
        return null;
      }

      const position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
      });

      return {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        label: `${position.coords.latitude.toFixed(5)}, ${position.coords.longitude.toFixed(5)}`,
      };
    } catch {
      return null;
    }
  }
}
