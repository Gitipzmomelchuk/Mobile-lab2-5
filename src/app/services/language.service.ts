import { Injectable } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

const STORAGE_KEY = 'app-lang';

@Injectable({
  providedIn: 'root',
})
export class LanguageService {
  constructor(private translate: TranslateService) {
    this.translate.addLangs(['uk', 'en']);
    this.translate.setDefaultLang('uk');
    const saved = localStorage.getItem(STORAGE_KEY) || 'uk';
    this.translate.use(saved);
  }

  get currentLang(): string {
    return this.translate.currentLang || 'uk';
  }

  setLanguage(lang: 'uk' | 'en'): void {
    this.translate.use(lang);
    localStorage.setItem(STORAGE_KEY, lang);
  }

  toggleLanguage(): void {
    const next = this.currentLang === 'uk' ? 'en' : 'uk';
    this.setLanguage(next);
  }
}
