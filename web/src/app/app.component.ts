import { Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SkyRecoverApiService } from './services/skyrecover-api.service';
import { SignalRService } from './services/signalr.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
  ],
  template: `
    <mat-toolbar color="primary" class="top-bar">
      <div class="brand" routerLink="/flights">
        <mat-icon>flight_takeoff</mat-icon>
        <span>SkyRecover</span>
        <span class="hub-badge">DXB Ops</span>
      </div>

      <nav class="nav-links">
        <a mat-button routerLink="/flights" routerLinkActive="active-link">
          <mat-icon>flight</mat-icon>
          Flights
        </a>
        <a mat-button routerLink="/control-room" routerLinkActive="active-link">
          <mat-icon>support_agent</mat-icon>
          Control Room
        </a>
        <a mat-button routerLink="/policies" routerLinkActive="active-link">
          <mat-icon>policy</mat-icon>
          Policy Library
        </a>
      </nav>

      <span class="spacer"></span>

      <span class="live-badge" [class.online]="signalR.connected()">
        <span class="dot"></span>
        {{ signalR.connected() ? 'Live' : 'Offline' }}
      </span>

      <button
        mat-stroked-button
        class="reset-btn"
        [disabled]="resetting()"
        (click)="resetDemo()"
      >
        <mat-icon>restart_alt</mat-icon>
        {{ resetting() ? 'Resetting...' : 'Reset Demo Data' }}
      </button>
    </mat-toolbar>

    <main>
      <router-outlet />
    </main>
  `,
  styles: [
    `
      .top-bar {
        position: sticky;
        top: 0;
        z-index: 100;
        gap: 12px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 700;
        font-size: 18px;
        cursor: pointer;
        margin-right: 16px;
      }
      .hub-badge {
        font-size: 11px;
        font-weight: 600;
        padding: 2px 8px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.2);
      }
      .nav-links {
        display: flex;
        gap: 4px;
      }
      .active-link {
        background: rgba(255, 255, 255, 0.16);
      }
      .spacer {
        flex: 1;
      }
      .reset-btn {
        color: inherit;
        border-color: rgba(255, 255, 255, 0.45);
      }
      .live-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.14);
        .dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #fbbf24;
        }
        &.online .dot {
          background: #4ade80;
        }
      }
    `,
  ],
})
export class AppComponent implements OnInit {
  private readonly api = inject(SkyRecoverApiService);
  protected readonly signalR = inject(SignalRService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);

  protected readonly resetting = signal(false);

  ngOnInit(): void {
    this.signalR.start();
  }

  protected resetDemo(): void {
    this.resetting.set(true);
    this.api.resetDemoData().subscribe({
      next: () => {
        this.resetting.set(false);
        this.snackBar.open('Demo data reset to initial state.', 'OK', { duration: 3000 });
        this.router.navigate(['/flights']).then(() => window.location.reload());
      },
      error: () => {
        this.resetting.set(false);
        this.snackBar.open('Failed to reset demo data.', 'Dismiss', { duration: 4000 });
      },
    });
  }
}
