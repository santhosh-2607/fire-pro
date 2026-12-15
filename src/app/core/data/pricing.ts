import { IssueCategory, StoveType } from '../models/service-request.model';

/**
 * Single source of truth for indicative pricing.
 * Both the booking form's live quote and the service's stored quote call
 * `estimateQuote`, so the number the customer sees never drifts from the
 * number on the job card.
 */

const ISSUE_BASE: Record<IssueCategory, number> = {
  'no-ignition': 600,
  'gas-leak': 500,
  'low-or-yellow-flame': 650,
  'burner-blocked': 700,
  'knob-or-valve-damage': 850,
  'gas-tube-replacement': 450,
  'auto-ignition-fault': 950,
  'deep-cleaning': 900,
  installation: 1000,
  other: 600,
};

const STOVE_SURCHARGE: Record<StoveType, number> = {
  'lpg-2-burner': 0,
  'lpg-3-burner': 100,
  'lpg-4-burner': 200,
  'built-in-hob': 250,
  'commercial-range': 900,
  'induction-hybrid': 200,
  other: 0,
};

const URGENT_SURCHARGE = 300;

export interface QuoteLine {
  label: string;
  amount: number;
}

export interface QuoteBreakdown {
  total: number;
  lines: QuoteLine[];
}

export function baseRate(issue: IssueCategory): number {
  return ISSUE_BASE[issue] ?? 600;
}

export function stoveSurcharge(stove: StoveType): number {
  return STOVE_SURCHARGE[stove] ?? 0;
}

/** Indicative all-in quote shown to the customer at booking time. */
export function estimateQuote(issue: IssueCategory, stove: StoveType, urgent = false): number {
  return baseRate(issue) + stoveSurcharge(stove) + (urgent ? URGENT_SURCHARGE : 0);
}

/** The same number, itemised so the form can show how it was built up. */
export function quoteBreakdown(
  issue: IssueCategory,
  stove: StoveType,
  urgent = false,
): QuoteBreakdown {
  const lines: QuoteLine[] = [
    { label: 'Service call & labour', amount: baseRate(issue) },
    { label: 'Stove type adjustment', amount: stoveSurcharge(stove) },
  ];
  if (urgent) lines.push({ label: 'Urgent dispatch', amount: URGENT_SURCHARGE });
  return {
    lines,
    total: lines.reduce((sum, line) => sum + line.amount, 0),
  };
}

export const INR = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatInr(value: number): string {
  return INR.format(value);
}
