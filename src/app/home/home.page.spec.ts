import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { HomePage } from './home.page';
import { TaskService } from '../services/task.service';
import { AuthService } from '../services/auth.service';
import { PhotoService } from '../services/photo.service';
import { DatePickerService } from '../services/date-picker.service';
import { HapticsService } from '../services/haptics.service';
import { BiometricService } from '../services/biometric.service';

describe('HomePage', () => {
  let component: HomePage;
  let fixture: ComponentFixture<HomePage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [HomePage],
      imports: [IonicModule.forRoot(), FormsModule],
      providers: [
        {
          provide: TaskService,
          useValue: {
            getTasks: () => [],
            getAllTasks: () => [],
            getActiveCount: () => 0,
            getCompletedCount: () => 0,
            filter: 'all',
          },
        },
        {
          provide: AuthService,
          useValue: { user$: { subscribe: () => ({ unsubscribe: () => {} }) } },
        },
        { provide: PhotoService, useValue: {} },
        { provide: DatePickerService, useValue: {} },
        { provide: HapticsService, useValue: {} },
        { provide: BiometricService, useValue: { resetSession: () => {} } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
