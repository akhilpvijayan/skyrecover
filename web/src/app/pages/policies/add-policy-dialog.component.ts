import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { CreatePolicyDocumentRequest } from '../../models/skyrecover.models';

@Component({
  selector: 'app-add-policy-dialog',
  standalone: true,
  imports: [
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
  ],
  template: `
    <h2 mat-dialog-title>Add Policy Document</h2>
    <mat-dialog-content class="form-grid">
      <div class="row">
        <mat-form-field appearance="outline">
          <mat-label>Code</mat-label>
          <input matInput [(ngModel)]="code" placeholder="POL-LOUNGE" required />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Version</mat-label>
          <input matInput [(ngModel)]="version" placeholder="1.0" required />
        </mat-form-field>
      </div>
      <mat-form-field appearance="outline">
        <mat-label>Title</mat-label>
        <input matInput [(ngModel)]="title" placeholder="Lounge Access Policy" required />
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>Effective Date</mat-label>
        <input matInput type="date" [(ngModel)]="effectiveDate" required />
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>Summary Text</mat-label>
        <textarea matInput rows="2" [(ngModel)]="text" required></textarea>
      </mat-form-field>

      <mat-checkbox [(ngModel)]="isCurrent">Mark as Current Version</mat-checkbox>

      <div class="clause-box">
        <strong>Initial Clause</strong>
        <div class="row">
          <mat-form-field appearance="outline">
            <mat-label>Clause Code</mat-label>
            <input matInput [(ngModel)]="clauseCode" placeholder="LNG-01" required />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Clause Title</mat-label>
            <input matInput [(ngModel)]="clauseTitle" placeholder="Eligibility" required />
          </mat-form-field>
        </div>
        <mat-form-field appearance="outline" class="full">
          <mat-label>Clause Text</mat-label>
          <textarea matInput rows="2" [(ngModel)]="clauseText" required></textarea>
        </mat-form-field>
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button color="primary" [disabled]="!isValid()" (click)="submit()">
        Save Policy
      </button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .form-grid { display: flex; flex-direction: column; gap: 8px; min-width: 460px; }
      .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
      .full { width: 100%; }
      .clause-box {
        margin-top: 8px;
        padding: 12px;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
    `,
  ],
})
export class AddPolicyDialogComponent {
  private readonly dialogRef = inject(MatDialogRef<AddPolicyDialogComponent>);

  protected code = '';
  protected version = '1.0';
  protected title = '';
  protected effectiveDate = new Date().toISOString().slice(0, 10);
  protected text = '';
  protected isCurrent = true;
  protected clauseCode = '';
  protected clauseTitle = '';
  protected clauseText = '';

  protected isValid(): boolean {
    return Boolean(
      this.code.trim() &&
        this.version.trim() &&
        this.title.trim() &&
        this.text.trim() &&
        this.clauseCode.trim() &&
        this.clauseTitle.trim() &&
        this.clauseText.trim()
    );
  }

  protected submit(): void {
    const payload: CreatePolicyDocumentRequest = {
      code: this.code.trim(),
      title: this.title.trim(),
      version: this.version.trim(),
      effectiveDate: this.effectiveDate,
      isCurrent: this.isCurrent,
      text: this.text.trim(),
      clauses: [
        {
          code: this.clauseCode.trim(),
          title: this.clauseTitle.trim(),
          text: this.clauseText.trim(),
        },
      ],
    };
    this.dialogRef.close(payload);
  }
}
