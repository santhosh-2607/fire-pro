import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  ISSUE_LABELS,
  SERVICE_STATUS_FILTERS,
  STATUS_LABELS,
} from '../../core/models/service-request.model';
import {
  TECHNICIAN_STATUS_LABELS,
  TECHNICIAN_STATUS_ORDER,
  TechnicianStatus,
} from '../../core/models/technician.model';
import { formatInr } from '../../core/data/pricing';
import { ServiceRequestService } from '../../core/services/service-request.service';
import { TechnicianService } from '../../core/services/technician.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-technicians',
  imports: [RouterLink],
  templateUrl: './technicians.page.html',
  styleUrl: './technicians.page.scss',
})
export class TechniciansPage {
  protected readonly requests = inject(ServiceRequestService);
  private readonly toasts = inject(ToastService);
  protected readonly team = inject(TechnicianService);

  protected readonly statusLabels = TECHNICIAN_STATUS_LABELS;
  protected readonly statusOrder = TECHNICIAN_STATUS_ORDER;
  protected readonly issueLabels = ISSUE_LABELS;
  protected readonly requestStatusLabels = STATUS_LABELS;
  protected readonly formatInr = formatInr;
  protected readonly summary = this.team.teamSummary;

  protected readonly statusFilter = signal<'all' | TechnicianStatus>('all');

  protected readonly visible = computed(() => {
    const filter = this.statusFilter();
    const list = this.team.withWorkload();
    return filter === 'all' ? list : list.filter((t) => t.status === filter);
  });

  /** Live jobs still waiting for someone to be put on them. */
  protected readonly unassigned = computed(() =>
    this.requests
      .activeRequests()
      .filter((r) => !r.technicianId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
  );

  protected readonly unassignedTotal = computed(() =>
    this.unassigned().reduce((sum, r) => sum + r.quotedAmount, 0),
  );

  protected openJobsFor(technicianId: string) {
    return this.requests
      .activeRequests()
      .filter((r) => r.technicianId === technicianId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }

  protected countFor(status: 'all' | TechnicianStatus): number {
    const summary = this.summary();
    if (status === 'all') return summary.count;
    return summary.byStatus[status];
  }

  protected setFilter(status: 'all' | TechnicianStatus): void {
    this.statusFilter.set(status);
  }

  protected cycleStatus(id: string): void {
    const technician = this.team.getById(id);
    this.team.toggleStatus(id);
    const updated = this.team.getById(id);
    if (technician && updated) {
      this.toasts.info(
        `${updated.name} is now ${TECHNICIAN_STATUS_LABELS[updated.status].toLowerCase()}`,
        'Availability updated for new assignments.',
      );
    }
  }

  protected assign(requestId: string, technicianId: string, reference: string): void {
    this.requests.assignTechnician(requestId, technicianId || null);
    const name = technicianId ? this.team.name(technicianId) : 'nobody';
    this.toasts.success(`${reference} assigned`, `Now handled by ${name}.`);
  }

  protected priorityLabel(priority: string): string {
    return priority.charAt(0).toUpperCase() + priority.slice(1);
  }

  protected readonly allRequestFilters = SERVICE_STATUS_FILTERS;

  constructor() {
    void Promise.all([
      this.requests.refreshFromDatabase(),
      this.team.refreshFromDatabase(),
    ]);
  }
}
