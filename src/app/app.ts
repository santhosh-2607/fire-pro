import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs/operators';

import { ServiceRequestService } from './core/services/service-request.service';
import { SupabaseAuthService } from './core/services/supabase-auth.service';
import { ToastService } from './core/services/toast.service';

interface NavItem {
  label: string;
  path: string;
  /** Show the count of open tickets next to the label. */
  badge?: boolean;
  exact?: boolean;
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly router = inject(Router);
  private readonly requestsService = inject(ServiceRequestService);
  protected readonly toasts = inject(ToastService);
  protected readonly auth = inject(SupabaseAuthService);

  protected readonly year = new Date().getFullYear();
  protected readonly menuOpen = signal(false);

  /** Count shown on the "Requests" nav item. */
  protected readonly openCount = computed(() => this.requestsService.activeRequests().length);

  protected readonly navItems = computed<NavItem[]>(() => {
    const home: NavItem = { label: 'Home', path: '/', exact: true };
    if (this.auth.isAdmin()) {
      return [
        home,
        { label: 'Requests', path: '/requests', badge: true },
        { label: 'Technicians', path: '/technicians' },
        { label: 'Dashboard', path: '/dashboard' },
      ];
    }
    if (this.auth.isTechnician()) {
      return [home, { label: 'My jobs', path: '/technician-dashboard' }];
    }
    return this.auth.isUserSignedIn()
      ? [home, { label: 'Book a Service', path: '/book' }, { label: 'My requests', path: '/my-requests' }]
      : [home];
  });

  constructor() {
    void this.auth.checkAccess();

    // Close the mobile drawer whenever navigation happens.
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(() => this.menuOpen.set(false));
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected async signOut(): Promise<void> {
    try {
      await this.auth.signOut();
    } catch (error) {
      this.toasts.warning(
        'Signed out on this device',
        error instanceof Error ? error.message : 'Supabase could not revoke the session.',
      );
    } finally {
      await this.router.navigateByUrl('/');
    }
  }
}
