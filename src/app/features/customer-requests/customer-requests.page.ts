import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';

import {
  ISSUE_LABELS,
  STATUS_LABELS,
  STOVE_TYPE_LABELS,
  TIME_SLOT_SHORT,
} from '../../core/models/service-request.model';
import { ServiceRequestService } from '../../core/services/service-request.service';

@Component({
  selector: 'app-customer-requests',
  imports: [DatePipe, RouterLink],
  templateUrl: './customer-requests.page.html',
})
export class CustomerRequestsPage {
  protected readonly requestService = inject(ServiceRequestService);
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly issueLabels = ISSUE_LABELS;
  protected readonly stoveLabels = STOVE_TYPE_LABELS;
  protected readonly slotLabels = TIME_SLOT_SHORT;
  protected readonly loading = signal(true);

  protected readonly requests = computed(() =>
    [...this.requestService.requests()].sort((a, b) =>
      a.createdAt < b.createdAt ? 1 : -1,
    ),
  );

  constructor() {
    void this.requestService.refreshFromDatabase().finally(() => this.loading.set(false));
  }

  protected prettyDate(value: string): string {
    return new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
}
