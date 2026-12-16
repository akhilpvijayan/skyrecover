import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { FlightDto } from '../../models/skyrecover.models';

@Component({
  selector: 'app-cancel-flight-dialog',
  standalone: true,
  imports: [
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
  ],
  template: `
    <h2 mat-dialog-title class="dialog-title">
      <mat-icon color="warn">warning</mat-icon>
      Cancel Flight {{ data.flightNumber }}?
    </h2>
    <mat-dialog-content>
      <p>
        Cancelling <strong>{{ data.flightNumber }}</strong> ({{ data.origin }} → {{ data.destination }})
        will generate priority-ranked recovery proposals for all
        <strong>{{ data.passengerCount }}</strong> booked passengers.
      </p>
      <mat-form-field appearance="outline" class="full-width">
        <mat-label>Disruption Reason</mat-label>
        <input
          matInput
          [(ngModel)]="reason"
          placeholder="e.g. Hydraulic system fault — aircraft grounded"
          maxlength="500"
        />
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Keep Flight</button>
      <button mat-flat-button color="warn" [mat-dialog-close]="reason">
        Confirm Cancellation
      </button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .dialog-title {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .full-width {
        width: 100%;
        margin-top: 8px;
      }
    `,
  ],
})
export class CancelFlightDialogComponent {
  protected readonly data = inject<FlightDto>(MAT_DIALOG_DATA);
  protected readonly dialogRef = inject(MatDialogRef<CancelFlightDialogComponent>);
  protected reason = 'Technical fault — hydraulic check required';
}
