import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FlightDto, RecoveryProposalDto } from '../../models/skyrecover.models';
import { SignalRService } from '../../services/signalr.service';
import { SkyRecoverApiService } from '../../services/skyrecover-api.service';

@Component({
  selector: 'app-control-room-page',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatSelectModule,
    MatFormFieldModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Disruption Control Room</h1>
          <p class="subtitle">Priority-ordered recovery proposals, policy explanations, and agent approvals.</p>
        </div>
        <div class="header-actions">
          <mat-form-field appearance="outline" class="filter-field">
            <mat-label>Cancelled Flight</mat-label>
            <mat-select [ngModel]="selectedFlightId()" (ngModelChange)="onFlightFilterChange($event)">
              <mat-option [value]="null">All Cancelled Flights</mat-option>
              @for (f of cancelledFlights(); track f.id) {
                <mat-option [value]="f.id">{{ f.flightNumber }} ({{ f.origin }}→{{ f.destination }})</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <button
            mat-flat-button
            color="primary"
            [disabled]="pendingCount() === 0 || approvingAll()"
            (click)="approveAllPending()"
          >
            <mat-icon>done_all</mat-icon>
            {{ approvingAll() ? 'Approving...' : 'Approve All (' + pendingCount() + ')' }}
          </button>

          <button mat-stroked-button (click)="loadData()" [disabled]="loading()">
            <mat-icon>refresh</mat-icon>
            Refresh
          </button>
        </div>
      </div>

      <!-- Summary Counts -->
      <div class="summary-grid">
        <mat-card class="summary-card">
          <div class="summary-value">{{ proposals().length }}</div>
          <div class="summary-label">Total Proposals</div>
        </mat-card>
        <mat-card class="summary-card pending">
          <div class="summary-value">{{ pendingCount() }}</div>
          <div class="summary-label">Pending Review</div>
        </mat-card>
        <mat-card class="summary-card approved">
          <div class="summary-value">{{ approvedCount() }}</div>
          <div class="summary-label">Approved</div>
        </mat-card>
        <mat-card class="summary-card manual">
          <div class="summary-value">{{ manualCount() }}</div>
          <div class="summary-label">Manual Handling</div>
        </mat-card>
        <mat-card class="summary-card rejected">
          <div class="summary-value">{{ rejectedCount() }}</div>
          <div class="summary-label">Rejected</div>
        </mat-card>
        <mat-card class="summary-card">
          <div class="summary-value">{{ mealCount() }} / {{ hotelCount() }}</div>
          <div class="summary-label">Meals / Hotels</div>
        </mat-card>
      </div>

      @if (loading()) {
        <div class="state-box">
          <mat-spinner diameter="40" />
          <span>Loading recovery proposals...</span>
        </div>
      } @else if (error()) {
        <div class="state-box error">
          <mat-icon>error_outline</mat-icon>
          <span>{{ error() }}</span>
          <button mat-stroked-button color="warn" (click)="loadData()">Retry</button>
        </div>
      } @else if (proposals().length === 0) {
        <div class="state-box">
          <mat-icon>inbox</mat-icon>
          <span>No recovery proposals yet. Cancel a flight on the Flights board to generate proposals.</span>
          <a mat-stroked-button routerLink="/flights">Go to Flights</a>
        </div>
      } @else {
        <div class="split-layout">
          <mat-card class="table-card">
            <table mat-table [dataSource]="proposals()" class="full-table">
              <ng-container matColumnDef="priority">
                <th mat-header-cell *matHeaderCellDef>Priority</th>
                <td mat-cell *matCellDef="let p">
                  <span class="status-pill" [class]="p.priorityLabel.toLowerCase()">
                    {{ p.priorityLabel }} ({{ p.priorityScore }})
                  </span>
                </td>
              </ng-container>

              <ng-container matColumnDef="passenger">
                <th mat-header-cell *matHeaderCellDef>Passenger</th>
                <td mat-cell *matCellDef="let p">
                  <div class="pax-name">{{ p.passengerName }}</div>
                  <div class="pax-meta">
                    {{ p.bookingReference }} · {{ p.loyaltyTier }} · {{ p.language.toUpperCase() }}
                    @if (p.unaccompaniedMinor) { · <strong>UM</strong> }
                    @if (p.needsAssistance) { · <strong>Assist</strong> }
                    @if (p.onwardConnectionMinutes !== null && p.onwardConnectionMinutes <= 90) {
                      · <strong>Conn {{ p.onwardConnectionMinutes }}m</strong>
                    }
                  </div>
                </td>
              </ng-container>

              <ng-container matColumnDef="rebooking">
                <th mat-header-cell *matHeaderCellDef>Proposed Flight</th>
                <td mat-cell *matCellDef="let p">
                  @if (p.newFlightNumber) {
                    <strong>{{ p.newFlightNumber }}</strong>
                    <div class="pax-meta">{{ p.newDeparture | date: 'HH:mm' }}</div>
                  } @else {
                    <span class="muted">No seat available</span>
                  }
                </td>
              </ng-container>

              <ng-container matColumnDef="care">
                <th mat-header-cell *matHeaderCellDef>Care</th>
                <td mat-cell *matCellDef="let p">
                  @if (p.mealProvided) {
                    <mat-icon title="Meal Voucher" class="care-icon">restaurant</mat-icon>
                  }
                  @if (p.hotelProvided) {
                    <mat-icon title="Hotel Accommodation" class="care-icon">hotel</mat-icon>
                  }
                  @if (!p.mealProvided && !p.hotelProvided) {
                    <span class="muted">—</span>
                  }
                </td>
              </ng-container>

              <ng-container matColumnDef="status">
                <th mat-header-cell *matHeaderCellDef>Status</th>
                <td mat-cell *matCellDef="let p">
                  <span class="status-pill" [class]="p.status.toLowerCase()">
                    {{ p.status }}
                  </span>
                </td>
              </ng-container>

              <ng-container matColumnDef="actions">
                <th mat-header-cell *matHeaderCellDef>Actions</th>
                <td mat-cell *matCellDef="let p" (click)="$event.stopPropagation()">
                  @if (p.status === 'Pending') {
                    <button
                      mat-icon-button
                      color="primary"
                      title="Approve"
                      [disabled]="busyId() === p.id"
                      (click)="approve(p)"
                    >
                      <mat-icon>check_circle</mat-icon>
                    </button>
                    <button
                      mat-icon-button
                      color="warn"
                      title="Reject & Release Seat"
                      [disabled]="busyId() === p.id"
                      (click)="reject(p)"
                    >
                      <mat-icon>cancel</mat-icon>
                    </button>
                  }
                </td>
              </ng-container>

              <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
              <tr
                mat-row
                *matRowDef="let row; columns: displayedColumns"
                class="clickable-row"
                [class.selected-row]="selectedProposal()?.id === row.id"
                (click)="selectedProposal.set(row)"
              ></tr>
            </table>
          </mat-card>

          <!-- Detail Panel -->
          <mat-card class="detail-panel">
            @if (selectedProposal(); as p) {
              <div class="detail-header">
                <div>
                  <h2>{{ p.passengerName }}</h2>
                  <p class="subtitle">
                    Booking {{ p.bookingReference }} · From {{ p.originalFlightNumber }}
                  </p>
                </div>
                <span class="status-pill" [class]="p.status.toLowerCase()">{{ p.status }}</span>
              </div>

              <div class="detail-section">
                <h3>Decision Reasons</h3>
                <ul class="reasons-list">
                  @for (r of p.reasons; track r) {
                    <li>{{ r }}</li>
                  }
                </ul>
              </div>

              <div class="detail-section">
                <h3>Internal Explanation</h3>
                <p class="detail-text">{{ p.explanation }}</p>
              </div>

              <div class="detail-section">
                <h3>Passenger Message ({{ p.language.toUpperCase() }})</h3>
                <div class="message-box">{{ p.passengerMessage }}</div>
              </div>

              @if (p.status === 'Pending') {
                <div class="detail-actions">
                  <button
                    mat-flat-button
                    color="primary"
                    [disabled]="busyId() === p.id"
                    (click)="approve(p)"
                  >
                    <mat-icon>check</mat-icon>
                    Approve Proposal
                  </button>
                  <button
                    mat-stroked-button
                    color="warn"
                    [disabled]="busyId() === p.id"
                    (click)="reject(p)"
                  >
                    <mat-icon>close</mat-icon>
                    Reject & Release Seat
                  </button>
                </div>
              }
            } @else {
              <div class="state-box">
                <mat-icon>touch_app</mat-icon>
                <span>Select a passenger row to inspect reasons, explanation, and passenger message.</span>
              </div>
            }
          </mat-card>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .page-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        flex-wrap: wrap;
        gap: 16px;
        margin-bottom: 20px;
        h1 { margin: 0; font-size: 24px; }
      }
      .subtitle { margin: 4px 0 0; color: #64748b; font-size: 14px; }
      .header-actions {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      .filter-field {
        width: 240px;
        margin-bottom: -20px;
      }
      .summary-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 12px;
        margin-bottom: 20px;
      }
      .summary-card {
        padding: 16px;
        border-radius: 12px;
        .summary-value { font-size: 26px; font-weight: 700; }
        .summary-label { font-size: 12px; color: #64748b; margin-top: 4px; }
        &.pending .summary-value { color: #b06000; }
        &.approved .summary-value { color: #137333; }
        &.manual .summary-value { color: #7627bb; }
        &.rejected .summary-value { color: #c5221f; }
      }
      .split-layout {
        display: grid;
        grid-template-columns: 1.5fr 1fr;
        gap: 20px;
        align-items: start;
      }
      @media (max-width: 1100px) {
        .split-layout { grid-template-columns: 1fr; }
      }
      .table-card { border-radius: 12px; overflow: hidden; }
      .full-table { width: 100%; }
      .pax-name { font-weight: 600; }
      .pax-meta { font-size: 12px; color: #64748b; }
      .muted { color: #94a3b8; }
      .care-icon { font-size: 18px; width: 18px; height: 18px; color: #0284c7; margin-right: 4px; }
      .clickable-row { cursor: pointer; }
      .clickable-row:hover { background: #f8fafc; }
      .selected-row { background: #eff6ff; }
      .detail-panel { padding: 20px; border-radius: 12px; position: sticky; top: 84px; }
      .detail-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 16px;
        h2 { margin: 0; font-size: 20px; }
      }
      .detail-section {
        margin-bottom: 16px;
        h3 { margin: 0 0 6px; font-size: 13px; text-transform: uppercase; color: #64748b; letter-spacing: 0.04em; }
      }
      .reasons-list { margin: 0; padding-left: 18px; font-size: 14px; line-height: 1.5; }
      .detail-text { margin: 0; font-size: 14px; line-height: 1.5; color: #334155; }
      .message-box {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 12px;
        font-size: 14px;
        line-height: 1.5;
      }
      .detail-actions { display: flex; gap: 10px; margin-top: 16px; }
    `,
  ],
})
export class ControlRoomPageComponent implements OnInit {
  private readonly api = inject(SkyRecoverApiService);
  private readonly signalR = inject(SignalRService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly displayedColumns = ['priority', 'passenger', 'rebooking', 'care', 'status', 'actions'];

  protected readonly flights = signal<FlightDto[]>([]);
  protected readonly proposals = signal<RecoveryProposalDto[]>([]);
  protected readonly selectedFlightId = signal<number | null>(null);
  protected readonly selectedProposal = signal<RecoveryProposalDto | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly busyId = signal<number | null>(null);
  protected readonly approvingAll = signal(false);

  protected readonly cancelledFlights = computed(() =>
    this.flights().filter((f) => f.status === 'Cancelled')
  );
  protected readonly pendingCount = computed(
    () => this.proposals().filter((p) => p.status === 'Pending').length
  );
  protected readonly approvedCount = computed(
    () => this.proposals().filter((p) => p.status === 'Approved').length
  );
  protected readonly manualCount = computed(
    () => this.proposals().filter((p) => p.status === 'ManualHandling').length
  );
  protected readonly rejectedCount = computed(
    () => this.proposals().filter((p) => p.status === 'Rejected').length
  );
  protected readonly mealCount = computed(
    () => this.proposals().filter((p) => p.mealProvided).length
  );
  protected readonly hotelCount = computed(
    () => this.proposals().filter((p) => p.hotelProvided).length
  );

  ngOnInit(): void {
    const paramId = this.route.snapshot.paramMap.get('flightId');
    if (paramId) {
      this.selectedFlightId.set(Number(paramId));
    }
    this.loadData();

    this.signalR.proposalUpdated$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((updated) => this.replaceProposal(updated));

    this.signalR.proposalsApprovedAll$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((res) => {
        for (const p of res.proposals) {
          this.replaceProposal(p);
        }
      });

    this.signalR.flightCancelled$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadData());

    this.signalR.demoReset$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadData());
  }

  protected onFlightFilterChange(flightId: number | null): void {
    this.selectedFlightId.set(flightId);
    this.loadProposalsOnly();
  }

  protected loadData(): void {
    this.loading.set(true);
    this.error.set(null);

    this.api.getFlights().subscribe({
      next: (flights) => {
        this.flights.set(flights);
        this.loadProposalsOnly();
      },
      error: () => {
        this.error.set('Failed to load control room data.');
        this.loading.set(false);
      },
    });
  }

  protected loadProposalsOnly(): void {
    this.loading.set(true);
    this.api.getProposals(this.selectedFlightId() ?? undefined).subscribe({
      next: (items) => {
        this.proposals.set(items);
        const currentSelected = this.selectedProposal();
        if (currentSelected) {
          this.selectedProposal.set(items.find((i) => i.id === currentSelected.id) ?? items[0] ?? null);
        } else {
          this.selectedProposal.set(items[0] ?? null);
        }
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load recovery proposals.');
        this.loading.set(false);
      },
    });
  }

  protected approve(proposal: RecoveryProposalDto): void {
    this.busyId.set(proposal.id);
    this.api.approveProposal(proposal.id).subscribe({
      next: (updated) => {
        this.replaceProposal(updated);
        this.busyId.set(null);
        this.snackBar.open(`Approved proposal for ${updated.passengerName}.`, 'OK', { duration: 2500 });
      },
      error: () => {
        this.busyId.set(null);
        this.snackBar.open('Could not approve proposal.', 'Dismiss', { duration: 3000 });
      },
    });
  }

  protected reject(proposal: RecoveryProposalDto): void {
    this.busyId.set(proposal.id);
    this.api.rejectProposal(proposal.id).subscribe({
      next: (updated) => {
        this.replaceProposal(updated);
        this.busyId.set(null);
        this.snackBar.open(
          `Rejected proposal for ${updated.passengerName}; seat released.`,
          'OK',
          { duration: 3000 }
        );
      },
      error: () => {
        this.busyId.set(null);
        this.snackBar.open('Could not reject proposal.', 'Dismiss', { duration: 3000 });
      },
    });
  }

  protected approveAllPending(): void {
    this.approvingAll.set(true);
    this.api.approveAll(this.selectedFlightId() ?? undefined).subscribe({
      next: (res) => {
        this.approvingAll.set(false);
        this.snackBar.open(`Approved ${res.approvedCount} pending proposals.`, 'OK', { duration: 3000 });
        this.loadProposalsOnly();
      },
      error: () => {
        this.approvingAll.set(false);
        this.snackBar.open('Failed to approve all proposals.', 'Dismiss', { duration: 3000 });
      },
    });
  }

  private replaceProposal(updated: RecoveryProposalDto): void {
    this.proposals.update((list) => list.map((p) => (p.id === updated.id ? updated : p)));
    if (this.selectedProposal()?.id === updated.id) {
      this.selectedProposal.set(updated);
    }
  }
}
