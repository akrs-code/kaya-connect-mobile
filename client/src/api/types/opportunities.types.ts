/**
 * @file opportunities.types.ts
 * @description Campus opportunities, gigs, voluntary aid, and compensation contracts.
 */

export type OpportunityType = "gig" | "freelance" | "part_time" | "volunteer";
export type OpportunityStatus =
  "draft" | "published" | "assigned" | "closed" | "cancelled" | "removed";

export interface Compensation {
  amount: number;
  unit?: "per_task" | "per_hour" | "fixed";
}

export interface OpportunityLocation {
  area: string;
  address?: string;
}

export interface OpportunitySchedule {
  start: string;
  end: string;
  /** A full calendar day is represented by local midnight through the next midnight. */
  allDay?: boolean;
}

export interface OpportunityCategory {
  _id: string;
  name: string;
}

export interface OpportunityAttachment {
  _id?: string;
  url: string;
  fileName: string;
  mimeType: string;
  size: number;
}

export interface Opportunity {
  _id: string;
  id?: string;
  title: string;
  description: string;
  category: string | OpportunityCategory;
  customCategory?: string;
  opportunityType: OpportunityType;
  type?: OpportunityType;
  status: OpportunityStatus;
  location?: string | OpportunityLocation;
  schedule?: string | OpportunitySchedule;
  compensationType?: "paid" | "unpaid";
  compensationAmount?: number;
  compensationUnit?: "per_task" | "per_hour";
  compensation?: Compensation;
  qualifications?: string[];
  attachments?: OpportunityAttachment[];
  skillsRequired?: string[];
  requester:
  | string
  | { _id: string; fullName: string; email?: string;[key: string]: any };
  createdAt: string;
  updatedAt: string;
  selectionBlocked?: boolean;
}
