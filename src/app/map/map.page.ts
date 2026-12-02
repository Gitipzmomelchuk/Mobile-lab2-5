import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { MapInfoWindow, MapMarker } from '@angular/google-maps';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { ToastController } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { TranslateService } from '@ngx-translate/core';
import { environment } from '../../environments/environment';
import { Task, TaskCategory } from '../models/task.model';
import { GeolocationService } from '../services/geolocation.service';
import { TaskService } from '../services/task.service';
import { getMarkerIcon } from '../utils/map-markers.util';

@Component({
  selector: 'app-map',
  templateUrl: './map.page.html',
  styleUrls: ['./map.page.scss'],
  standalone: false,
})
export class MapPage implements OnInit, OnDestroy {
  @ViewChild(MapInfoWindow) infoWindow!: MapInfoWindow;

  mapReady = false;
  mapError = false;
  center: google.maps.LatLngLiteral = { lat: 50.4501, lng: 30.5234 };
  zoom = 12;
  tasks: Task[] = [];
  selectedTask: Task | null = null;
  nearbyOnly = false;
  userPosition: google.maps.LatLngLiteral | null = null;

  private located: Task[] = [];
  private sub?: Subscription;

  constructor(
    private taskService: TaskService,
    private geolocationService: GeolocationService,
    private router: Router,
    private translate: TranslateService,
    private toastCtrl: ToastController
  ) {}

  ngOnInit(): void {
    void this.initMap();
    this.sub = this.taskService.tasks$.subscribe(() => {
      this.located = this.taskService.getTasksWithLocation();
      this.applyVisibleTasks();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  getMarkerPosition(task: Task): google.maps.LatLngLiteral {
    return {
      lat: task.location!.latitude,
      lng: task.location!.longitude,
    };
  }

  getMarkerOptions(task: Task): google.maps.MarkerOptions {
    return {
      icon: getMarkerIcon(task.category),
      title: task.title,
    };
  }

  openInfo(marker: MapMarker, task: Task): void {
    this.selectedTask = task;
    this.infoWindow.open(marker);
  }

  categoryKey(category: TaskCategory): string {
    return `CATEGORIES.${category.toUpperCase()}`;
  }

  formatDate(ms: number | null | undefined): string {
    if (!ms) {
      return '—';
    }
    const locale = this.translate.currentLang === 'en' ? 'en-GB' : 'uk-UA';
    return new Date(ms).toLocaleString(locale);
  }

  goHome(): void {
    void this.router.navigateByUrl('/home');
  }

  async toggleNearby(): Promise<void> {
    if (this.nearbyOnly) {
      this.nearbyOnly = false;
      this.applyVisibleTasks();
      return;
    }

    const location = await this.geolocationService.getCurrentLocation();
    if (!location) {
      const toast = await this.toastCtrl.create({
        message: this.translate.instant('MAP.LOCATION_ERROR'),
        duration: 2800,
        color: 'danger',
      });
      await toast.present();
      return;
    }

    this.userPosition = {
      lat: location.latitude,
      lng: location.longitude,
    };
    this.nearbyOnly = true;
    this.applyVisibleTasks();
  }

  trackById(_index: number, task: Task): string {
    return task.id;
  }

  private async initMap(): Promise<void> {
    const apiKey = environment.googleMapsApiKey;
    if (!apiKey) {
      this.mapError = true;
      return;
    }

    try {
      setOptions({ key: apiKey, v: 'weekly' });
      await importLibrary('maps');
      await importLibrary('marker');
      this.mapReady = true;
      this.applyVisibleTasks();
    } catch {
      this.mapError = true;
    }
  }

  private applyVisibleTasks(): void {
    if (this.nearbyOnly && this.userPosition) {
      this.tasks = this.located.filter((task) => {
        const point = {
          lat: task.location!.latitude,
          lng: task.location!.longitude,
        };
        return this.distanceKm(this.userPosition!, point) <= 1;
      });
      this.center = this.userPosition;
      this.zoom = 14;
      return;
    }

    this.tasks = this.located;
    this.fitMapToTasks();
  }

  private distanceKm(
    a: google.maps.LatLngLiteral,
    b: google.maps.LatLngLiteral
  ): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const earthKm = 6371;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    return 2 * earthKm * Math.asin(Math.sqrt(h));
  }

  private fitMapToTasks(): void {
    if (!this.mapReady || !this.tasks.length) {
      return;
    }

    if (this.tasks.length === 1) {
      const t = this.tasks[0].location!;
      this.center = { lat: t.latitude, lng: t.longitude };
      this.zoom = 14;
      return;
    }

    const bounds = new google.maps.LatLngBounds();
    for (const task of this.tasks) {
      if (task.location) {
        bounds.extend({
          lat: task.location.latitude,
          lng: task.location.longitude,
        });
      }
    }
    const c = bounds.getCenter();
    this.center = { lat: c.lat(), lng: c.lng() };
    this.zoom = 11;
  }
}
