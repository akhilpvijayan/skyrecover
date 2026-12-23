export type FlightStatus = 'Scheduled' | 'Cancelled' | 'Departed';
export type LoyaltyTier = 'Standard' | 'Silver' | 'Gold' | 'Platinum';
export type DisruptionStatus = 'Open' | 'InProgress' | 'Resolved';
export type ProposalStatus = 'Pending' | 'Approved' | 'Rejected' | 'ManualHandling';

export interface FlightDto {
  id: number;
  flightNumber: string;
  origin: string;
  destination: string;
  scheduledDeparture: string;
  scheduledArrival: string;
  seatCapacity: number;
  bookedSeats: number;
  availableSeats: number;
  status: FlightStatus;
  passengerCount: number;
}

export interface PassengerBookingDto {
  bookingId: number;
  bookingReference: string;
  seatNumber: string;
  onwardConnectionMinutes: number | null;
  onwardFlightNumber: string | null;
  passengerId: number;
  fullName: string;
  email: string;
  phone: string;
  language: string;
  loyaltyTier: LoyaltyTier;
  needsAssistance: boolean;
  unaccompaniedMinor: boolean;
}

export interface RecoveryProposalDto {
  id: number;
  disruptionId: number;
  originalFlightId: number;
  originalFlightNumber: string;
  bookingId: number;
  bookingReference: string;
  passengerName: string;
  language: string;
  loyaltyTier: LoyaltyTier;
  needsAssistance: boolean;
  unaccompaniedMinor: boolean;
  onwardConnectionMinutes: number | null;
  newFlightId: number | null;
  newFlightNumber: string | null;
  newDeparture: string | null;
  hotelProvided: boolean;
  mealProvided: boolean;
  priorityScore: number;
  priorityLabel: string;
  reasons: string[];
  explanation: string;
  passengerMessage: string;
  status: ProposalStatus;
  createdAt: string;
  reviewedAt: string | null;
}

export interface CancelFlightResponse {
  disruptionId: number;
  flightId: number;
  flightNumber: string;
  reason: string;
  status: DisruptionStatus;
  disruptedAt: string;
  alreadyCancelled: boolean;
  proposals: RecoveryProposalDto[];
}

export interface ApproveAllResponse {
  approvedCount: number;
  proposals: RecoveryProposalDto[];
}

export interface ExplainProposalResponse {
  explanation: string;
  passengerMessage: string;
  clauseCodes: string[] | null;
}

export interface PolicyDocumentSummaryDto {
  id: number;
  code: string;
  title: string;
  version: string;
  effectiveDate: string;
  isCurrent: boolean;
  clauseCount: number;
}

export interface PolicyClauseDto {
  id: number;
  policyDocumentId: number;
  documentCode: string;
  documentTitle: string;
  documentVersion: string;
  code: string;
  title: string;
  text: string;
}

export interface PolicyDocumentDetailDto {
  id: number;
  code: string;
  title: string;
  version: string;
  effectiveDate: string;
  isCurrent: boolean;
  text: string;
  clauses: PolicyClauseDto[];
}

export interface CreatePolicyClauseRequest {
  code: string;
  title: string;
  text: string;
}

export interface CreatePolicyDocumentRequest {
  code: string;
  title: string;
  version: string;
  effectiveDate: string;
  isCurrent: boolean;
  text: string;
  clauses: CreatePolicyClauseRequest[];
}
