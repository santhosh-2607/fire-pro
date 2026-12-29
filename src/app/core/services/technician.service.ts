import { computed, inject, Injectable, signal } from '@angular/core';
import { ACTIVE_STATUSES } from '../models/service-request.model';
import {
  Technician,
  TechnicianStatus,
  TechnicianWithWorkload,
  TECHNICIAN_STATUS_ORDER,
} from '../models/technician.model';
import { ServiceRequestService } from './service-request.service';
import { SupabaseDataService } from './supabase-data.service';

const STORAGE_KEY = 'flamefixpro.technicians.v1';

function loadFromStorage(): Technician[] | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Technician[];
    return Array.isArray(parsed) && parsed.length ? parsed : null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class TechnicianService {
  private readonly requestsService = inject(ServiceRequestService);
  private readonly data = inject(SupabaseDataService);

  private readonly _technicians = signal<Technician[]>(
    loadFromStorage() ?? [],
  );

  readonly technicians = this._technicians.asReadonly();
  readonly databaseError = signal('');

  constructor() {
    this._technicians.set([]);
    this.persist();
    void this.loadFromDatabase();
  }

  /** Technicians enriched with live workload taken from the request board. */
  readonly withWorkload = computed<TechnicianWithWorkload[]>(() => {
    const requests = this.requestsService.requests();
    const list = this._technicians().map((tech) => {
      const active = requests.filter(
        (r) => r.technicianId === tech.id && ACTIVE_STATUSES.includes(r.status),
      );
      return {
        ...tech,
        openJobs: active.length,
        activeRequestIds: active.map((r) => r.id),
        utilization: 0,
      };
    });
    const peak = Math.max(1, ...list.map((t) => t.openJobs));
    return list.map((t) => ({ ...t, utilization: Math.round((t.openJobs / peak) * 100) }));
  });

  readonly availableNow = computed(() =>
    this.withWorkload().filter((t) => t.status === 'available'),
  );

  readonly teamSummary = computed(() => {
    const list = this.withWorkload();
    const byStatus = TECHNICIAN_STATUS_ORDER.reduce(
      (acc, status) => {
        acc[status] = list.filter((t) => t.status === status).length;
        return acc;
      },
      { available: 0, on_job: 0, off_duty: 0 } as Record<TechnicianStatus, number>,
    );
    const totalOpen = list.reduce((sum, t) => sum + t.openJobs, 0);
    const avgRating = list.length
      ? Math.round((list.reduce((s, t) => s + t.rating, 0) / list.length) * 10) / 10
      : 0;
    return {
      count: list.length,
      byStatus,
      totalOpen,
      avgRating,
      jobsCompleted: list.reduce((s, t) => s + t.jobsCompleted, 0),
    };
  });

  getById(id: string | null): TechnicianWithWorkload | undefined {
    if (!id) return undefined;
    return this.withWorkload().find((t) => t.id === id);
  }

  name(id: string | null): string {
    return this.getById(id)?.name ?? 'Unassigned';
  }

  setStatus(id: string, status: TechnicianStatus): void {
    this._technicians.update((list) =>
      list.map((t) => (t.id === id ? { ...t, status } : t)),
    );
    this.persist();
    const technician = this._technicians().find((item) => item.id === id);
    if (technician) void this.saveToDatabase(technician);
  }

  toggleStatus(id: string): void {
    const tech = this._technicians().find((t) => t.id === id);
    if (!tech) return;
    const order: TechnicianStatus[] = ['available', 'on_job', 'off_duty'];
    const next = order[(order.indexOf(tech.status) + 1) % order.length];
    this.setStatus(id, next);
  }

  clearData(): void {
    this._technicians.set([]);
    this.persist();
    void this.data.clearTechnicians().catch((error) =>
      this.databaseError.set(
        error instanceof Error ? error.message : 'Could not clear technicians from Supabase.',
      ),
    );
  }

  private persist(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._technicians()));
    } catch {
      /* storage unavailable — in-memory only */
    }
  }

  private async loadFromDatabase(): Promise<void> {
    try {
      const technicians = await this.data.loadTechnicians();
      if (technicians.length) {
        this._technicians.set(technicians);
        this.persist();
      } else {
        await this.syncTechniciansToDatabase(this._technicians());
      }
      this.databaseError.set('');
    } catch (error) {
      this.databaseError.set(
        error instanceof Error ? error.message : 'Could not synchronize technicians with Supabase.',
      );
    }
  }

  private async saveToDatabase(technician: Technician): Promise<void> {
    try {
      await this.data.saveTechnician(technician);
      this.databaseError.set('');
    } catch (error) {
      this.databaseError.set(
        error instanceof Error ? error.message : 'Could not synchronize technicians with Supabase.',
      );
    }
  }

  private async syncTechniciansToDatabase(technicians: Technician[]): Promise<void> {
    try {
      await Promise.all(technicians.map((technician) => this.data.saveTechnician(technician)));
      this.databaseError.set('');
    } catch (error) {
      this.databaseError.set(
        error instanceof Error ? error.message : 'Could not synchronize technicians with Supabase.',
      );
    }
  }
}
