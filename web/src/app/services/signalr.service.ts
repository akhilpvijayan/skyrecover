import { Injectable, signal } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { Subject } from 'rxjs';
import {
  ApproveAllResponse,
  CancelFlightResponse,
  RecoveryProposalDto,
} from '../models/skyrecover.models';

@Injectable({ providedIn: 'root' })
export class SignalRService {
  private connection: signalR.HubConnection | null = null;

  readonly connected = signal(false);

  readonly flightCancelled$ = new Subject<CancelFlightResponse>();
  readonly proposalUpdated$ = new Subject<RecoveryProposalDto>();
  readonly proposalsApprovedAll$ = new Subject<ApproveAllResponse>();
  readonly demoReset$ = new Subject<void>();

  start(): void {
    if (this.connection) return;

    this.connection = new signalR.HubConnectionBuilder()
      .withUrl('/hubs/recovery')
      .withAutomaticReconnect()
      .build();

    this.connection.on('FlightCancelled', (payload: CancelFlightResponse) => {
      this.flightCancelled$.next(payload);
    });

    this.connection.on('ProposalUpdated', (payload: RecoveryProposalDto) => {
      this.proposalUpdated$.next(payload);
    });

    this.connection.on('ProposalsApprovedAll', (payload: ApproveAllResponse) => {
      this.proposalsApprovedAll$.next(payload);
    });

    this.connection.on('DemoReset', () => {
      this.demoReset$.next();
    });

    this.connection.onreconnecting(() => this.connected.set(false));
    this.connection.onreconnected(() => this.connected.set(true));
    this.connection.onclose(() => this.connected.set(false));

    this.connection
      .start()
      .then(() => this.connected.set(true))
      .catch((err) => {
        console.warn('SignalR connection failed:', err);
        this.connected.set(false);
      });
  }
}
