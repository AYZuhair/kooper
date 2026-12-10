import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { MatIconModule } from '@angular/material/icon';
import { trigger, transition, style, animate } from '@angular/animations';
import { I18nService } from '../services/i18n.service';

@Component({
  selector: 'app-guest-tracker',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  animations: [
    trigger('trackerEnter', [
      transition(':enter', [
        style({ transform: 'translateY(-100px)', opacity: 0 }),
        animate('600ms cubic-bezier(0.16, 1, 0.3, 1)', style({ transform: 'translateY(0)', opacity: 1 }))
      ])
    ])
  ],
  template: `
    <div class="guest-tracker-pill liquid-glass-heavy" [@trackerEnter] *ngIf="(isGuest$ | async)">
       <div class="tracker-status">
         <div class="status-dot" [class.warning]="usage >= 2" [class.danger]="usage >= 3"></div>
         <div class="status-text">
            <span class="label">NEURAL SYNCS:</span>
            <span class="value">{{ Math.min(usage, 3) }} / 3</span>
         </div>
       </div>
       <div class="tracker-divider"></div>
       <button class="finalize-btn" (click)="finalizeIdentity()">
         <mat-icon>how_to_reg</mat-icon>
         FINALIZE IDENTITY
       </button>
    </div>
  `,
  styles: [`
    .guest-tracker-pill {
       position: fixed;
       top: 30px;
       bottom: auto;
       left: 50%;
       transform: translateX(-50%);
       z-index: 9999;
       display: flex;
       align-items: center;
       gap: 16px;
       padding: 8px 12px 8px 24px;
       border-radius: 999px;
       box-shadow: 0 20px 40px rgba(0,0,0,0.3), inset 0 0 0 1px rgba(255,255,255,0.1);
       background: var(--nexus-surface);
       backdrop-filter: blur(40px);
       -webkit-backdrop-filter: blur(40px);
    }
    .tracker-status { display: flex; align-items: center; gap: 12px; }
    .status-dot { width: 8px; height: 8px; border-radius: 50%; background: #3b82f6; box-shadow: 0 0 10px #3b82f6; transition: 0.3s; }
    .status-dot.warning { background: #f59e0b; box-shadow: 0 0 10px #f59e0b; }
    .status-dot.danger { background: #ef4444; box-shadow: 0 0 10px #ef4444; animation: pulseDanger 1.5s infinite; }
    @keyframes pulseDanger { 0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4); } 70% { box-shadow: 0 0 0 8px rgba(239, 68, 68, 0); } 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); } }
    
    .status-text { display: flex; align-items: center; gap: 8px; font-weight: 900; font-size: 0.8rem; }
    .label { color: var(--content-tertiary); letter-spacing: 0.1em; }
    .value { color: var(--content-primary); font-size: 0.95rem; }

    .tracker-divider { width: 1px; height: 24px; background: var(--border-adaptive); }

    .finalize-btn {
       display: flex; align-items: center; gap: 8px;
       padding: 8px 20px; border-radius: 999px;
       background: var(--content-primary); color: var(--bg-main);
       border: none; font-weight: 800; font-size: 0.8rem; cursor: pointer;
       transition: 0.3s; letter-spacing: 0.05em;
    }
    .finalize-btn:hover {
       transform: translateY(-2px);
       box-shadow: 0 10px 20px rgba(0,0,0,0.15);
       opacity: 0.9;
    }
    .finalize-btn mat-icon { font-size: 16px; width: 16px; height: 16px; }

    @media (max-width: 600px) {
       .guest-tracker-pill { top: 20px; width: 90%; max-width: 400px; justify-content: space-between; padding: 12px; }
       .tracker-status { gap: 8px; }
       .label { display: none; }
    }
  `]
})
export class GuestTrackerComponent implements OnInit {
  isGuest$;
  usage = 0;
  Math = Math;

  constructor(private auth: AuthService, private router: Router) {
    this.isGuest$ = this.auth.isGuest$;
  }

  ngOnInit() {
    this.auth.guestUsage$.subscribe((usage: number) => {
      this.usage = usage;
    });
  }

  finalizeIdentity() {
    this.auth.logout();
    this.router.navigate(['/register']);
  }
}
