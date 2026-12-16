import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';
import { FlightDto, PassengerBookingDto } from '../../models/skyrecover.models';
import { SignalRService } from '../../services/signalr.service';
import { SkyRecoverApiService } from '../../services/skyrecover-api.service';
import { CancelFlightDialogComponent } from './cancel-flight-dialog.component';

@Component({
  selector: 'app-flights-page',
  standalone: true,
  imports: [
    DatePipe,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatDialogModule,
  ],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Dubai (DXB) Departure Board</h1>
          <p class="subtitle">Select a flight to inspect passengers or trigger disruption recovery.</p>
        </div>
        <button mat-stroked-button (click)="loadFlights()" [disabled]="loading()">
          <mat-icon>refresh</mat-icon>
          Refresh
        </button>
      </div>

      @if (loading()) {
        <div class="state-box">
          <mat-spinner diameter="40" />
          <span>Loading flights from DXB...</span>
        </div>
      } @else if (error()) {
        <div class="state-box error">
          <mat-icon>error_outline</mat-icon>
          <span>{{ error() }}</span>
          <button mat-stroked-button color="warn" (click)="loadFlights()">Retry</button>
        </div>
      } @else if (flights().length === 0) {
        <div class="state-box">
          <mat-icon>flight_land</mat-icon>
          <span>No flights scheduled. Try resetting demo data from the top bar.</span>
        </div>
      } @else {
        <mat-card class="table-card">
          <table mat-table [dataSource]="flights()" class="full-table">
            <ng-container matColumnDef="flightNumber">
              <th mat-header-cell *matHeaderCellDef>Flight</th>
              <td mat-cell *matCellDef="let f">
                <strong>{{ f.flightNumber }}</strong>
              </td>
            </ng-container>

            <ng-container matColumnDef="route">
              <th mat-header-cell *matHeaderCellDef>Route</th>
              <td mat-cell *matCellDef="let f">{{ f.origin }} → {{ f.destination }}</td>
            </ng-container>

            <ng-container matColumnDef="departure">
              <th mat-header-cell *matHeaderCellDef>Departure</th>
              <td mat-cell *matCellDef="let f">
                {{ f.scheduledDeparture | date: 'EEE, MMM d · HH:mm' }}
              </td>
            </ng-container>

            <ng-container matColumnDef="capacity">
              <th mat-header-cell *matHeaderCellDef>Seats (Booked / Cap)</th>
              <td mat-cell *matCellDef="let f">
                <span>{{ f.bookedSeats }} / {{ f.seatCapacity }}</span>
                <span class="avail-note"> ({{ f.availableSeats }} avail)</span>
              </td>
            </ng-container>

            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef>Status</th>
              <td mat-cell *matCellDef="let f">
                <span class="status-pill" [class]="f.status.toLowerCase()">
                  {{ f.status }}
                </span>
              </td>
            </ng-container>

            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef>Actions</th>
              <td mat-cell *matCellDef="let f" class="actions-cell">
                <button mat-button (click)="inspectPassengers(f)">
                  <mat-icon>group</mat-icon>
                  Passengers ({{ f.passengerCount }})
                </button>
                @if (f.status === 'Cancelled') {
                  <button mat-flat-button color="primary" (click)="openControlRoom(f.id)">
                    <mat-icon>support_agent</mat-icon>
                    Control Room
                  </button>
                } @else {
                  <button
                    mat-flat-button
                    color="warn"
                    [disabled]="cancellingId() === f.id"
                    (click)="confirmCancel(f)"
                  >
                    <mat-icon>cancel</mat-icon>
                    {{ cancellingId() === f.id ? 'Cancelling...' : 'Cancel Flight' }}
                  </button>
                }
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns"></tr>
          </table>
        </mat-card>

        @if (selectedFlight(); as flight) {
          <mat-card class="passengers-card">
            <div class="passengers-header">
              <div>
                <h2>Passengers on {{ flight.flightNumber }} ({{ flight.origin }} → {{ flight.destination }})</h2>
                <p class="subtitle">Manifest showing priority attributes and onward connections.</p>
              </div>
              <button mat-icon-button (click)="selectedFlight.set(null)">
                <mat-icon>close</mat-icon>
              </button>
            </div>

            @if (passengersLoading()) {
              <div class="state-box">
                <mat-spinner diameter="32" />
                <span>Loading manifest...</span>
              </div>
            } @else if (passengersError()) {
              <div class="state-box error">
                <mat-icon>error_outline</mat-icon>
                <span>{{ passengersError() }}</span>
              </div>
            } @else if (passengers().length === 0) {
              <div class="state-box">
                <mat-icon>person_off</mat-icon>
                <span>No individual passenger bookings seeded on this flight.</span>
              </div>
            } @else {
              <table mat-table [dataSource]="passengers()" class="full-table">
                <ng-container matColumnDef="ref">
                  <th mat-header-cell *matHeaderCellDef>Ref / Seat</th>
                  <td mat-cell *matCellDef="let p">
                    <strong>{{ p.bookingReference }}</strong> · {{ p.seatNumber }}
                  </td>
                </ng-container>
                <ng-container matColumnDef="name">
                  <th mat-header-cell *matHeaderCellDef>Passenger</th>
                  <td mat-cell *matCellDef="let p">{{ p.fullName }} ({{ p.language.toUpperCase() }})</td>
                </ng-container>
                <ng-container matColumnDef="loyalty">
                  <th mat-header-cell *matHeaderCellDef>Loyalty</th>
                  <td mat-cell *matCellDef="let p">{{ p.loyaltyTier }}</td>
                </ng-container>
                <ng-container matColumnDef="flags">
                  <th mat-header-cell *matHeaderCellDef>Special Needs</th>
                  <td mat-cell *matCellDef="let p">
                    @if (p.unaccompaniedMinor) {
                      <span class="status-pill critical">Unaccompanied Minor</span>
                    }
                    @if (p.needsAssistance) {
                      <span class="status-pill high">Needs Assistance</span>
                    }
                    @if (!p.unaccompaniedMinor && !p.needsAssistance) {
                      <span class="muted">—</span>
                    }
                  </td>
                </ng-container>
                <ng-container matColumnDef="connection">
                  <th mat-header-cell *matHeaderCellDef>Onward Connection</th>
                  <td mat-cell *matCellDef="let p">
                    @if (p.onwardConnectionMinutes !== null) {
                      {{ p.onwardFlightNumber }} in {{ p.onwardConnectionMinutes }}m
                    } @else {
                      <span class="muted">Direct</span>
                    }
                  </td>
                </ng-container>

                <tr mat-header-row *matHeaderRowDef="passengerColumns"></tr>
                <tr mat-row *matRowDef="let row; columns: passengerColumns"></tr>
              </table>
            }
          </mat-card>
        }
      }
    </div>
  `,
  styles: [
    `
      .page-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 20px;
        h1 { margin: 0; font-size: 24px; }
      }
      .subtitle {
        margin: 4px 0 0;
        color: #64748b;
        font-size: 14px;
      }
      .table-card, .passengers-card {
        border-radius: 12px;
        overflow: hidden;
        margin-bottom: 24px;
      }
      .passengers-card {
        padding: 16px 20px;
      }
      .passengers-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 12px;
        h2 { margin: 0; font-size: 18px; }
      }
      .full-table {
        width: 100%;
      }
      .avail-note, .muted {
        color: #64748b;
        font-size: 13px;
      }
      .actions-cell {
        display: flex;
        gap: 8px;
        align-items: center;
        padding: 8px 0;
      }
    `,
  ],
})
export class FlightsPageComponent implements OnInit {
  private readonly api = inject(SkyRecoverApiService);
  private readonly signalR = inject(SignalRService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);

  protected readonly displayedColumns = ['flightNumber', 'route', 'departure', 'capacity', 'status', 'actions'];
  protected readonly passengerColumns = ['ref', 'name', 'loyalty', 'flags', 'connection'];

  protected readonly flights = signal<FlightDto[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly cancellingId = signal<number | null>(null);

  protected readonly selectedFlight = signal<FlightDto | null>(null);
  protected readonly passengers = signal<PassengerBookingDto[]>([]);
  protected readonly passengersLoading = signal(false);
  protected readonly passengersError = signal<string | null>(null);

  ngOnInit(): void {
    this.loadFlights();
    this.signalR.flightCancelled$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadFlights());
    this.signalR.proposalUpdated$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadFlights());
    this.signalR.demoReset$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.selectedFlight.set(null);
        this.loadFlights();
      });
  }

  protected loadFlights(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.getFlights().subscribe({
      next: (data) => {
        this.flights.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Could not load flights. Make sure the SkyRecover API is running.');
        this.loading.set(false);
      },
    });
  }

  protected inspectPassengers(flight: FlightDto): void {
    this.selectedFlight.set(flight);
    this.passengersLoading.set(true);
    this.passengersError.set(null);
    this.api.getFlightPassengers(flight.id).subscribe({
      next: (data) => {
        this.passengers.set(data);
        this.passengersLoading.set(false);
      },
      error: () => {
        this.passengersError.set('Failed to load flight passenger manifest.');
        this.passengersLoading.set(false);
      },
    });
  }

  protected confirmCancel(flight: FlightDto): void {
    const ref = this.dialog.open(CancelFlightDialogComponent, {
      width: '480px',
      data: flight,
    });

    ref.afterClosed().subscribe((reason: string | undefined) => {
      if (reason === undefined) return;
      this.cancellingId.set(flight.id);
      this.api.cancelFlight(flight.id, reason).subscribe({
        next: (res) => {
          this.cancellingId.set(null);
          this.snackBar.open(
            `${res.flightNumber} cancelled — ${res.proposals.length} proposals generated.`,
            'Open',
            { duration: 4000 }
          );
          this.router.navigate(['/control-room', flight.id]);
        },
        error: () => {
          this.cancellingId.set(null);
          this.snackBar.open('Failed to cancel flight.', 'Dismiss', { duration: 4000 });
        },
      });
    });
  }

  protected openControlRoom(flightId: number): void {
    this.router.navigate(['/control-room', flightId]);
  }
}
