import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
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
    MatIconModule,
    MatSelectModule,
    MatFormFieldModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './control-room-page.component.html',
  styleUrl: './control-room-page.component.scss',
})
export class ControlRoomPageComponent implements OnInit {
  private readonly api = inject(SkyRecoverApiService);
  private readonly signalR = inject(SignalRService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly flights = signal<FlightDto[]>([]);
  protected readonly proposals = signal<RecoveryProposalDto[]>([]);
  protected readonly selectedFlightId = signal<number | null>(null);
  protected readonly selectedProposal = signal<RecoveryProposalDto | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly busyId = signal<number | null>(null);
  protected readonly approvingAll = signal(false);

  protected readonly explaining = signal(false);
  protected readonly explainError = signal<string | null>(null);
  protected readonly clauseCodes = signal<string[]>([]);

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

  protected readonly summaryCards = computed(() => [
    {
      label: 'Total Proposals',
      value: String(this.proposals().length),
      icon: 'assignment',
      tone: 'total',
    },
    {
      label: 'Pending Review',
      value: String(this.pendingCount()),
      icon: 'hourglass_top',
      tone: 'pending',
    },
    {
      label: 'Approved',
      value: String(this.approvedCount()),
      icon: 'verified',
      tone: 'approved',
    },
    {
      label: 'Manual Handling',
      value: String(this.manualCount()),
      icon: 'support_agent',
      tone: 'manual',
    },
    {
      label: 'Rejected',
      value: String(this.rejectedCount()),
      icon: 'block',
      tone: 'rejected',
    },
    {
      label: 'Meals / Hotels',
      value: `${this.mealCount()} / ${this.hotelCount()}`,
      icon: 'room_service',
      tone: 'care',
    },
  ]);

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

  protected initials(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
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
        const nextSelected = currentSelected
          ? items.find((i) => i.id === currentSelected.id) ?? items[0] ?? null
          : items[0] ?? null;
        if (nextSelected?.id !== currentSelected?.id) {
          this.resetExplainState();
        }
        this.selectedProposal.set(nextSelected);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load recovery proposals.');
        this.loading.set(false);
      },
    });
  }

  protected selectProposal(proposal: RecoveryProposalDto): void {
    if (this.selectedProposal()?.id !== proposal.id) {
      this.resetExplainState();
    }
    this.selectedProposal.set(proposal);
  }

  protected explainSelected(): void {
    const proposal = this.selectedProposal();
    if (!proposal || this.explaining()) return;

    this.explaining.set(true);
    this.explainError.set(null);
    this.api.explain(proposal.id).subscribe({
      next: (res) => {
        this.replaceProposal({
          ...proposal,
          explanation: res.explanation,
          passengerMessage: res.passengerMessage,
        });
        this.clauseCodes.set(res.clauseCodes ?? []);
        this.explaining.set(false);
      },
      error: () => {
        this.explaining.set(false);
        this.explainError.set(
          'Could not generate an AI explanation. Check the API and Ollama, then try again.'
        );
      },
    });
  }

  private resetExplainState(): void {
    this.explainError.set(null);
    this.clauseCodes.set([]);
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
