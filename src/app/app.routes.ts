import { Routes } from '@angular/router';

import { dashboardAuthGuard } from './core/services/dashboard-auth.guard';

/**
 * Every feature is lazy loaded so the first paint of the landing page stays
 * fast. Page titles are declared here so the tab title travels with the route.
 */
export const routes: Routes = [
  {
    path: '',
    title: 'FlameFix Pro — Gas Stove Repair & Service',
    loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage),
  },
  {
    path: 'book',
    title: 'Book a Service — FlameFix Pro',
    loadComponent: () => import('./features/booking/booking.page').then((m) => m.BookingPage),
  },
  {
    path: 'requests',
    title: 'Service Requests — FlameFix Pro',
    canActivate: [dashboardAuthGuard],
    loadComponent: () =>
      import('./features/requests/requests-list.page').then((m) => m.RequestsListPage),
  },
  {
    path: 'requests/:id',
    title: 'Request Detail — FlameFix Pro',
    canActivate: [dashboardAuthGuard],
    loadComponent: () =>
      import('./features/requests/request-detail.page').then((m) => m.RequestDetailPage),
  },
  {
    path: 'technicians',
    title: 'Technicians — FlameFix Pro',
    canActivate: [dashboardAuthGuard],
    loadComponent: () =>
      import('./features/technicians/technicians.page').then((m) => m.TechniciansPage),
  },
  {
    path: 'admin-login',
    title: 'Admin Sign In — FlameFix Pro',
    loadComponent: () =>
      import('./features/admin-login/admin-login.page').then((m) => m.AdminLoginPage),
  },
  {
    path: 'login',
    title: 'Sign In — FlameFix Pro',
    loadComponent: () =>
      import('./features/admin-login/admin-login.page').then((m) => m.AdminLoginPage),
  },
  {
    path: 'register',
    title: 'Create Account — FlameFix Pro',
    loadComponent: () =>
      import('./features/register/register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'dashboard',
    title: 'Dashboard — FlameFix Pro',
    canActivate: [dashboardAuthGuard],
    loadComponent: () => import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
  },
  {
    path: '**',
    title: 'Not Found — FlameFix Pro',
    loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage),
  },
];
