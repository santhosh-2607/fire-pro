import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  ISSUE_LABELS,
  IssueCategory,
  PRIORITY_LABELS,
  STATUS_DESCRIPTIONS,
  STATUS_LABELS,
  STOVE_TYPE_LABELS,
} from '../../core/models/service-request.model';
import { TECHNICIAN_STATUS_LABELS } from '../../core/models/technician.model';
import { formatInr } from '../../core/data/pricing';
import { ServiceRequestService } from '../../core/services/service-request.service';
import { TechnicianService } from '../../core/services/technician.service';
import { FriendlyDatePipe } from '../../shared/status-badge.pipe';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, FriendlyDatePipe],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
})
export class DashboardPage {
  protected readonly requests = inject(ServiceRequestService);
  protected readonly team = inject(TechnicianService);

  protected readonly stats = this.requests.stats;
  protected readonly attention = this.requests.needsAttention;
  protected readonly formatInr = formatInr;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly statusDescriptions = STATUS_DESCRIPTIONS;
  protected readonly issueLabels = ISSUE_LABELS;
  protected readonly stoveLabels = STOVE_TYPE_LABELS;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly techStatusLabels = TECHNICIAN_STATUS_LABELS;

  constructor() {
    void Promise.all([
      this.requests.refreshFromDatabase(),
      this.team.refreshFromDatabase(),
    ]);
  }

  /** Tallest bar in the 7-day trend, used to scale the chart. */
  private readonly trendPeak = computed(() => {
    const values = this.stats().trend.flatMap((day) => [day.created, day.completed]);
    return Math.max(1, ...values);
  });

  /** Peak count across the issue mix, for the horizontal bars. */
  protected readonly issuePeak = computed(() => {
    const counts = this.stats().issueBreakdown.map((i) => i.count);
    return Math.max(1, ...counts);
  });

  protected readonly trendTotal = computed(() =>
    this.stats().trend.reduce((sum, day) => sum + day.created, 0),
  );

  protected readonly completedThisWeek = computed(() =>
    this.stats().trend.reduce((sum, day) => sum + day.completed, 0),
  );

  protected barPercent(value: number): number {
    return Math.round((value / this.trendPeak()) * 100);
  }

  protected issuePercent(value: number): number {
    return Math.round((value / this.issuePeak()) * 100);
  }

  protected issueLabel(key: string): string {
    return ISSUE_LABELS[key as IssueCategory] ?? key;
  }
}
