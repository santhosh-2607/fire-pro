import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import {
  ISSUE_LABELS,
  SERVICE_STATUS_FILTERS,
  STATUS_LABELS,
} from '../../core/models/service-request.model';
import {
  Technician,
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
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './technicians.page.html',
  styleUrl: './technicians.page.scss',
})
export class TechniciansPage {
  private readonly formBuilder = inject(FormBuilder);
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
  protected readonly addingTechnician = signal(false);
  protected readonly technicianForm = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    phone: ['', [Validators.required, Validators.pattern(/^[0-9+() -]{7,18}$/)]],
    email: ['', [Validators.required, Validators.email]],
    skills: ['', Validators.required],
    zones: ['', Validators.required],
    yearsExperience: [0, [Validators.required, Validators.min(0), Validators.max(60)]],
  });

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

  protected async addTechnician(): Promise<void> {
    if (this.technicianForm.invalid || this.addingTechnician()) {
      this.technicianForm.markAllAsTouched();
      return;
    }

    const values = this.technicianForm.getRawValue();
    const skills = this.splitList(values.skills);
    const zones = this.splitList(values.zones);
    if (!skills.length || !zones.length) {
      this.toasts.warning('Add technician skills and zones', 'Enter at least one value in each field.');
      return;
    }

    const name = values.name.trim();
    const technician: Technician = {
      id: `tech-${crypto.randomUUID()}`,
      name,
      phone: values.phone.trim(),
      email: values.email.trim().toLowerCase(),
      skills,
      zones,
      status: 'available',
      rating: 0,
      jobsCompleted: 0,
      yearsExperience: values.yearsExperience,
      initials: name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join('')
        .toUpperCase(),
      tint: ['#ff6a00', '#0ea5a4', '#7c3aed', '#2563eb', '#f59e0b'][
        this.team.technicians().length % 5
      ],
      joinedAt: new Date().toISOString().slice(0, 10),
    };

    this.addingTechnician.set(true);
    try {
      await this.team.add(technician);
      this.technicianForm.reset({
        name: '',
        phone: '',
        email: '',
        skills: '',
        zones: '',
        yearsExperience: 0,
      });
      this.toasts.success(
        `${technician.name} added to the roster`,
        'Create a Supabase Auth account with this email to enable technician sign-in.',
      );
    } catch (error) {
      this.toasts.error(
        'Could not add technician',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      this.addingTechnician.set(false);
    }
  }

  private splitList(value: string): string[] {
    return [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))];
  }

  protected readonly allRequestFilters = SERVICE_STATUS_FILTERS;

  constructor() {
    void Promise.all([
      this.requests.refreshFromDatabase(),
      this.team.refreshFromDatabase(),
    ]);
  }
}
