import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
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
    MatIconModule,
    MatInputModule,
    MatCheckboxModule,
  ],
  templateUrl: './add-policy-dialog.component.html',
  styleUrl: './add-policy-dialog.component.scss',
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
