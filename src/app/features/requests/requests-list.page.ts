import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import {
  ISSUE_LABELS,
  Priority,
  SERVICE_STATUS_FILTERS,
  STOVE_TYPE_LABELS,
  ServiceRequest,
  ServiceRequestStatus,
  STATUS_LABELS,
  TimeSlot,
  TIME_SLOT_SHORT,
} from '../../core/models/service-request.model';
import { formatInr } from '../../core/data/pricing';
import { ServiceRequestService } from '../../core/services/service-request.service';
import { TechnicianService } from '../../core/services/technician.service';
import { ToastService } from '../../core/services/toast.service';

type SortKey = 'newest' | 'oldest' | 'priority' | 'appointment';
type FilterKey = 'all' | ServiceRequestStatus;

const PRIORITY_RANK: Record<Priority, number> = { urgent: 0, high: 1, normal: 2, low: 3 };

@Component({
  selector: 'app-requests-list',
  imports: [RouterLink, FormsModule],
  templateUrl: './requests-list.page.html',
  styleUrl: './requests-list.page.scss',
})
export class RequestsListPage {
  protected readonly requestsService = inject(ServiceRequestService);
  protected readonly technicians = inject(TechnicianService);
  private readonly toasts = inject(ToastService);

  protected readonly stats = this.requestsService.stats;
  protected readonly formatInr = formatInr;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly stoveLabels = STOVE_TYPE_LABELS;
  protected readonly issueLabels = ISSUE_LABELS;
  protected readonly slotShort = TIME_SLOT_SHORT;
  protected readonly filters = SERVICE_STATUS_FILTERS;

  protected readonly statusFilter = signal<FilterKey>('all');
  protected readonly search = signal('');
  protected readonly sortBy = signal<SortKey>('newest');

  protected readonly rows = computed<ServiceRequest[]>(() => {
    const filter = this.statusFilter();
    const query = this.search().trim().toLowerCase();
    const sort = this.sortBy();

    let list = this.requestsService.requests();
    if (filter !== 'all') {
      list = list.filter((r) => r.status === filter);
    }
    if (query) {
      list = list.filter((r) =>
        [r.reference, r.customerName, r.phone, r.area, r.address, r.stoveBrand, r.pincode]
          .join(' ')
          .toLowerCase()
          .includes(query),
      );
    }

    const sorted = [...list];
    switch (sort) {
      case 'oldest':
        sorted.sort((a, b) => (a.createdAt > b.createdAt ? 1 : -1));
        break;
      case 'priority':
        sorted.sort(
          (a, b) =>
            PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
            (a.createdAt < b.createdAt ? 1 : -1),
        );
        break;
      case 'appointment':
        sorted.sort((a, b) => (a.preferredDate > b.preferredDate ? 1 : -1));
        break;
      default:
        sorted.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    }
    return sorted;
  });

  protected readonly hasRows = computed(() => this.rows().length > 0);

  constructor() {
    void this.requestsService.refreshFromDatabase();
    void this.technicians.refreshFromDatabase();
  }

  protected countFor(filter: FilterKey): number {
    const stats = this.stats();
    switch (filter) {
      case 'all':
        return stats.total;
      case 'pending':
        return stats.pending;
      case 'scheduled':
        return stats.scheduled;
      case 'in_progress':
        return stats.inProgress;
      case 'completed':
        return stats.completed;
      case 'cancelled':
        return stats.cancelled;
      default:
        return 0;
    }
  }

  protected setFilter(filter: FilterKey): void {
    this.statusFilter.set(filter);
  }

  protected onSearch(value: string): void {
    this.search.set(value);
  }

  protected onSort(value: string): void {
    this.sortBy.set(value as SortKey);
  }

  protected clearFilters(): void {
    this.statusFilter.set('all');
    this.search.set('');
    this.sortBy.set('newest');
  }

  protected technicianName(id: string | null): string {
    return this.technicians.name(id);
  }

  protected technicianInitials(id: string | null): string {
    return this.technicians.getById(id)?.initials ?? '—';
  }

  protected technicianTint(id: string | null): string {
    return this.technicians.getById(id)?.tint ?? 'var(--ink-400)';
  }

  protected prettyDate(value: string | null): string {
    if (!value) return '—';
    return new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
    });
  }

  protected isOverdue(request: ServiceRequest): boolean {
    if (request.status === 'completed' || request.status === 'cancelled') return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return new Date(`${request.preferredDate}T00:00:00`).getTime() < today.getTime();
  }

  protected clearData(): void {
    if (!window.confirm('Remove all service requests and technicians? This cannot be undone.')) {
      return;
    }
    this.requestsService.clearData();
    this.technicians.clearData();
    this.clearFilters();
    this.toasts.info('Data cleared', 'All requests and technicians have been removed.');
  }
}
