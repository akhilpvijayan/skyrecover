import { Component, OnInit, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SkyRecoverApiService } from './services/skyrecover-api.service';
import { SignalRService } from './services/signalr.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatIconModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent implements OnInit {
  private readonly api = inject(SkyRecoverApiService);
  protected readonly signalR = inject(SignalRService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);

  protected readonly resetting = signal(false);

  protected readonly tickerItems = [
    'SkyRecover Disruption Desk',
    'DXB Ops · Terminal 3',
    'Recovery proposals ranked by passenger priority',
    '3D cabin inspection now boarding',
    'Policy-grounded AI explanations',
    'Live updates over SignalR',
  ];
  protected readonly tickerLoop = [...this.tickerItems, ...this.tickerItems];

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
