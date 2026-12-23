import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  CreatePolicyDocumentRequest,
  PolicyClauseDto,
  PolicyDocumentDetailDto,
  PolicyDocumentSummaryDto,
} from '../../models/skyrecover.models';
import { SkyRecoverApiService } from '../../services/skyrecover-api.service';
import { AddPolicyDialogComponent } from './add-policy-dialog.component';

@Component({
  selector: 'app-policies-page',
  standalone: true,
  imports: [
    FormsModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatDialogModule,
  ],
  templateUrl: './policies-page.component.html',
  styleUrl: './policies-page.component.scss',
})
export class PoliciesPageComponent implements OnInit {
  private readonly api = inject(SkyRecoverApiService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly policies = signal<PolicyDocumentSummaryDto[]>([]);
  protected readonly selectedDoc = signal<PolicyDocumentDetailDto | null>(null);
  protected readonly loading = signal(false);
  protected readonly detailLoading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected searchQuery = '';
  protected readonly searching = signal(false);
  protected readonly searchResults = signal<PolicyClauseDto[] | null>(null);

  ngOnInit(): void {
    this.loadPolicies();
  }

  protected loadPolicies(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.getPolicies().subscribe({
      next: (docs) => {
        this.policies.set(docs);
        this.loading.set(false);
        if (docs.length > 0 && !this.selectedDoc()) {
          const current = docs.find((d) => d.isCurrent) ?? docs[0];
          this.selectPolicy(current.id);
        }
      },
      error: () => {
        this.error.set('Could not load policy documents.');
        this.loading.set(false);
      },
    });
  }

  protected selectPolicy(id: number): void {
    this.detailLoading.set(true);
    this.api.getPolicy(id).subscribe({
      next: (detail) => {
        this.selectedDoc.set(detail);
        this.detailLoading.set(false);
      },
      error: () => {
        this.detailLoading.set(false);
        this.snackBar.open('Failed to load policy details.', 'Dismiss', { duration: 3000 });
      },
    });
  }

  protected runSearch(): void {
    const q = this.searchQuery.trim();
    if (!q) {
      this.searchResults.set(null);
      return;
    }
    this.searching.set(true);
    this.api.searchPolicies(q).subscribe({
      next: (clauses) => {
        this.searchResults.set(clauses);
        this.searching.set(false);
      },
      error: () => {
        this.searching.set(false);
        this.snackBar.open('Policy search failed.', 'Dismiss', { duration: 3000 });
      },
    });
  }

  protected clearSearch(): void {
    this.searchQuery = '';
    this.searchResults.set(null);
  }

  protected openAddDialog(): void {
    const ref = this.dialog.open(AddPolicyDialogComponent, { width: '540px' });
    ref.afterClosed().subscribe((payload: CreatePolicyDocumentRequest | undefined) => {
      if (!payload) return;
      this.api.createPolicy(payload).subscribe({
        next: (created) => {
          this.snackBar.open(`Added ${created.code} v${created.version}.`, 'OK', { duration: 3000 });
          this.selectedDoc.set(created);
          this.loadPolicies();
        },
        error: () => {
          this.snackBar.open('Failed to create policy document.', 'Dismiss', { duration: 3000 });
        },
      });
    });
  }
}
