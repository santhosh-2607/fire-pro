/**
 * Domain models for the gas stove service business.
 * Every field is deliberately plain so the data could come from an
 * in-memory store today and a REST API tomorrow without touching the UI.
 */

export type ServiceRequestStatus =
  | 'pending'
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type StoveType =
  | 'lpg-2-burner'
  | 'lpg-3-burner'
  | 'lpg-4-burner'
  | 'built-in-hob'
  | 'commercial-range'
  | 'induction-hybrid'
  | 'other';

export type IssueCategory =
  | 'no-ignition'
  | 'gas-leak'
  | 'low-or-yellow-flame'
  | 'burner-blocked'
  | 'knob-or-valve-damage'
  | 'gas-tube-replacement'
  | 'auto-ignition-fault'
  | 'deep-cleaning'
  | 'installation'
  | 'other';

export type Priority = 'low' | 'normal' | 'high' | 'urgent';

export type TimeSlot = 'morning' | 'afternoon' | 'evening';

export interface ServiceLocation {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
}

/** One entry of the immutable audit trail kept on every request. */
export interface StatusEvent {
  status: ServiceRequestStatus;
  at: string;
  by: string;
  note?: string;
}

export interface ServiceRequest {
  id: string;
  /** Supabase auth user that owns this booking; null for legacy/demo requests. */
  customerId?: string | null;
  /** Human friendly ticket number shown to the customer, e.g. GS-1042. */
  reference: string;
  customerName: string;
  phone: string;
  email: string;
  address: string;
  locationCoordinates?: ServiceLocation | null;
  area: string;
  pincode: string;
  stoveType: StoveType;
  stoveBrand: string;
  issueCategory: IssueCategory;
  issueDescription: string;
  /** ISO date (yyyy-mm-dd) the customer asked for. */
  preferredDate: string;
  preferredSlot: TimeSlot;
  priority: Priority;
  status: ServiceRequestStatus;
  technicianId: string | null;
  createdAt: string;
  updatedAt: string;
  scheduledFor: string | null;
  completedAt: string | null;
  quotedAmount: number;
  finalAmount: number | null;
  notes: string;
  history: StatusEvent[];
}

/** Shape of the booking form payload (everything the customer supplies). */
export type NewServiceRequest = Pick<
  ServiceRequest,
  | 'customerName'
  | 'phone'
  | 'email'
  | 'address'
  | 'locationCoordinates'
  | 'area'
  | 'pincode'
  | 'stoveType'
  | 'stoveBrand'
  | 'issueCategory'
  | 'issueDescription'
  | 'preferredDate'
  | 'preferredSlot'
  | 'priority'
>;

export const STATUS_ORDER: ServiceRequestStatus[] = [
  'pending',
  'scheduled',
  'in_progress',
  'completed',
  'cancelled',
];

export const ACTIVE_STATUSES: ServiceRequestStatus[] = [
  'pending',
  'scheduled',
  'in_progress',
];

export const STATUS_LABELS: Record<ServiceRequestStatus, string> = {
  pending: 'Pending',
  scheduled: 'Scheduled',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const STATUS_DESCRIPTIONS: Record<ServiceRequestStatus, string> = {
  pending: 'Received, waiting for a technician to be assigned.',
  scheduled: 'Technician assigned and visit slot confirmed.',
  in_progress: 'Technician is on site working on the appliance.',
  completed: 'Job closed and customer sign-off recorded.',
  cancelled: 'Booking withdrawn before the visit.',
};

export const STOVE_TYPE_LABELS: Record<StoveType, string> = {
  'lpg-2-burner': 'LPG 2-Burner Stove',
  'lpg-3-burner': 'LPG 3-Burner Stove',
  'lpg-4-burner': 'LPG 4-Burner Stove',
  'built-in-hob': 'Built-in Hob',
  'commercial-range': 'Commercial Range',
  'induction-hybrid': 'Induction + Gas Hybrid',
  other: 'Other',
};

export const ISSUE_LABELS: Record<IssueCategory, string> = {
  'no-ignition': 'Not Lighting / No Ignition',
  'gas-leak': 'Gas Leak / Smell of Gas',
  'low-or-yellow-flame': 'Low or Yellow Flame',
  'burner-blocked': 'Burner Blocked / Uneven Flame',
  'knob-or-valve-damage': 'Knob or Valve Damage',
  'gas-tube-replacement': 'Gas Tube / Regulator Replacement',
  'auto-ignition-fault': 'Auto-Ignition Fault',
  'deep-cleaning': 'Deep Cleaning Service',
  installation: 'New Installation / Fitting',
  other: 'Other (describe below)',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
  urgent: 'Urgent',
};

export const TIME_SLOT_LABELS: Record<TimeSlot, string> = {
  morning: 'Morning (8 AM – 12 PM)',
  afternoon: 'Afternoon (12 PM – 4 PM)',
  evening: 'Evening (4 PM – 8 PM)',
};

export const TIME_SLOT_SHORT: Record<TimeSlot, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
};

/** The happy path a ticket travels through. */
const HAPPY_PATH: ServiceRequestStatus[] = [
  'pending',
  'scheduled',
  'in_progress',
  'completed',
];

/** Legal next states from a given status (used by the detail page actions). */
export function allowedTransitions(
  status: ServiceRequestStatus,
): ServiceRequestStatus[] {
  if (status === 'completed' || status === 'cancelled') {
    return [];
  }
  const index = HAPPY_PATH.indexOf(status);
  const next = HAPPY_PATH[index + 1];
  const moves: ServiceRequestStatus[] = next ? [next] : [];
  moves.push('cancelled');
  return moves;
}

/** Filter chips shown on the requests list, with their display order. */
export const SERVICE_STATUS_FILTERS: {
  key: 'all' | ServiceRequestStatus;
  label: string;
}[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];
