import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GoogleMapsModule } from '@angular/google-maps';
import { IonicModule } from '@ionic/angular';
import { TranslateModule } from '@ngx-translate/core';
import { MapPageRoutingModule } from './map-routing.module';
import { MapPage } from './map.page';

@NgModule({
  imports: [
    CommonModule,
    IonicModule,
    GoogleMapsModule,
    TranslateModule,
    MapPageRoutingModule,
  ],
  declarations: [MapPage],
})
export class MapPageModule {}
