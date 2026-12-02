import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { AuthService } from '../../services/auth.service';
import { LanguageService } from '../../services/language.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false,
})
export class LoginPage implements OnInit {
  email = '';
  password = '';
  errorMessage = '';
  infoMessage = '';
  isLoading = false;

  constructor(
    private authService: AuthService,
    public languageService: LanguageService,
    private translate: TranslateService,
    private router: Router,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    if (this.route.snapshot.queryParamMap.get('biometric') === 'cancelled') {
      this.translate.get('AUTH.ERRORS.BIOMETRIC_CANCEL').subscribe((message) => {
        this.errorMessage = message;
      });
    }
  }

  toggleLanguage(): void {
    this.languageService.toggleLanguage();
  }

  async onSubmit(): Promise<void> {
    this.errorMessage = '';
    this.infoMessage = '';

    if (!this.email.trim() || !this.password) {
      this.errorMessage = this.translate.instant('AUTH.ERRORS.FILL_FIELDS');
      return;
    }

    this.isLoading = true;
    try {
      await this.authService.signIn(this.email, this.password);
      await this.router.navigateByUrl('/home', { replaceUrl: true });
    } catch (error) {
      this.errorMessage = this.authService.getErrorMessage(error);
    } finally {
      this.isLoading = false;
    }
  }

  async forgotPassword(): Promise<void> {
    this.errorMessage = '';
    this.infoMessage = '';

    if (!this.email.trim()) {
      this.errorMessage = this.translate.instant('AUTH.ERRORS.NEED_EMAIL');
      return;
    }

    this.isLoading = true;
    try {
      await this.authService.resetPassword(this.email);
      this.infoMessage = this.translate.instant('AUTH.RESET_SENT');
    } catch (error) {
      this.errorMessage = this.authService.getErrorMessage(error);
    } finally {
      this.isLoading = false;
    }
  }
}
