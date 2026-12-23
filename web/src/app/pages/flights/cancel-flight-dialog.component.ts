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
  templateUrl: './cancel-flight-dialog.component.html',
  styleUrl: './cancel-flight-dialog.component.scss',
})
export class CancelFlightDialogComponent {
  protected readonly data = inject<FlightDto>(MAT_DIALOG_DATA);
  protected readonly dialogRef = inject(MatDialogRef<CancelFlightDialogComponent>);
  protected reason = 'Technical fault — hydraulic check required';
}
