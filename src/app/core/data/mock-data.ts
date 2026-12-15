import {
  IssueCategory,
  Priority,
  ServiceRequest,
  ServiceRequestStatus,
  StatusEvent,
  StoveType,
  TimeSlot,
} from '../models/service-request.model';
import { Technician } from '../models/technician.model';

const DAY = 86_400_000;

function dayOffset(days: number, hour = 10, minute = 0): Date {
  const d = new Date(Date.now() + days * DAY);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function stamp(days: number, hour = 10, minute = 0): string {
  return dayOffset(days, hour, minute).toISOString();
}

/** yyyy-mm-dd in local time, which is what <input type="date"> expects. */
export function toDateInput(days: number): string {
  const d = dayOffset(days);
  const month = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

const HAPPY_PATH: ServiceRequestStatus[] = ['pending', 'scheduled', 'in_progress', 'completed'];

function historyFor(
  status: ServiceRequestStatus,
  createdDaysAgo: number,
  handles: string[],
): StatusEvent[] {
  const sequence =
    status === 'cancelled'
      ? ['pending', 'cancelled']
      : HAPPY_PATH.slice(0, HAPPY_PATH.indexOf(status) + 1);
  return sequence.map((s, i) => ({
    status: s as ServiceRequestStatus,
    at: stamp(-createdDaysAgo + i * 0.35, 9 + i, 12),
    by: handles[i] ?? 'Admin',
  }));
}

export const TECHNICIANS: Technician[] = [
  {
    id: 'tech-01',
    name: 'Ravi Kumar',
    phone: '+91 98450 11223',
    email: 'ravi.kumar@flamefixpro.in',
    skills: ['Gas Leak Detection', 'Burner Servicing', 'Regulator Fitting'],
    zones: ['Indiranagar', 'Domlur', 'CV Raman Nagar'],
    status: 'on_job',
    rating: 4.9,
    jobsCompleted: 486,
    yearsExperience: 11,
    initials: 'RK',
    tint: '#ff6a00',
    joinedAt: '2015-04-12',
  },
  {
    id: 'tech-02',
    name: 'Suresh Babu',
    phone: '+91 98801 44556',
    email: 'suresh.babu@flamefixpro.in',
    skills: ['Built-in Hobs', 'Auto-Ignition Repair', 'Deep Cleaning'],
    zones: ['Koramangala', 'HSR Layout', 'BTM Layout'],
    status: 'available',
    rating: 4.8,
    jobsCompleted: 372,
    yearsExperience: 8,
    initials: 'SB',
    tint: '#0ea5a4',
    joinedAt: '2017-08-01',
  },
  {
    id: 'tech-03',
    name: 'Imran Sheikh',
    phone: '+91 97400 77889',
    email: 'imran.sheikh@flamefixpro.in',
    skills: ['Commercial Ranges', 'Pipe & Valve Work', 'Installation'],
    zones: ['Whitefield', 'Marathahalli', 'Brookefield'],
    status: 'on_job',
    rating: 4.7,
    jobsCompleted: 298,
    yearsExperience: 9,
    initials: 'IS',
    tint: '#7c3aed',
    joinedAt: '2016-01-20',
  },
  {
    id: 'tech-04',
    name: 'Anand Rao',
    phone: '+91 99640 22334',
    email: 'anand.rao@flamefixpro.in',
    skills: ['Home Installations', 'Gas Tube Replacement', 'Safety Audit'],
    zones: ['Jayanagar', 'JP Nagar', 'Bannerghatta Road'],
    status: 'available',
    rating: 4.6,
    jobsCompleted: 214,
    yearsExperience: 6,
    initials: 'AR',
    tint: '#2563eb',
    joinedAt: '2019-06-15',
  },
  {
    id: 'tech-05',
    name: 'Prakash Mehta',
    phone: '+91 90350 66778',
    email: 'prakash.mehta@flamefixpro.in',
    skills: ['Induction Hybrids', 'Electrical Safety', 'Warranty Repairs'],
    zones: ['Yelahanka', 'Hebbal', 'RT Nagar'],
    status: 'off_duty',
    rating: 4.5,
    jobsCompleted: 168,
    yearsExperience: 5,
    initials: 'PM',
    tint: '#f59e0b',
    joinedAt: '2020-11-03',
  },
];

interface Seed {
  reference: string;
  customerName: string;
  phone: string;
  email: string;
  address: string;
  area: string;
  pincode: string;
  stoveType: StoveType;
  stoveBrand: string;
  issueCategory: IssueCategory;
  issueDescription: string;
  preferredDaysAhead: number;
  preferredSlot: TimeSlot;
  priority: Priority;
  status: ServiceRequestStatus;
  technicianId: string | null;
  createdDaysAgo: number;
  quotedAmount: number;
  finalAmount: number | null;
  notes?: string;
}

const SEEDS: Seed[] = [
  {
    reference: 'GS-1041',
    customerName: 'Lakshmi Narayanan',
    phone: '+91 98450 77112',
    email: 'lakshmi.n@example.com',
    address: 'Flat 402, Sunrise Residency, 12th Main, Indiranagar',
    area: 'Indiranagar',
    pincode: '560038',
    stoveType: 'lpg-3-burner',
    stoveBrand: 'Prestige',
    issueCategory: 'gas-leak',
    issueDescription:
      'Strong gas smell near the regulator after the cylinder was changed yesterday. The left burner also flickers.',
    preferredDaysAhead: 0,
    preferredSlot: 'morning',
    priority: 'urgent',
    status: 'in_progress',
    technicianId: 'tech-01',
    createdDaysAgo: 1,
    quotedAmount: 750,
    finalAmount: null,
    notes: 'Customer advised to keep windows open and the cylinder valve shut until we arrive.',
  },
  {
    reference: 'GS-1042',
    customerName: 'Rahul Deshpande',
    phone: '+91 99001 23456',
    email: 'rahul.d@example.com',
    address: '204, Lake View Apartments, 5th Block, Koramangala',
    area: 'Koramangala',
    pincode: '560095',
    stoveType: 'built-in-hob',
    stoveBrand: 'Bosch',
    issueCategory: 'auto-ignition-fault',
    issueDescription:
      'Auto ignition sparks continuously even when the knob is released. Had to switch off the power point.',
    preferredDaysAhead: 1,
    preferredSlot: 'afternoon',
    priority: 'high',
    status: 'scheduled',
    technicianId: 'tech-02',
    createdDaysAgo: 2,
    quotedAmount: 950,
    finalAmount: null,
    notes: 'Replacement igniter module quoted, stock confirmed with the parts desk.',
  },
  {
    reference: 'GS-1043',
    customerName: 'Fathima Begum',
    phone: '+91 97400 88991',
    email: 'fathima.b@example.com',
    address: '18, Rose Garden Layout, Whitefield Main Road',
    area: 'Whitefield',
    pincode: '560066',
    stoveType: 'lpg-4-burner',
    stoveBrand: 'Sunflame',
    issueCategory: 'burner-blocked',
    issueDescription:
      'Two burners give an uneven yellow flame and take a long time to cook. Requesting a full deep clean.',
    preferredDaysAhead: 2,
    preferredSlot: 'morning',
    priority: 'normal',
    status: 'scheduled',
    technicianId: 'tech-03',
    createdDaysAgo: 3,
    quotedAmount: 1200,
    finalAmount: null,
  },
  {
    reference: 'GS-1044',
    customerName: 'Vikram Shetty',
    phone: '+91 96320 45677',
    email: 'vikram.shetty@example.com',
    address: 'Villa 9, Palm Meadows, Ramagondanahalli',
    area: 'Whitefield',
    pincode: '560066',
    stoveType: 'commercial-range',
    stoveBrand: 'Faber',
    issueCategory: 'installation',
    issueDescription:
      'New 4-ft commercial range delivered, needs fitting with the existing pipeline and a safety check.',
    preferredDaysAhead: 3,
    preferredSlot: 'morning',
    priority: 'high',
    status: 'pending',
    technicianId: null,
    createdDaysAgo: 1,
    quotedAmount: 2500,
    finalAmount: null,
    notes: 'Waiting on the customer to confirm the gas pipeline route for the fitting.',
  },
  {
    reference: 'GS-1045',
    customerName: 'Sneha Iyer',
    phone: '+91 98861 33445',
    email: 'sneha.iyer@example.com',
    address: 'B-703, Prestige Shantiniketan, Hoodi Circle',
    area: 'Brookefield',
    pincode: '560048',
    stoveType: 'lpg-2-burner',
    stoveBrand: 'Prestige',
    issueCategory: 'no-ignition',
    issueDescription: 'Left burner does not light at all, the right one works fine.',
    preferredDaysAhead: 1,
    preferredSlot: 'evening',
    priority: 'normal',
    status: 'pending',
    technicianId: null,
    createdDaysAgo: 0,
    quotedAmount: 600,
    finalAmount: null,
  },
  {
    reference: 'GS-1046',
    customerName: 'Mohan Gowda',
    phone: '+91 90080 12345',
    email: 'mohan.gowda@example.com',
    address: '22, 4th Cross, Jayanagar 4th Block',
    area: 'Jayanagar',
    pincode: '560011',
    stoveType: 'lpg-3-burner',
    stoveBrand: 'Butterfly',
    issueCategory: 'gas-tube-replacement',
    issueDescription:
      'Rubber tube has hardened and shows cracks. Needs replacement along with a new regulator clamp.',
    preferredDaysAhead: 4,
    preferredSlot: 'afternoon',
    priority: 'high',
    status: 'pending',
    technicianId: null,
    createdDaysAgo: 0,
    quotedAmount: 450,
    finalAmount: null,
  },
  {
    reference: 'GS-1047',
    customerName: 'Deepa Krishnan',
    phone: '+91 98455 66778',
    email: 'deepa.k@example.com',
    address: '305, Brigade Sanctuary, Bannerghatta Road',
    area: 'Bannerghatta Road',
    pincode: '560076',
    stoveType: 'induction-hybrid',
    stoveBrand: 'Elica',
    issueCategory: 'knob-or-valve-damage',
    issueDescription: 'Middle knob is loose and gas keeps flowing even at the lowest setting.',
    preferredDaysAhead: 2,
    preferredSlot: 'evening',
    priority: 'urgent',
    status: 'scheduled',
    technicianId: 'tech-04',
    createdDaysAgo: 2,
    quotedAmount: 850,
    finalAmount: null,
    notes: 'Valve assembly ordered, ETA two days.',
  },
  {
    reference: 'GS-1039',
    customerName: 'Arjun Menon',
    phone: '+91 99024 55667',
    email: 'arjun.menon@example.com',
    address: '44, Ranga Nilaya, Domlur Layout',
    area: 'Domlur',
    pincode: '560071',
    stoveType: 'lpg-2-burner',
    stoveBrand: 'Prestige',
    issueCategory: 'deep-cleaning',
    issueDescription: 'Annual maintenance and deep cleaning for a two-burner stove.',
    preferredDaysAhead: -3,
    preferredSlot: 'morning',
    priority: 'low',
    status: 'completed',
    technicianId: 'tech-01',
    createdDaysAgo: 6,
    quotedAmount: 700,
    finalAmount: 700,
    notes: 'Cleaned, flame adjusted, customer signed off on the job card.',
  },
  {
    reference: 'GS-1040',
    customerName: 'Nandini Rao',
    phone: '+91 97418 99001',
    email: 'nandini.rao@example.com',
    address: '12, Sarakki Main Road, JP Nagar 6th Phase',
    area: 'JP Nagar',
    pincode: '560078',
    stoveType: 'lpg-3-burner',
    stoveBrand: 'Sunflame',
    issueCategory: 'low-or-yellow-flame',
    issueDescription: 'Flame is weak and yellow on all three burners after refilling the cylinder.',
    preferredDaysAhead: -2,
    preferredSlot: 'afternoon',
    priority: 'normal',
    status: 'completed',
    technicianId: 'tech-04',
    createdDaysAgo: 5,
    quotedAmount: 650,
    finalAmount: 650,
    notes: 'Burner holes cleared, air shutter re-tuned, flame now blue and steady.',
  },
  {
    reference: 'GS-1038',
    customerName: 'Harsha Vardhan',
    phone: '+91 90360 11224',
    email: 'harsha.v@example.com',
    address: '7, Kaggadasapura Main Road, CV Raman Nagar',
    area: 'CV Raman Nagar',
    pincode: '560093',
    stoveType: 'lpg-4-burner',
    stoveBrand: 'Faber',
    issueCategory: 'no-ignition',
    issueDescription: 'Spark igniter clicking but no flame on any burner.',
    preferredDaysAhead: -5,
    preferredSlot: 'evening',
    priority: 'high',
    status: 'completed',
    technicianId: 'tech-01',
    createdDaysAgo: 8,
    quotedAmount: 900,
    finalAmount: 1100,
    notes: 'Igniter coil replaced; final bill includes the spare part.',
  },
  {
    reference: 'GS-1037',
    customerName: 'Priya Sharma',
    phone: '+91 98860 33221',
    email: 'priya.sharma@example.com',
    address: '201, Mantri Espana, HSR Layout Sector 2',
    area: 'HSR Layout',
    pincode: '560102',
    stoveType: 'built-in-hob',
    stoveBrand: 'Bosch',
    issueCategory: 'installation',
    issueDescription: 'Built-in hob to be fitted into a new granite countertop.',
    preferredDaysAhead: -7,
    preferredSlot: 'morning',
    priority: 'normal',
    status: 'completed',
    technicianId: 'tech-02',
    createdDaysAgo: 10,
    quotedAmount: 1800,
    finalAmount: 1800,
    notes: 'Cut-out made, hob sealed and leak-tested. Warranty card issued.',
  },
  {
    reference: 'GS-1048',
    customerName: 'Ganesh Prabhu',
    phone: '+91 99640 77881',
    email: 'ganesh.p@example.com',
    address: '11, Kadubeesanahalli, Marathahalli Outer Ring Road',
    area: 'Marathahalli',
    pincode: '560103',
    stoveType: 'commercial-range',
    stoveBrand: 'Sunflame',
    issueCategory: 'burner-blocked',
    issueDescription:
      'Restaurant range burners 2 and 3 are clogged, service needed before opening hours.',
    preferredDaysAhead: 1,
    preferredSlot: 'morning',
    priority: 'urgent',
    status: 'pending',
    technicianId: null,
    createdDaysAgo: 0,
    quotedAmount: 3200,
    finalAmount: null,
  },
  {
    reference: 'GS-1036',
    customerName: 'Meera Nair',
    phone: '+91 98450 99112',
    email: 'meera.nair@example.com',
    address: '5, Sahakar Nagar Main Road, Hebbal',
    area: 'Hebbal',
    pincode: '560092',
    stoveType: 'lpg-2-burner',
    stoveBrand: 'Butterfly',
    issueCategory: 'other',
    issueDescription: 'Customer rescheduled twice, then asked to cancel the booking.',
    preferredDaysAhead: -4,
    preferredSlot: 'afternoon',
    priority: 'low',
    status: 'cancelled',
    technicianId: null,
    createdDaysAgo: 9,
    quotedAmount: 550,
    finalAmount: null,
    notes: 'Cancelled by the customer; no charge raised.',
  },
  {
    reference: 'GS-1049',
    customerName: 'Saleem Ahmed',
    phone: '+91 90080 44556',
    email: 'saleem.ahmed@example.com',
    address: '89, RT Nagar Main Road, Near CBI Circle',
    area: 'RT Nagar',
    pincode: '560032',
    stoveType: 'lpg-3-burner',
    stoveBrand: 'Prestige',
    issueCategory: 'gas-leak',
    issueDescription: 'Slight hissing sound from the regulator connection, needs a safety check today.',
    preferredDaysAhead: 0,
    preferredSlot: 'afternoon',
    priority: 'urgent',
    status: 'pending',
    technicianId: null,
    createdDaysAgo: 0,
    quotedAmount: 750,
    finalAmount: null,
  },
  {
    reference: 'GS-1050',
    customerName: 'Anita Joseph',
    phone: '+91 96322 11009',
    email: 'anita.joseph@example.com',
    address: '3, Yelahanka New Town, Sector 2',
    area: 'Yelahanka',
    pincode: '560064',
    stoveType: 'induction-hybrid',
    stoveBrand: 'Elica',
    issueCategory: 'low-or-yellow-flame',
    issueDescription: 'Gas side burns yellow and soots the utensil bottoms; the induction side is fine.',
    preferredDaysAhead: 2,
    preferredSlot: 'evening',
    priority: 'normal',
    status: 'scheduled',
    technicianId: 'tech-05',
    createdDaysAgo: 1,
    quotedAmount: 800,
    finalAmount: null,
  },
];

export function buildSeedRequests(): ServiceRequest[] {
  return SEEDS.map((seed, index) => {
    const createdAt = stamp(-seed.createdDaysAgo, 8 + (index % 8), 15 + (index % 40));
    const scheduledFor =
      seed.status === 'pending' || seed.status === 'cancelled'
        ? null
        : stamp(seed.preferredDaysAhead, 10, 0);
    const completedAt = seed.status === 'completed' ? stamp(seed.preferredDaysAhead, 13, 30) : null;
    const closedAt = completedAt ?? createdAt;

    return {
      id: `req-${seed.reference.toLowerCase()}`,
      reference: seed.reference,
      customerName: seed.customerName,
      phone: seed.phone,
      email: seed.email,
      address: seed.address,
      area: seed.area,
      pincode: seed.pincode,
      stoveType: seed.stoveType,
      stoveBrand: seed.stoveBrand,
      issueCategory: seed.issueCategory,
      issueDescription: seed.issueDescription,
      preferredDate: toDateInput(seed.preferredDaysAhead),
      preferredSlot: seed.preferredSlot,
      priority: seed.priority,
      status: seed.status,
      technicianId: seed.technicianId,
      createdAt,
      updatedAt: closedAt,
      scheduledFor,
      completedAt,
      quotedAmount: seed.quotedAmount,
      finalAmount: seed.finalAmount,
      notes: seed.notes ?? '',
      history: historyFor(seed.status, seed.createdDaysAgo, [
        'Customer',
        'Admin (you)',
        'Admin (you)',
        'Admin (you)',
      ]),
    } satisfies ServiceRequest;
  }).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}
