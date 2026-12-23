import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApproveAllResponse,
  CancelFlightResponse,
  CreatePolicyDocumentRequest,
  FlightDto,
  PassengerBookingDto,
  PolicyClauseDto,
  PolicyDocumentDetailDto,
  ExplainProposalResponse,
  PolicyDocumentSummaryDto,
  ProposalStatus,
  RecoveryProposalDto,
} from '../models/skyrecover.models';

@Injectable({ providedIn: 'root' })
export class SkyRecoverApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api';

  getFlights(): Observable<FlightDto[]> {
    return this.http.get<FlightDto[]>(`${this.baseUrl}/flights`);
  }

  getFlightPassengers(flightId: number): Observable<PassengerBookingDto[]> {
    return this.http.get<PassengerBookingDto[]>(`${this.baseUrl}/flights/${flightId}/passengers`);
  }

  cancelFlight(flightId: number, reason?: string): Observable<CancelFlightResponse> {
    return this.http.post<CancelFlightResponse>(`${this.baseUrl}/flights/${flightId}/cancel`, {
      reason: reason || null,
    });
  }

  getProposals(flightId?: number, status?: ProposalStatus): Observable<RecoveryProposalDto[]> {
    let params = new HttpParams();
    if (flightId !== undefined) params = params.set('flightId', flightId);
    if (status !== undefined) params = params.set('status', status);
    return this.http.get<RecoveryProposalDto[]>(`${this.baseUrl}/proposals`, { params });
  }

  approveProposal(id: number): Observable<RecoveryProposalDto> {
    return this.http.post<RecoveryProposalDto>(`${this.baseUrl}/proposals/${id}/approve`, {});
  }

  rejectProposal(id: number): Observable<RecoveryProposalDto> {
    return this.http.post<RecoveryProposalDto>(`${this.baseUrl}/proposals/${id}/reject`, {});
  }

  approveAll(flightId?: number): Observable<ApproveAllResponse> {
    return this.http.post<ApproveAllResponse>(`${this.baseUrl}/proposals/approve-all`, {
      flightId: flightId ?? null,
    });
  }

  getPolicies(): Observable<PolicyDocumentSummaryDto[]> {
    return this.http.get<PolicyDocumentSummaryDto[]>(`${this.baseUrl}/policies`);
  }

  getPolicy(id: number): Observable<PolicyDocumentDetailDto> {
    return this.http.get<PolicyDocumentDetailDto>(`${this.baseUrl}/policies/${id}`);
  }

  createPolicy(request: CreatePolicyDocumentRequest): Observable<PolicyDocumentDetailDto> {
    return this.http.post<PolicyDocumentDetailDto>(`${this.baseUrl}/policies`, request);
  }

  searchPolicies(query: string, maxResults = 8): Observable<PolicyClauseDto[]> {
    const params = new HttpParams().set('q', query).set('maxResults', maxResults);
    return this.http.get<PolicyClauseDto[]>(`${this.baseUrl}/policies/search`, { params });
  }

  resetDemoData(): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/demo/reset`, {});
  }

  explain(id: number): Observable<ExplainProposalResponse> {
    return this.http.post<ExplainProposalResponse>(
      `${this.baseUrl}/proposals/${id}/explain`,
      {}
    );
  }
}
