import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { SupabaseAuthService } from './supabase-auth.service';

export const dashboardAuthGuard: CanActivateFn = async () => {
  const auth = inject(SupabaseAuthService);
  const router = inject(Router);
  const result = await auth.checkAccess();

  if (result === 'allowed') return true;
  if (result === 'forbidden') {
    auth.authError.set('This account is not authorized to access the dashboard.');
  } else if (result === 'unconfigured') {
    auth.authError.set('Supabase is not configured. Add the project publishable key first.');
  }

  return router.createUrlTree(['/admin-login'], {
    queryParams: result === 'error' ? { verificationFailed: 'true' } : undefined,
  });
};

export const customerAuthGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(SupabaseAuthService);
  const router = inject(Router);
  const result = await auth.checkCustomerAccess();

  if (result === 'allowed') return true;
  if (result === 'forbidden') {
    auth.authError.set('Sign in with a customer account to book and track services.');
  } else if (result === 'unconfigured') {
    auth.authError.set('Supabase is not configured. Add the project publishable key first.');
  }

  return router.createUrlTree(['/login'], {
    queryParams: { returnUrl: state.url },
  });
};

export const technicianAuthGuard: CanActivateFn = async () => {
  const auth = inject(SupabaseAuthService);
  const router = inject(Router);
  const result = await auth.checkTechnicianAccess();

  if (result === 'allowed') return true;
  if (result === 'forbidden') {
    auth.authError.set('This account is not authorized for the technician dashboard.');
  } else if (result === 'unconfigured') {
    auth.authError.set('Supabase is not configured. Add the project publishable key first.');
  }

  return router.createUrlTree(['/technician-login']);
};
