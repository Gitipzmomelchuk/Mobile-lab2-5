import { Injectable } from '@angular/core';
import { DatePicker } from '@capacitor-community/date-picker';
import { Capacitor } from '@capacitor/core';

@Injectable({
  providedIn: 'root',
})
export class DatePickerService {
  async pickDateTime(current?: number | null): Promise<number | null> {
    if (Capacitor.isNativePlatform()) {
      try {
        const result = await DatePicker.present({
          mode: 'dateAndTime',
          date: current ? new Date(current).toISOString() : new Date().toISOString(),
          locale: 'uk-UA',
          doneText: 'Готово',
          cancelText: 'Скасувати',
        });
        return new Date(result.value).getTime();
      } catch {
        return null;
      }
    }

    const fallback = prompt(
      'Термін виконання (формат: РРРР-ММ-ДД ГГ:ХХ)',
      current
        ? this.formatForPrompt(current)
        : this.formatForPrompt(Date.now())
    );

    if (!fallback?.trim()) {
      return null;
    }

    const parsed = new Date(fallback.replace(' ', 'T'));
    return Number.isNaN(parsed.getTime()) ? null : parsed.getTime();
  }

  private formatForPrompt(ms: number): string {
    const d = new Date(ms);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
}
