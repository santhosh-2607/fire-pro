import { Component, computed, inject, signal } from '@angular/core';

import {
  ISSUE_LABELS,
  ServiceRequest,
  STATUS_LABELS,
} from '../../core/models/service-request.model';
import { formatInr } from '../../core/data/pricing';
import { SupabaseAuthService } from '../../core/services/supabase-auth.service';
import { ServiceRequestService } from '../../core/services/service-request.service';
import { TechnicianService } from '../../core/services/technician.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-technician-dashboard',
  templateUrl: './technician-dashboard.page.html',
})
export class TechnicianDashboardPage {
  private readonly auth = inject(SupabaseAuthService);
  protected readonly requestsService = inject(ServiceRequestService);
  protected readonly team = inject(TechnicianService);
  private readonly toasts = inject(ToastService);

  protected readonly statusLabels = STATUS_LABELS;
  protected readonly issueLabels = ISSUE_LABELS;
  protected readonly formatInr = formatInr;
  protected readonly busyRequestId = signal('');
  protected readonly loading = signal(true);
  protected readonly technician = computed(() =>
    this.team.getByEmail(this.auth.technicianEmail()),
  );
  protected readonly jobs = computed(() => {
    const technicianId = this.technician()?.id;
    if (!technicianId) return [];
    return this.requestsService
      .requests()
      .filter((request) => request.technicianId === technicianId)
      .sort((a, b) => (a.preferredDate > b.preferredDate ? 1 : -1));
  });
  protected readonly openJobs = computed(() =>
    this.jobs().filter((job) => job.status === 'scheduled' || job.status === 'in_progress'),
  );
  protected readonly hasCompletedJobs = computed(() =>
    this.jobs().some((job) => job.status === 'completed'),
  );

  constructor() {
    void Promise.all([
      this.requestsService.refreshFromDatabase(),
      this.team.refreshFromDatabase(),
    ]).finally(() => this.loading.set(false));
  }

  protected async updateStatus(
    request: ServiceRequest,
    status: 'in_progress' | 'completed',
  ): Promise<void> {
    this.busyRequestId.set(request.id);
    try {
      const updated = await this.requestsService.setTechnicianStatus(request.id, status);
      this.toasts.success(
        `${updated.reference} updated`,
        `Job marked ${STATUS_LABELS[updated.status].toLowerCase()}.`,
      );
    } catch (error) {
      this.toasts.error(
        'Could not update this job',
        error instanceof Error ? error.message : 'Please try again or contact your administrator.',
      );
    } finally {
      this.busyRequestId.set('');
    }
  }

  protected prettyDate(value: string): string {
    return new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
}
