import { computed, inject, Injectable, signal } from '@angular/core';
import {
  ACTIVE_STATUSES,
  NewServiceRequest,
  Priority,
  ServiceRequest,
  ServiceRequestStatus,
  STATUS_LABELS,
  STATUS_ORDER,
  allowedTransitions,
} from '../models/service-request.model';
import { estimateQuote } from '../data/pricing';
import { SupabaseDataService } from './supabase-data.service';

const STORAGE_KEY = 'flamefixpro.requests.v1';

export interface DashboardStats {
  total: number;
  pending: number;
  scheduled: number;
  inProgress: number;
  completed: number;
  cancelled: number;
  active: number;
  urgent: number;
  unassigned: number;
  todayCount: number;
  completionRate: number;
  avgResolutionDays: number;
  billedRevenue: number;
  pipelineValue: number;
  statusBreakdown: { status: ServiceRequestStatus; label: string; count: number; pct: number }[];
  issueBreakdown: { label: string; count: number }[];
  trend: { label: string; date: string; created: number; completed: number }[];
}

function loadFromStorage(): ServiceRequest[] | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ServiceRequest[];
    return Array.isArray(parsed) && parsed.length ? parsed : null;
  } catch {
    return null;
  }
}

const PRIORITY_WEIGHT: Record<Priority, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
  low: 3,
};

@Injectable({ providedIn: 'root' })
export class ServiceRequestService {
  private readonly data = inject(SupabaseDataService);
  private readonly _requests = signal<ServiceRequest[]>(
    loadFromStorage() ?? [],
  );
  readonly databaseError = signal('');

  /** Read-only view of every request, newest first. */
  readonly requests = this._requests.asReadonly();

  /** Everything still on the board (pending / scheduled / in progress). */
  readonly activeRequests = computed(() =>
    this._requests().filter((r) => ACTIVE_STATUSES.includes(r.status)),
  );

  readonly stats = computed<DashboardStats>(() => this.computeStats(this._requests()));

