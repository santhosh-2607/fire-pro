import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';

import {
  ISSUE_LABELS,
  IssueCategory,
  NewServiceRequest,
  PRIORITY_LABELS,
  Priority,
  ServiceLocation,
  STOVE_TYPE_LABELS,
  ServiceRequest,
  StoveType,
  TIME_SLOT_LABELS,
  TIME_SLOT_SHORT,
  TimeSlot,
} from '../../core/models/service-request.model';
import { estimateQuote, formatInr, quoteBreakdown } from '../../core/data/pricing';
import { ServiceRequestService } from '../../core/services/service-request.service';
import { ToastService } from '../../core/services/toast.service';

/** Rejects phone numbers that do not carry 10–15 digits. */
function phoneValidator(control: AbstractControl): ValidationErrors | null {
  const raw = String(control.value ?? '');
  const digits = raw.replace(/\D/g, '');
  if (!digits) return { required: true };
  if (digits.length < 10 || digits.length > 15) return { phone: true };
  return null;
}

/** Rejects a preferred date that is already in the past. */
function futureDateValidator(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '');
  if (!value) return { required: true };
  const chosen = new Date(`${value}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return chosen.getTime() < today.getTime() ? { pastDate: true } : null;
}

@Component({
  selector: 'app-booking',
  imports: [DecimalPipe, ReactiveFormsModule],
  templateUrl: './booking.page.html',
  styleUrl: './booking.page.scss',
})
export class BookingPage {
  private readonly fb = inject(FormBuilder);
  private readonly requests = inject(ServiceRequestService);
  private readonly toasts = inject(ToastService);

  protected readonly stoveTypes = Object.entries(STOVE_TYPE_LABELS) as [StoveType, string][];
  protected readonly issueTypes = Object.entries(ISSUE_LABELS) as [IssueCategory, string][];
  protected readonly priorities = Object.entries(PRIORITY_LABELS) as [Priority, string][];
  protected readonly slots = Object.entries(TIME_SLOT_LABELS) as [TimeSlot, string][];

  protected readonly today = new Date().toISOString().slice(0, 10);
  protected readonly maxDate = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
  protected readonly formatInr = formatInr;

  /** The ticket we just created — drives the success panel. */
  protected readonly submitted = signal<ServiceRequest | null>(null);
  protected readonly submitting = signal(false);
  protected readonly showErrors = signal(false);
  protected readonly locating = signal(false);
  protected readonly locationCoordinates = signal<ServiceLocation | null>(null);
  protected readonly locationError = signal('');

  protected readonly form = this.fb.nonNullable.group({
    customerName: ['', [Validators.required, Validators.minLength(3)]],
    phone: ['', [phoneValidator]],
    email: ['', [Validators.required, Validators.email]],
    address: ['', [Validators.required, Validators.minLength(10)]],
    area: ['', [Validators.required]],
    pincode: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    stoveType: ['lpg-2-burner' as StoveType, [Validators.required]],
    stoveBrand: ['', [Validators.required]],
    issueCategory: ['no-ignition' as IssueCategory, [Validators.required]],
    issueDescription: ['', [Validators.required, Validators.minLength(15)]],
    preferredDate: [this.today, [futureDateValidator]],
    preferredSlot: ['morning' as TimeSlot, [Validators.required]],
    priority: ['normal' as Priority, [Validators.required]],
    consent: [false, [Validators.requiredTrue]],
  });

  /** Watched values that feed the live quote card. */
  private readonly issue = signal<IssueCategory>('no-ignition');
  private readonly stove = signal<StoveType>('lpg-2-burner');
  private readonly priority = signal<Priority>('normal');

  protected readonly quote = computed(() =>
    quoteBreakdown(this.issue(), this.stove(), this.priority() === 'urgent'),
  );

  protected readonly estimate = computed(() =>
    estimateQuote(this.issue(), this.stove(), this.priority() === 'urgent'),
  );

  /** True when the user picked the urgent priority (drives the helper text). */
  protected readonly urgentSelected = computed(() => this.priority() === 'urgent');

  protected readonly slotShort = TIME_SLOT_SHORT;

  constructor() {
    this.form.controls.issueCategory.valueChanges.subscribe((value) =>
      this.issue.set(value as IssueCategory),
    );
    this.form.controls.stoveType.valueChanges.subscribe((value) =>
      this.stove.set(value as StoveType),
    );
    this.form.controls.priority.valueChanges.subscribe((value) =>
      this.priority.set(value as Priority),
    );
  }

  /** True when a control is invalid AND should already be flagged. */
  protected invalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || this.showErrors());
  }

  protected errorFor(name: keyof typeof this.form.controls): string {
    const control = this.form.controls[name];
    if (!control.errors) return '';
    const errors = control.errors;
    if (errors['required'] || errors['requiredTrue']) return 'This field is required.';
    if (errors['email']) return 'Enter a valid email address.';
    if (errors['phone']) return 'Enter a phone number with 10 to 15 digits.';
    if (errors['pastDate']) return 'Pick today or a future date.';
    if (errors['minlength']) {
      return `Please enter at least ${errors['minlength'].requiredLength} characters.`;
    }
    if (errors['pattern']) return 'Enter a valid 6-digit PIN code.';
    return 'Please check this field.';
  }

  protected field(name: keyof typeof this.form.controls): AbstractControl {
    return this.form.controls[name];
  }

  protected useCurrentLocation(): void {
    this.locationError.set('');
    if (!navigator.geolocation) {
      this.locationError.set('Location is not available in this browser. Enter your address manually.');
      return;
    }

    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        this.locationCoordinates.set({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracyMeters: Math.round(coords.accuracy),
        });
        this.locating.set(false);
      },
      (error) => {
        this.locationError.set(
          error.code === error.PERMISSION_DENIED
            ? 'Location permission was denied. Allow access in your browser settings or enter the address manually.'
            : error.code === error.POSITION_UNAVAILABLE
              ? 'Your location could not be determined. Try again or enter the address manually.'
              : 'Location request timed out. Try again or enter the address manually.',
        );
        this.locating.set(false);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    );
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.showErrors.set(true);
      this.form.markAllAsTouched();
      this.toasts.warning('Please complete the highlighted fields', 'A few details are missing.');
      const firstInvalid = document.querySelector<HTMLElement>('.input--invalid, .select--invalid, .textarea--invalid');
      firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      firstInvalid?.focus({ preventScroll: true });
      return;
    }

    this.submitting.set(true);
    const raw = this.form.getRawValue();
    const payload: NewServiceRequest = {
      customerName: raw.customerName.trim(),
      phone: raw.phone.trim(),
      email: raw.email.trim(),
      address: raw.address.trim(),
      locationCoordinates: this.locationCoordinates(),
      area: raw.area.trim(),
      pincode: raw.pincode.trim(),
      stoveType: raw.stoveType,
      stoveBrand: raw.stoveBrand.trim(),
      issueCategory: raw.issueCategory,
      issueDescription: raw.issueDescription.trim(),
      preferredDate: raw.preferredDate,
      preferredSlot: raw.preferredSlot,
      priority: raw.priority,
    };

    try {
      const created = await this.requests.create(payload);
      this.submitted.set(created);
      this.toasts.success(
        `Booking ${created.reference} received`,
        'Our team will confirm the visit slot shortly.',
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Please try again or contact our service team.';
      this.toasts.error(
        'Booking could not be saved',
        /row-level security|permission denied|42501/i.test(message)
          ? `${message} Apply the guest-booking Supabase migration and try again.`
          : message,
      );
    } finally {
      this.submitting.set(false);
    }
  }

  protected bookAnother(): void {
    this.submitted.set(null);
    this.showErrors.set(false);
    this.form.reset({
      customerName: '',
      phone: '',
      email: '',
      address: '',
      area: '',
      pincode: '',
      stoveType: 'lpg-2-burner',
      stoveBrand: '',
      issueCategory: 'no-ignition',
      issueDescription: '',
      preferredDate: this.today,
      preferredSlot: 'morning',
      priority: 'normal',
      consent: false,
    });
    this.locationCoordinates.set(null);
    this.locationError.set('');
    this.issue.set('no-ignition');
    this.stove.set('lpg-2-burner');
    this.priority.set('normal');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected prettyDate(value: string): string {
    if (!value) return '—';
    const date = new Date(`${value}T00:00:00`);
    return date.toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
}
