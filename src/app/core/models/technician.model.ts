export type TechnicianStatus = 'available' | 'on_job' | 'off_duty';

export interface Technician {
  id: string;
  name: string;
  phone: string;
  email: string;
  /** Service specialities, e.g. 'Gas Leak Detection'. */
  skills: string[];
  /** Areas of the city this technician covers. */
  zones: string[];
  status: TechnicianStatus;
  rating: number;
  jobsCompleted: number;
  yearsExperience: number;
  initials: string;
  /** Brand tint used for the avatar chip. */
  tint: string;
  joinedAt: string;
}

/** A technician plus live numbers derived from the request board. */
export interface TechnicianWithWorkload extends Technician {
  openJobs: number;
  /** Requests that are not yet completed/cancelled. */
  activeRequestIds: string[];
  /** openJobs as a share of the team lead, 0-100. */
  utilization: number;
}

export const TECHNICIAN_STATUS_LABELS: Record<TechnicianStatus, string> = {
  available: 'Available',
  on_job: 'On Job',
  off_duty: 'Off Duty',
};

export const TECHNICIAN_STATUS_ORDER: TechnicianStatus[] = [
  'available',
  'on_job',
  'off_duty',
];
