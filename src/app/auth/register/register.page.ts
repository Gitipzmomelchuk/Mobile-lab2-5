import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { AuthService } from '../../services/auth.service';
import { LanguageService } from '../../services/language.service';

@Component({
  selector: 'app-register',
  templateUrl: './register.page.html',
  styleUrls: ['./register.page.scss'],
  standalone: false,
})
export class RegisterPage {
  displayName = '';
  email = '';
  phone = '';
  birthDate = '';
  password = '';
  confirmPassword = '';
  errorMessage = '';
  isLoading = false;

  constructor(
    private authService: AuthService,
    public languageService: LanguageService,
    private translate: TranslateService,
    private router: Router
  ) {}

  toggleLanguage(): void {
    this.languageService.toggleLanguage();
  }

  async onSubmit(): Promise<void> {
    this.errorMessage = '';

    if (!this.displayName.trim() || !this.email.trim() || !this.password) {
      this.errorMessage = this.translate.instant('AUTH.ERRORS.FILL_ALL');
      return;
    }

    if (this.password.length < 6) {
      this.errorMessage = this.translate.instant('AUTH.ERRORS.PASSWORD_SHORT');
      return;
    }

    if (this.password !== this.confirmPassword) {
      this.errorMessage = this.translate.instant('AUTH.ERRORS.PASSWORD_MISMATCH');
      return;
    }

    this.isLoading = true;
    try {
      await this.authService.signUp(this.email, this.password, {
        displayName: this.displayName,
        phone: this.phone,
        birthDate: this.birthDate,
      });
      await this.router.navigateByUrl('/home', { replaceUrl: true });
    } catch (error) {
      this.errorMessage = this.authService.getErrorMessage(error);
    } finally {
      this.isLoading = false;
    }
  }
}
