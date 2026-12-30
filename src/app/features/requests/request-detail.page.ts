import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import {
  ISSUE_LABELS,
  PRIORITY_LABELS,
  SERVICE_STATUS_FILTERS,
  STATUS_DESCRIPTIONS,
  STATUS_LABELS,
  STOVE_TYPE_LABELS,
  TIME_SLOT_LABELS,
  allowedTransitions,
} from '../../core/models/service-request.model';
import { formatInr } from '../../core/data/pricing';
import { ServiceRequestService } from '../../core/services/service-request.service';
import { TechnicianService } from '../../core/services/technician.service';
import { ToastService } from '../../core/services/toast.service';
import { FriendlyDatePipe } from '../../shared/status-badge.pipe';

@Component({
  selector: 'app-request-detail',
  imports: [RouterLink, FriendlyDatePipe],
  templateUrl: './request-detail.page.html',
  styleUrl: './request-detail.page.scss',
})
export class RequestDetailPage {
  protected readonly requestsService = inject(ServiceRequestService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly technicians = inject(TechnicianService);

  /** Bound from the `:id` route parameter by withComponentInputBinding(). */
  readonly id = input<string>('');

  protected readonly formatInr = formatInr;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly statusDescriptions = STATUS_DESCRIPTIONS;
  protected readonly stoveLabels = STOVE_TYPE_LABELS;
  protected readonly issueLabels = ISSUE_LABELS;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly slotLabels = TIME_SLOT_LABELS;
  protected readonly statusSteps = SERVICE_STATUS_FILTERS.filter(
    (f) => f.key !== 'all' && f.key !== 'cancelled',
  );

  protected readonly request = computed(() => this.requestsService.getById(this.id()));

  protected readonly technician = computed(() =>
    this.technicians.getById(this.request()?.technicianId ?? null),
  );

  /** Label of the single forward action available from the current status. */
  protected readonly nextStatusLabel = computed(() => {
    const request = this.request();
    if (!request) return null;
    const [next] = allowedTransitions(request.status);
    return next ? STATUS_LABELS[next] : null;
  });

  protected readonly noteSaved = signal(false);
  protected readonly loading = signal(true);

  constructor() {
    void Promise.all([
      this.requestsService.refreshFromDatabase(),
      this.technicians.refreshFromDatabase(),
    ]).finally(() => this.loading.set(false));
  }

  protected stepState(index: number): 'done' | 'current' | 'todo' {
    const request = this.request();
    if (!request) return 'todo';
    if (request.status === 'cancelled') return 'todo';
    const currentIndex = this.statusSteps.findIndex((s) => s.key === request.status);
    if (index < currentIndex) return 'done';
    if (index === currentIndex) return 'current';
    return 'todo';
  }

  protected isStepDone(index: number): boolean {
    return this.stepState(index) === 'done';
  }

  protected isStepCurrent(index: number): boolean {
    return this.stepState(index) === 'current';
  }

  protected advance(): void {
    const request = this.request();
    if (!request) return;
    const updated = this.requestsService.advanceStatus(request.id);
    if (updated) {
      this.toasts.success(
        `Moved to ${STATUS_LABELS[updated.status]}`,
        `${updated.reference} updated successfully.`,
      );
    }
  }

  protected cancel(): void {
    const request = this.request();
    if (!request) return;
    this.requestsService.setStatus(request.id, 'cancelled', 'Cancelled by admin.');
    this.toasts.warning('Request cancelled', `${request.reference} has been closed as cancelled.`);
  }

  protected assign(technicianId: string): void {
    const request = this.request();
    if (!request) return;
    this.requestsService.assignTechnician(request.id, technicianId || null);
    const name = technicianId ? this.technicians.name(technicianId) : 'nobody';
    this.toasts.success('Technician updated', `${request.reference} is now assigned to ${name}.`);
  }

  protected saveFinalAmount(value: string): void {
    const request = this.request();
    if (!request) return;
    const amount = Number.parseInt(value, 10);
    if (!Number.isFinite(amount) || amount < 0) {
      this.toasts.error('Enter a valid amount', 'The final amount must be a positive number.');
      return;
    }
    this.requestsService.update(request.id, { finalAmount: amount });
    this.toasts.success('Final amount saved', `Billed amount set to ${formatInr(amount)}.`);
  }

  protected addNote(value: string): void {
    const note = value.trim();
    const request = this.request();
    if (!request || !note) {
      if (!note) this.toasts.warning('Note is empty', 'Type something before saving.');
      return;
    }
    this.requestsService.addNote(request.id, note);
    this.toasts.success('Note added to the activity log');
  }

  protected deleteRequest(): void {
    const request = this.request();
    if (!request) return;
    const confirmed = window.confirm(
      `Delete ${request.reference}? This removes the ticket from the demo board and cannot be undone.`,
    );
    if (!confirmed) return;
    this.requestsService.remove(request.id);
    this.toasts.info('Request deleted', `${request.reference} was removed.`);
    void this.router.navigate(['/requests']);
  }

  protected callCustomer(phone: string): void {
    window.location.href = `tel:${phone.replace(/\s/g, '')}`;
  }
}
