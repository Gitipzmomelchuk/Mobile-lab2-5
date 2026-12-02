import { Injectable, inject } from '@angular/core';
import {
  Auth,
  User,
  authState,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from '@angular/fire/auth';
import { Firestore, doc, serverTimestamp, setDoc } from '@angular/fire/firestore';
import { FirebaseError } from 'firebase/app';
import { Observable } from 'rxjs';

const USER_ID_KEY = 'todoUserId';

export interface RegisterProfile {
  displayName: string;
  phone?: string;
  birthDate?: string;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly auth = inject(Auth);
  private readonly firestore = inject(Firestore);
  readonly user$: Observable<User | null> = authState(this.auth);

  get currentUser(): User | null {
    return this.auth.currentUser;
  }

  get storedUserId(): string | null {
    return localStorage.getItem(USER_ID_KEY);
  }

  async signIn(email: string, password: string): Promise<void> {
    const credential = await signInWithEmailAndPassword(
      this.auth,
      email.trim(),
      password
    );
    this.rememberUser(credential.user.uid);
  }

  async signUp(
    email: string,
    password: string,
    profile: RegisterProfile
  ): Promise<void> {
    const credential = await createUserWithEmailAndPassword(
      this.auth,
      email.trim(),
      password
    );

    const name = profile.displayName.trim();
    if (credential.user) {
      await updateProfile(credential.user, { displayName: name });
      this.rememberUser(credential.user.uid);
      await this.saveProfile(credential.user.uid, email.trim(), profile);
    }
  }

  async resetPassword(email: string): Promise<void> {
    await sendPasswordResetEmail(this.auth, email.trim());
  }

  async signOut(): Promise<void> {
    localStorage.removeItem(USER_ID_KEY);
    await signOut(this.auth);
  }

  getErrorMessage(error: unknown): string {
    const code =
      error instanceof FirebaseError
        ? error.code
        : (error as { code?: string })?.code;

    switch (code) {
      case 'auth/invalid-email':
        return 'Невірний формат email.';
      case 'auth/user-disabled':
        return 'Обліковий запис деактивовано.';
      case 'auth/user-not-found':
        return 'Користувача з таким email не знайдено.';
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'Невірний email або пароль.';
      case 'auth/email-already-in-use':
        return 'Цей email вже зареєстровано.';
      case 'auth/weak-password':
        return 'Пароль занадто слабкий (мінімум 6 символів).';
      case 'auth/too-many-requests':
        return 'Забагато спроб. Спробуйте пізніше.';
      case 'auth/operation-not-allowed':
        return 'Email/пароль не увімкнено в Firebase Console.';
      case 'auth/network-request-failed':
        return 'Помилка мережі. Перевірте з’єднання.';
      case 'auth/invalid-api-key':
      case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
        return 'Невірний Firebase API key. Перевірте environment.ts.';
      default:
        return 'Сталася помилка. Спробуйте ще раз.';
    }
  }

  private rememberUser(uid: string): void {
    localStorage.setItem(USER_ID_KEY, uid);
  }

  private async saveProfile(
    uid: string,
    email: string,
    profile: RegisterProfile
  ): Promise<void> {
    try {
      await setDoc(doc(this.firestore, 'users', uid), {
        uid,
        email,
        displayName: profile.displayName.trim(),
        phone: profile.phone?.trim() || null,
        birthDate: profile.birthDate || null,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      console.warn('User profile was not saved to Firestore', error);
    }
  }
}