  /** Small derived list used by the dashboard "needs attention" panel. */
  readonly needsAttention = computed(() =>
    this._requests()
      .filter((r) => r.status === 'pending' || r.priority === 'urgent')
      .filter((r) => r.status !== 'completed' && r.status !== 'cancelled')
      .sort(
        (a, b) =>
          PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority] ||
          (a.createdAt < b.createdAt ? 1 : -1),
      )
      .slice(0, 6),
  );

  private nextTicketNumber = this.computeNextTicketNumber();
  private loadGeneration = 0;

  constructor() {
    this._requests.set([]);
    this.persist();
    void this.loadFromDatabase();
  }

  getById(id: string): ServiceRequest | undefined {
    return this._requests().find((r) => r.id === id);
  }

  /** Reactive getter for a single request (used with a route param). */
  watchById(id: string | null) {
    return computed(() => (id ? this.getById(id) : undefined));
  }

  async create(
    payload: NewServiceRequest,
    customerId: string | null = null,
  ): Promise<ServiceRequest> {
    const now = new Date().toISOString();
    const request: ServiceRequest = {
      ...payload,
      customerId,
      id: `req-${Math.random().toString(36).slice(2, 10)}`,
      reference: `GS-${this.nextTicketNumber++}`,
      status: 'pending',
      technicianId: null,
      createdAt: now,
      updatedAt: now,
      scheduledFor: null,
      completedAt: null,
      quotedAmount: estimateQuote(
        payload.issueCategory,
        payload.stoveType,
        payload.priority === 'urgent',
      ),
      finalAmount: null,
      notes: '',
      history: [{ status: 'pending', at: now, by: 'Customer', note: 'Booking submitted online.' }],
    };
    this._requests.update((list) => [request, ...list]);
    this.persist();
    try {
      await this.data.insertRequest(request);
      this.databaseError.set('');
    } catch (error) {
      this._requests.update((list) => list.filter((item) => item.id !== request.id));
      this.persist();
      this.setDatabaseError(error);
      throw error;
    }
    return request;
  }

  async refreshFromDatabase(): Promise<void> {
    this.loadGeneration += 1;
    this._requests.set([]);
    this.persist();
    this.databaseError.set('');
    await this.loadFromDatabase();
  }

  update(id: string, changes: Partial<ServiceRequest>, note?: string): void {
    const now = new Date().toISOString();
    this._requests.update((list) =>
      list.map((r) => {
        if (r.id !== id) return r;
        const updated: ServiceRequest = { ...r, ...changes, updatedAt: now };
        if (changes.status) {
          updated.history = [
            ...r.history,
            { status: changes.status, at: now, by: 'Admin (you)', note },
          ];
        }
        return updated;
      }),
    );
    this.persist();
    const updated = this._requests().find((request) => request.id === id);
    if (updated) void this.saveToDatabase(updated);
  }

  /** Move a ticket to its next state in the workflow. */
  advanceStatus(id: string, note?: string): ServiceRequest | undefined {
    const request = this.getById(id);
    if (!request) return undefined;
    const [next] = allowedTransitions(request.status);
    if (!next) return request;
    return this.setStatus(id, next, note);
  }

  setStatus(id: string, status: ServiceRequestStatus, note?: string): ServiceRequest | undefined {
    const request = this.getById(id);
    if (!request) return undefined;
    const now = new Date().toISOString();
    const changes: Partial<ServiceRequest> = { status };

    if (status === 'scheduled' && !request.scheduledFor) {
      changes.scheduledFor = `${request.preferredDate}T10:00:00.000Z`;
    }
    if (status === 'completed') {
      changes.completedAt = now;
      changes.finalAmount = request.finalAmount ?? request.quotedAmount;
    }
    if (status === 'pending') {
      changes.technicianId = null;
      changes.scheduledFor = null;
    }

    this.update(id, changes, note ?? `Status moved to ${STATUS_LABELS[status]}.`);
    return this.getById(id);
  }

  async setTechnicianStatus(
    id: string,
    status: 'in_progress' | 'completed',
  ): Promise<ServiceRequest> {
    const updated = await this.data.updateAssignedRequestStatus(id, status);
    this._requests.update((list) => list.map((request) => request.id === id ? updated : request));
    this.persist();
    return updated;
  }

  assignTechnician(id: string, technicianId: string | null, note?: string): void {
    const request = this.getById(id);
    if (!request) return;
    const willSchedule = technicianId !== null && request.status === 'pending';
    this.update(
      id,
      {
        technicianId,
        ...(willSchedule
          ? {
              status: 'scheduled' as ServiceRequestStatus,
              scheduledFor: request.scheduledFor ?? `${request.preferredDate}T10:00:00.000Z`,
            }
          : {}),
      },
      note ??
        (technicianId
          ? willSchedule
            ? 'Technician assigned, visit slot confirmed.'
            : 'Technician reassigned.'
          : 'Technician unassigned.'),
    );
  }

  addNote(id: string, note: string): void {
    const request = this.getById(id);
    if (!request) return;
    this.update(id, {}, note);
  }

  remove(id: string): void {
    this._requests.update((list) => list.filter((r) => r.id !== id));
    this.persist();
    void this.data.deleteRequest(id).catch((error) => this.setDatabaseError(error));
  }

  /** Remove all request data from memory, localStorage, and Supabase. */
  clearData(): void {
    this.nextTicketNumber = 1051;
    this._requests.set([]);
    this.persist();
    void this.data.clearRequests().catch((error) => this.setDatabaseError(error));
  }

  statusCounts(): Record<ServiceRequestStatus, number> {
    const base: Record<ServiceRequestStatus, number> = {
      pending: 0,
      scheduled: 0,
      in_progress: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const r of this._requests()) base[r.status] += 1;
    return base;
  }

  // ---------------------------------------------------------------- helpers

  private computeStats(list: ServiceRequest[]): DashboardStats {
    const counts = {
      pending: 0,
      scheduled: 0,
      in_progress: 0,
      completed: 0,
      cancelled: 0,
    } as Record<ServiceRequestStatus, number>;

    let urgent = 0;
    let unassigned = 0;
    let billedRevenue = 0;
    let pipelineValue = 0;
    let resolutionSum = 0;
    let resolutionCount = 0;

    const todayKey = new Date().toDateString();
    let todayCount = 0;

    for (const r of list) {
      counts[r.status] += 1;
      if (r.priority === 'urgent' && r.status !== 'completed' && r.status !== 'cancelled') {
        urgent += 1;
      }
      if (!r.technicianId && ACTIVE_STATUSES.includes(r.status)) unassigned += 1;
      if (r.status === 'completed') {
        billedRevenue += r.finalAmount ?? r.quotedAmount;
        if (r.completedAt) {
          resolutionSum +=
            (new Date(r.completedAt).getTime() - new Date(r.createdAt).getTime()) / 86_400_000;
          resolutionCount += 1;
        }
      } else if (ACTIVE_STATUSES.includes(r.status)) {
        pipelineValue += r.quotedAmount;
      }
      if (new Date(r.createdAt).toDateString() === todayKey) todayCount += 1;
    }

    const total = list.length;
    const active = counts.pending + counts.scheduled + counts.in_progress;

    const statusBreakdown = STATUS_ORDER.map((status) => ({
      status,
      label: STATUS_LABELS[status],
      count: counts[status],
      pct: total ? Math.round((counts[status] / total) * 100) : 0,
    }));

    // Issue mix — top 5 categories.
    const issueMap = new Map<string, number>();
    for (const r of list) {
      issueMap.set(r.issueCategory, (issueMap.get(r.issueCategory) ?? 0) + 1);
    }
    const issueBreakdown = [...issueMap.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // 7-day trend of bookings created vs jobs completed.
    const trend: DashboardStats['trend'] = [];
    for (let i = 6; i >= 0; i--) {
      const day = new Date();
      day.setHours(0, 0, 0, 0);
      day.setDate(day.getDate() - i);
      const key = day.toDateString();
      trend.push({
        label: day.toLocaleDateString('en-GB', { weekday: 'short' }),
        date: day.toISOString().slice(0, 10),
        created: list.filter((r) => new Date(r.createdAt).toDateString() === key).length,
        completed: list.filter(
          (r) => r.completedAt && new Date(r.completedAt).toDateString() === key,
        ).length,
      });
    }

    return {
      total,
      pending: counts.pending,
      scheduled: counts.scheduled,
      inProgress: counts.in_progress,
      completed: counts.completed,
      cancelled: counts.cancelled,
      active,
      urgent,
      unassigned,
      todayCount,
      completionRate: total ? Math.round((counts.completed / total) * 100) : 0,
      avgResolutionDays: resolutionCount
        ? Math.round((resolutionSum / resolutionCount) * 10) / 10
        : 0,
      billedRevenue,
      pipelineValue,
      statusBreakdown,
      issueBreakdown,
      trend,
    };
  }

  private computeNextTicketNumber(): number {
    const numbers = this._requests()
      .map((r) => Number.parseInt(r.reference.replace(/\D/g, ''), 10))
      .filter((n) => Number.isFinite(n));
    return (numbers.length ? Math.max(...numbers) : 1050) + 1;
  }

  private persist(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._requests()));
    } catch {
      // Storage may be unavailable (private mode) — the app still works with
      // in-memory data only.
    }
  }

  private async loadFromDatabase(): Promise<void> {
    const generation = ++this.loadGeneration;
    try {
      const requests = await this.data.loadRequests();
      if (generation !== this.loadGeneration) return;
      this._requests.set(requests);
      this.persist();
      this.databaseError.set('');
    } catch (error) {
      if (generation !== this.loadGeneration) return;
      this.setDatabaseError(error);
    }
  }

  private async saveToDatabase(request: ServiceRequest): Promise<void> {
    try {
      await this.data.saveRequest(request);
      this.databaseError.set('');
    } catch (error) {
      this.setDatabaseError(error);
    }
  }

  private async syncRequestsToDatabase(requests: ServiceRequest[]): Promise<void> {
    try {
      await Promise.all(requests.map((request) => this.data.saveRequest(request)));
      this.databaseError.set('');
    } catch (error) {
      this.setDatabaseError(error);
    }
  }

  private setDatabaseError(error: unknown): void {
    this.databaseError.set(
      error instanceof Error ? error.message : 'Could not synchronize with Supabase.',
    );
  }
}
