import { computed, inject, Injectable, signal } from '@angular/core';

import {
  ADMIN_EMAIL,
  isSupabaseConfigured,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
} from './supabase-auth.config';
import { SupabaseDataService } from './supabase-data.service';

interface SupabaseUser {
  id: string;
  email: string;
}

interface SupabaseSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: SupabaseUser;
}

type AccessResult = 'allowed' | 'unauthenticated' | 'forbidden' | 'unconfigured' | 'error';

const SESSION_KEY = 'flamefix.admin.session';

function isSupabaseUser(value: unknown): value is SupabaseUser {
  if (!value || typeof value !== 'object') return false;
  const user = value as Record<string, unknown>;
  return typeof user['id'] === 'string' && typeof user['email'] === 'string';
}

function isSupabaseSession(value: unknown): value is SupabaseSession {
  if (!value || typeof value !== 'object') return false;
  const session = value as Record<string, unknown>;
  return (
    typeof session['access_token'] === 'string' &&
    typeof session['refresh_token'] === 'string' &&
    typeof session['expires_at'] === 'number' &&
    isSupabaseUser(session['user'])
  );
}

function errorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== 'object') return fallback;
  const value = body as Record<string, unknown>;
  const message = value['msg'] ?? value['message'] ?? value['error_description'];
  return typeof message === 'string' ? message : fallback;
}

@Injectable({ providedIn: 'root' })
export class SupabaseAuthService {
  private readonly data = inject(SupabaseDataService);
  private readonly currentUser = signal<SupabaseUser | null>(null);
  readonly isAdmin = computed(
    () => this.currentUser()?.email.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );
  readonly configured = isSupabaseConfigured;
  readonly authError = signal('');

  async checkAccess(): Promise<AccessResult> {
    this.authError.set('');
    if (!isSupabaseConfigured()) return 'unconfigured';

    try {
      let session = this.readSession();
      if (!session) {
        this.currentUser.set(null);
        return 'unauthenticated';
      }

      if (session.expires_at <= Date.now() + 60_000) {
        session = await this.refreshSession(session.refresh_token);
      }

      const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: this.headers(session.access_token),
      });
      if (response.status === 401) {
        this.clearSession();
        return 'unauthenticated';
      }
      const user = await this.readUserResponse(response, 'Could not verify the current user.');
      if (user.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
        this.clearSession();
        return 'forbidden';
      }

      session.user = user;
      this.saveSession(session);
      this.currentUser.set(user);
      return 'allowed';
    } catch (error) {
      this.authError.set(
        error instanceof Error ? error.message : 'Could not verify your Supabase session.',
      );
      return 'error';
    }
  }

  async signIn(email: string, password: string): Promise<void> {
    this.authError.set('');
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase is not configured. Add the project publishable key first.');
    }
    if (email.trim().toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      throw new Error('This account is not authorized to access the dashboard.');
    }

    const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ email: email.trim(), password }),
    });
    const body: unknown = await response.json();
    if (!response.ok) {
      throw new Error(errorMessage(body, 'Supabase sign-in failed.'));
    }
    if (!body || typeof body !== 'object') {
      throw new Error('Supabase returned an invalid sign-in response.');
    }

    const result = body as Record<string, unknown>;
    if (
      typeof result['access_token'] !== 'string' ||
      typeof result['refresh_token'] !== 'string' ||
      typeof result['expires_in'] !== 'number' ||
      !isSupabaseUser(result['user'])
    ) {
      throw new Error('Supabase returned an incomplete sign-in response.');
    }
    if (result['user'].email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      throw new Error('This account is not authorized to access the dashboard.');
    }

    const session: SupabaseSession = {
      access_token: result['access_token'],
      refresh_token: result['refresh_token'],
      expires_at: Date.now() + result['expires_in'] * 1000,
      user: result['user'],
    };
    this.saveSession(session);
    await this.data.setAdminSession(session.access_token, session.refresh_token);
    this.currentUser.set(session.user);
  }

  async signUp(
    email: string,
    password: string,
    fullName: string,
    phone: string,
  ): Promise<void> {
    this.authError.set('');
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase is not configured. Add the project publishable key first.');
    }

    const response = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        email: email.trim(),
        password,
        data: {
          full_name: fullName.trim(),
          phone: phone.trim(),
        },
      }),
    });
    const body: unknown = await response.json();
    if (!response.ok) {
      throw new Error(errorMessage(body, 'Could not create your account.'));
    }
  }

  async signOut(): Promise<void> {
    const session = this.readSession();
    this.clearSession();
    await this.data.clearAdminSession();
    if (!session || !isSupabaseConfigured()) return;

    const response = await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
      method: 'POST',
      headers: this.headers(session.access_token),
    });
    if (!response.ok) {
      const body: unknown = await response.json().catch(() => null);
      throw new Error(errorMessage(body, 'Supabase could not revoke the current session.'));
    }
  }

  private async refreshSession(refreshToken: string): Promise<SupabaseSession> {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    const body: unknown = await response.json();
    if (!response.ok) {
      this.clearSession();
      throw new Error(errorMessage(body, 'Your session expired. Please sign in again.'));
    }
    if (!body || typeof body !== 'object') {
      throw new Error('Supabase returned an invalid session refresh response.');
    }

    const result = body as Record<string, unknown>;
    if (
      typeof result['access_token'] !== 'string' ||
      typeof result['refresh_token'] !== 'string' ||
      typeof result['expires_in'] !== 'number' ||
      !isSupabaseUser(result['user'])
    ) {
      throw new Error('Supabase returned an incomplete session refresh response.');
    }
    const session: SupabaseSession = {
      access_token: result['access_token'],
      refresh_token: result['refresh_token'],
      expires_at: Date.now() + result['expires_in'] * 1000,
      user: result['user'],
    };
    this.saveSession(session);
    await this.data.setAdminSession(session.access_token, session.refresh_token);
    return session;
  }

  private async readUserResponse(response: Response, fallback: string): Promise<SupabaseUser> {
    const body: unknown = await response.json();
    if (!response.ok) throw new Error(errorMessage(body, fallback));
    if (!isSupabaseUser(body)) throw new Error('Supabase returned an invalid user response.');
    return body;
  }

  private headers(accessToken?: string): HeadersInit {
    return {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${accessToken ?? SUPABASE_PUBLISHABLE_KEY}`,
      'Content-Type': 'application/json',
    };
  }

  private readSession(): SupabaseSession | null {
    const stored = sessionStorage.getItem(SESSION_KEY);
    if (!stored) return null;
    try {
      const parsed: unknown = JSON.parse(stored);
      if (isSupabaseSession(parsed)) return parsed;
    } catch {
      this.clearSession();
      return null;
    }
    this.clearSession();
    return null;
  }

  private saveSession(session: SupabaseSession): void {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  private clearSession(): void {
    sessionStorage.removeItem(SESSION_KEY);
    this.currentUser.set(null);
  }
}
