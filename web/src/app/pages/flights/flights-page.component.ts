import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import {
  AircraftSceneComponent,
  AircraftView,
} from '../../components/aircraft-scene/aircraft-scene.component';
import { FlightDto, PassengerBookingDto } from '../../models/skyrecover.models';
import { SignalRService } from '../../services/signalr.service';
import { SkyRecoverApiService } from '../../services/skyrecover-api.service';
import { CancelFlightDialogComponent } from './cancel-flight-dialog.component';

@Component({
  selector: 'app-flights-page',
  standalone: true,
  imports: [DatePipe, MatIconModule, MatProgressSpinnerModule, AircraftSceneComponent],
  templateUrl: './flights-page.component.html',
  styleUrl: './flights-page.component.scss',
})
export class FlightsPageComponent implements OnInit {
  private readonly api = inject(SkyRecoverApiService);
  private readonly signalR = inject(SignalRService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);

  protected readonly flights = signal<FlightDto[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly cancellingId = signal<number | null>(null);

  protected readonly selectedFlight = signal<FlightDto | null>(null);
  protected readonly passengers = signal<PassengerBookingDto[]>([]);
  protected readonly passengersLoading = signal(false);
  protected readonly passengersError = signal<string | null>(null);
  protected readonly sceneMode = signal<AircraftView>('cabin');
  protected readonly selectedCell = signal<{ row: number; letter: string } | null>(null);

  protected readonly cancelledCount = computed(
    () => this.flights().filter((f) => f.status === 'Cancelled').length
  );
  protected readonly totalPassengers = computed(() =>
    this.flights().reduce((sum, f) => sum + f.passengerCount, 0)
  );

  protected readonly seatLookup = computed(() => {
    const map = new Map<string, PassengerBookingDto>();
    for (const p of this.passengers()) {
      map.set(this.normalizeSeat(p.seatNumber), p);
    }
    return map;
  });

  protected readonly selectedSeatKey = computed(() => {
    const cell = this.selectedCell();
    return cell ? this.seatKey(cell.row, cell.letter) : null;
  });

  protected readonly sceneMaxRow = computed(() => {
    const rows = this.passengers().map((p) => this.parseSeatRow(p.seatNumber));
    return Math.min(40, Math.max(12, ...rows));
  });

  protected readonly selectedPassenger = computed<PassengerBookingDto | null>(() => {
    const cell = this.selectedCell();
    if (!cell) return null;
    return this.seatLookup().get(this.seatKey(cell.row, cell.letter)) ?? null;
  });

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
        this.closeExperience();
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
    this.selectedCell.set(null);
    this.sceneMode.set('cabin');
    this.passengers.set([]);
    this.passengersLoading.set(true);
    this.passengersError.set(null);
    this.api.getFlightPassengers(flight.id).subscribe({
      next: (data) => {
        if (this.selectedFlight()?.id !== flight.id) return;
        this.passengers.set(data);
        this.passengersLoading.set(false);
        this.scrollToExperience();
      },
      error: () => {
        if (this.selectedFlight()?.id !== flight.id) return;
        this.passengersError.set('Failed to load the flight manifest.');
        this.passengersLoading.set(false);
      },
    });
  }

  protected reloadPassengers(): void {
    const flight = this.selectedFlight();
    if (flight) this.inspectPassengers(flight);
  }

  protected setSceneMode(mode: AircraftView): void {
    this.sceneMode.set(mode);
  }

  protected closeExperience(): void {
    this.selectedFlight.set(null);
    this.passengers.set([]);
    this.selectedCell.set(null);
    this.sceneMode.set('cabin');
    this.passengersError.set(null);
    this.passengersLoading.set(false);
  }

  protected onSceneSeatSelected(selection: { row: number; letter: string }): void {
    this.selectSeat(selection.row, selection.letter);
  }

  protected occupancyPercent(flight: FlightDto): number {
    if (!flight.seatCapacity) return 0;
    return Math.min(100, Math.round((flight.bookedSeats / flight.seatCapacity) * 100));
  }

  protected initials(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }

  protected seatKey(row: number, letter: string): string {
    return `${row}${letter}`;
  }

  protected toneLabel(pax: PassengerBookingDto): string {
    if (pax.unaccompaniedMinor) return 'Unaccompanied minor';
    if (pax.needsAssistance) return 'Assistance';
    if (pax.loyaltyTier === 'Platinum' || pax.loyaltyTier === 'Gold') return 'Premium';
    return 'Standard';
  }

  protected selectSeat(row: number, letter: string): void {
    const cell = this.selectedCell();
    if (cell && cell.row === row && cell.letter === letter) {
      this.selectedCell.set(null);
      return;
    }
    this.selectedCell.set({ row, letter });
  }

  protected selectSeatFromManifest(p: PassengerBookingDto): void {
    this.sceneMode.set('cabin');
    this.selectedCell.set({
      row: this.parseSeatRow(p.seatNumber),
      letter: this.seatLetter(p.seatNumber),
    });
  }

  private parseSeatRow(seat: string): number {
    const n = parseInt(seat, 10);
    return Number.isFinite(n) && n > 0 ? n : 1;
  }

  private seatLetter(seat: string): string {
    return seat.replace(/\d+/g, '').trim().toUpperCase();
  }

  private normalizeSeat(seat: string): string {
    return `${this.parseSeatRow(seat)}${this.seatLetter(seat)}`;
  }

  private scrollToExperience(): void {
    window.setTimeout(() => {
      document.querySelector('.experience')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }

  protected confirmCancel(flight: FlightDto): void {
    const ref = this.dialog.open(CancelFlightDialogComponent, {
      width: '500px',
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
