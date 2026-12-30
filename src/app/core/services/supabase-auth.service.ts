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
const CUSTOMER_SESSION_KEY = 'flamefix.customer.session';
const TECHNICIAN_SESSION_KEY = 'flamefix.technician.session';
type UserRole = 'admin' | 'customer' | 'technician';
const SESSION_KEYS: Record<UserRole, string> = {
  admin: SESSION_KEY,
  customer: CUSTOMER_SESSION_KEY,
  technician: TECHNICIAN_SESSION_KEY,
};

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
  private readonly customerUser = signal<SupabaseUser | null>(null);
  private readonly technicianUser = signal<SupabaseUser | null>(null);
  readonly isAdmin = computed(
    () => this.currentUser()?.email.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );
  readonly isUserSignedIn = computed(() => this.customerUser() !== null);
  readonly customerId = computed(() => this.customerUser()?.id ?? '');
  readonly isTechnician = computed(() => this.technicianUser() !== null);
  readonly technicianEmail = computed(() => this.technicianUser()?.email ?? '');
  readonly configured = isSupabaseConfigured;
  readonly authError = signal('');

  constructor() {
    this.customerUser.set(this.readCustomerSession()?.user ?? null);
    this.technicianUser.set(this.readTechnicianSession()?.user ?? null);
  }

  async checkAccess(): Promise<AccessResult> {
    return this.checkRoleAccess('admin');
  }

  async checkCustomerAccess(): Promise<AccessResult> {
    return this.checkRoleAccess('customer');
  }

  async checkTechnicianAccess(): Promise<AccessResult> {
    return this.checkRoleAccess('technician');
  }

  private async checkRoleAccess(role: UserRole): Promise<AccessResult> {
    this.authError.set('');
    if (!isSupabaseConfigured()) return 'unconfigured';

    try {
      let session = this.readStoredSession(SESSION_KEYS[role]);
      if (!session) {
        this.setRoleUser(role, null);
        return 'unauthenticated';
      }

      if (session.expires_at <= Date.now() + 60_000) {
        session = await this.refreshSession(session.refresh_token, role);
      }

      const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: this.headers(session.access_token),
      });
      if (response.status === 401) {
        this.clearRoleSession(role);
        return 'unauthenticated';
      }
      const user = await this.readUserResponse(response, 'Could not verify the current user.');
      session.user = user;
      await this.data.setUserSession(session.access_token, session.refresh_token);
      if (!(await this.userHasRole(user.email, role))) {
        this.clearRoleSession(role);
        await this.data.clearAdminSession();
        return 'forbidden';
      }

      this.saveRoleSession(session, role);
      this.setRoleUser(role, user);
      return 'allowed';
    } catch (error) {
      this.authError.set(
        error instanceof Error ? error.message : 'Could not verify your Supabase session.',
      );
      return 'error';
    }
  }

  async signIn(email: string, password: string): Promise<void> {
    await this.signInWithRole(email, password, 'admin');
  }

  async signInUser(email: string, password: string): Promise<void> {
    await this.signInWithRole(email, password, 'customer');
  }

  async signInTechnician(email: string, password: string): Promise<void> {
    await this.signInWithRole(email, password, 'technician');
  }

  private async signInWithRole(email: string, password: string, role: UserRole): Promise<void> {
    this.authError.set('');
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase is not configured. Add the project publishable key first.');
    }
    if (role === 'admin' && !(await this.userHasRole(email, role))) {
      throw new Error(this.roleError(role));
    }

    const session = await this.authenticate(email, password);
    if (role === 'admin' && !(await this.userHasRole(session.user.email, role))) {
      throw new Error(this.roleError(role));
    }

    await this.data.clearAdminSession();
    this.clearAllRoleSessions();
    await this.data.setUserSession(session.access_token, session.refresh_token);
    let hasRole: boolean;
    try {
      hasRole = await this.userHasRole(session.user.email, role);
    } catch (error) {
      await this.data.clearAdminSession();
      throw error;
    }
    if (!hasRole) {
      await this.data.clearAdminSession();
      throw new Error(this.roleError(role));
    }

    this.saveRoleSession(session, role);
    this.setRoleUser(role, session.user);
  }

  private async userHasRole(email: string, role: UserRole): Promise<boolean> {
    const normalizedEmail = email.trim().toLowerCase();
    if (role === 'admin') return normalizedEmail === ADMIN_EMAIL.toLowerCase();
    if (normalizedEmail === ADMIN_EMAIL.toLowerCase()) return false;

    const technicians = await this.data.loadTechnicians();
    const technicianAccount = technicians.some(
      (technician) => technician.email.toLowerCase() === normalizedEmail,
    );
    return role === 'technician' ? technicianAccount : !technicianAccount;
  }

  private roleError(role: UserRole): string {
    switch (role) {
      case 'admin':
        return 'This account is not authorized to access the admin dashboard.';
      case 'technician':
        return 'This account is not registered as a FlameFix Pro technician.';
      case 'customer':
        return 'Use the sign-in page assigned to this account.';
    }
  }

  private setRoleUser(role: UserRole, user: SupabaseUser | null): void {
    if (role === 'admin') this.currentUser.set(user);
    if (role === 'customer') this.customerUser.set(user);
    if (role === 'technician') this.technicianUser.set(user);
  }

  private clearRoleSession(role: UserRole): void {
    sessionStorage.removeItem(SESSION_KEYS[role]);
    this.setRoleUser(role, null);
  }

  private clearAllRoleSessions(): void {
    this.clearRoleSession('admin');
    this.clearRoleSession('customer');
    this.clearRoleSession('technician');
  }

  private async authenticate(email: string, password: string): Promise<SupabaseSession> {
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
    return {
      access_token: result['access_token'],
      refresh_token: result['refresh_token'],
      expires_at: Date.now() + result['expires_in'] * 1000,
      user: result['user'],
    };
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
    const customerSession = this.readCustomerSession();
    const technicianSession = this.readTechnicianSession();
    this.clearAllRoleSessions();
    await this.data.clearAdminSession();
    const activeSession = session ?? customerSession ?? technicianSession;
    if (!activeSession || !isSupabaseConfigured()) return;

    const response = await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
      method: 'POST',
      headers: this.headers(activeSession.access_token),
    });
    if (!response.ok) {
      const body: unknown = await response.json().catch(() => null);
      throw new Error(errorMessage(body, 'Supabase could not revoke the current session.'));
    }
  }

  private async refreshSession(refreshToken: string, role: UserRole): Promise<SupabaseSession> {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    const body: unknown = await response.json();
    if (!response.ok) {
      this.clearRoleSession(role);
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
    this.saveRoleSession(session, role);
    await this.data.setUserSession(session.access_token, session.refresh_token);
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
    return this.readStoredSession(SESSION_KEY);
  }

  private readCustomerSession(): SupabaseSession | null {
    return this.readStoredSession(CUSTOMER_SESSION_KEY);
  }

  private readTechnicianSession(): SupabaseSession | null {
    return this.readStoredSession(TECHNICIAN_SESSION_KEY);
  }

  private readStoredSession(key: string): SupabaseSession | null {
    const stored = sessionStorage.getItem(key);
    if (!stored) return null;
    try {
      const parsed: unknown = JSON.parse(stored);
      if (isSupabaseSession(parsed)) return parsed;
    } catch {
      sessionStorage.removeItem(key);
      return null;
    }
    sessionStorage.removeItem(key);
    return null;
  }

  private saveRoleSession(session: SupabaseSession, role: UserRole): void {
    sessionStorage.setItem(SESSION_KEYS[role], JSON.stringify(session));
  }
}
