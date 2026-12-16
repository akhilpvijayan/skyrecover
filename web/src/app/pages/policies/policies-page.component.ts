import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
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
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatDialogModule,
  ],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Policy Library</h1>
          <p class="subtitle">Browse versioned airline disruption policies and search active clauses.</p>
        </div>
        <button mat-flat-button color="primary" (click)="openAddDialog()">
          <mat-icon>add</mat-icon>
          Add Policy Document
        </button>
      </div>

      <!-- Clause Search -->
      <mat-card class="search-card">
        <div class="search-row">
          <mat-form-field appearance="outline" class="search-input">
            <mat-label>Search active policy clauses (keyword)</mat-label>
            <input
              matInput
              [(ngModel)]="searchQuery"
              placeholder="e.g. hotel 8 hours, unaccompanied minor, meal, manual handling"
              (keyup.enter)="runSearch()"
            />
          </mat-form-field>
          <button mat-flat-button color="primary" (click)="runSearch()" [disabled]="searching()">
            <mat-icon>search</mat-icon>
            Search
          </button>
          @if (searchResults() !== null) {
            <button mat-button (click)="clearSearch()">Clear</button>
          }
        </div>

        @if (searching()) {
          <div class="state-box">
            <mat-spinner diameter="28" />
            <span>Searching clauses...</span>
          </div>
        } @else if (searchResults(); as results) {
          @if (results.length === 0) {
            <div class="state-box">
              <mat-icon>search_off</mat-icon>
              <span>No active policy clauses matched "{{ searchQuery }}".</span>
            </div>
          } @else {
            <div class="clause-grid">
              @for (c of results; track c.id) {
                <div class="clause-item">
                  <div class="clause-meta">
                    <strong>{{ c.code }}</strong> · {{ c.documentCode }} v{{ c.documentVersion }}
                  </div>
                  <div class="clause-title">{{ c.title }}</div>
                  <div class="clause-text">{{ c.text }}</div>
                </div>
              }
            </div>
          }
        }
      </mat-card>

      @if (loading()) {
        <div class="state-box">
          <mat-spinner diameter="40" />
          <span>Loading policy documents...</span>
        </div>
      } @else if (error()) {
        <div class="state-box error">
          <mat-icon>error_outline</mat-icon>
          <span>{{ error() }}</span>
          <button mat-stroked-button color="warn" (click)="loadPolicies()">Retry</button>
        </div>
      } @else if (policies().length === 0) {
        <div class="state-box">
          <mat-icon>description</mat-icon>
          <span>No policy documents found.</span>
        </div>
      } @else {
        <div class="split-layout">
          <div class="doc-list">
            @for (doc of policies(); track doc.id) {
              <mat-card
                class="doc-card"
                [class.selected]="selectedDoc()?.id === doc.id"
                (click)="selectPolicy(doc.id)"
              >
                <div class="doc-top">
                  <strong>{{ doc.code }} · v{{ doc.version }}</strong>
                  <span class="status-pill" [class]="doc.isCurrent ? 'approved' : 'departed'">
                    {{ doc.isCurrent ? 'Current' : 'Superseded' }}
                  </span>
                </div>
                <div class="doc-title">{{ doc.title }}</div>
                <div class="doc-meta">
                  Effective {{ doc.effectiveDate }} · {{ doc.clauseCount }} clauses
                </div>
              </mat-card>
            }
          </div>

          <mat-card class="doc-detail">
            @if (detailLoading()) {
              <div class="state-box">
                <mat-spinner diameter="32" />
                <span>Loading clauses...</span>
              </div>
            } @else if (selectedDoc(); as doc) {
              <div class="doc-top">
                <div>
                  <h2>{{ doc.title }}</h2>
                  <p class="subtitle">{{ doc.code }} · Version {{ doc.version }} · Effective {{ doc.effectiveDate }}</p>
                </div>
                <span class="status-pill" [class]="doc.isCurrent ? 'approved' : 'departed'">
                  {{ doc.isCurrent ? 'Current' : 'Superseded' }}
                </span>
              </div>
              <p class="doc-summary">{{ doc.text }}</p>

              <div class="clause-grid">
                @for (c of doc.clauses; track c.id) {
                  <div class="clause-item">
                    <div class="clause-meta"><strong>{{ c.code }}</strong></div>
                    <div class="clause-title">{{ c.title }}</div>
                    <div class="clause-text">{{ c.text }}</div>
                  </div>
                }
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
        align-items: center;
        margin-bottom: 20px;
        h1 { margin: 0; font-size: 24px; }
      }
      .subtitle { margin: 4px 0 0; color: #64748b; font-size: 14px; }
      .search-card { padding: 16px 20px; border-radius: 12px; margin-bottom: 20px; }
      .search-row { display: flex; gap: 12px; align-items: center; }
      .search-input { flex: 1; margin-bottom: -20px; }
      .split-layout {
        display: grid;
        grid-template-columns: 360px 1fr;
        gap: 20px;
        align-items: start;
      }
      @media (max-width: 960px) {
        .split-layout { grid-template-columns: 1fr; }
      }
      .doc-list { display: flex; flex-direction: column; gap: 10px; }
      .doc-card {
        padding: 14px 16px;
        border-radius: 10px;
        cursor: pointer;
        border: 2px solid transparent;
        &.selected { border-color: #1976d2; background: #f0f7ff; }
      }
      .doc-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
      .doc-title { font-weight: 600; margin-top: 6px; }
      .doc-meta { font-size: 12px; color: #64748b; margin-top: 4px; }
      .doc-detail { padding: 20px; border-radius: 12px; h2 { margin: 0; font-size: 20px; } }
      .doc-summary { color: #334155; font-size: 14px; margin: 12px 0 16px; }
      .clause-grid { display: flex; flex-direction: column; gap: 10px; margin-top: 12px; }
      .clause-item {
        padding: 12px 14px;
        border-radius: 8px;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
      }
      .clause-meta { font-size: 12px; color: #1976d2; }
      .clause-title { font-weight: 600; margin: 2px 0 4px; }
      .clause-text { font-size: 14px; color: #334155; line-height: 1.45; }
    `,
  ],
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
