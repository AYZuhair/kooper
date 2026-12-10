import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { CommonModule } from '@angular/common';

@Component({
  standalone: true,
  selector: 'app-verify-email',
  imports: [CommonModule],
  template: `
    <div class="verify-email-container">
      <ng-container *ngIf="loading; else resultTpl">
        <div class="verify-spinner"></div>
        <p>Verifying your email...</p>
      </ng-container>
      <ng-template #resultTpl>
        <div *ngIf="verified" class="verify-success">
          <h2>Email Verified!</h2>
          <p>Your email has been verified. You can now log in and enjoy all features.</p>
          <button mat-flat-button color="primary" (click)="goToLogin()">Go to Login</button>
        </div>
        <div *ngIf="!verified" class="verify-error">
          <h2>Verification Failed</h2>
          <p>{{ message }}</p>
          <div *ngIf="canResend">
            <button mat-stroked-button color="primary" (click)="resend()">Resend Verification Email</button>
            <span *ngIf="resendMessage">{{ resendMessage }}</span>
          </div>
        </div>
      </ng-template>
    </div>
  `,
  styles: [
    `
      .verify-email-container {
        max-width: 420px;
        margin: 64px auto;
        padding: 32px 24px;
        background: var(--surface-main);
        border-radius: 16px;
        box-shadow: 0 4px 32px rgba(16,30,54,0.10);
        text-align: center;
      }
      .verify-success h2 {
        color: #10b981;
      }
      .verify-error h2 {
        color: #ef4444;
      }
      .verify-spinner {
        width: 32px;
        height: 32px;
        border: 3px solid #e5e7eb;
        border-top: 3px solid #2563eb;
        border-radius: 50%;
        animation: spin 1s linear infinite;
        margin: 24px auto;
      }
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `
  ]
})
export class VerifyEmailComponent implements OnInit {
  loading = true;
  verified = false;
  message = '';
  canResend = false;
  resendMessage: string | null = null;
  private email: string | null = null;

  constructor(
    private route: ActivatedRoute,
    private auth: AuthService,
    private router: Router
  ) {}

  ngOnInit() {
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!token) {
      this.loading = false;
      this.verified = false;
      this.message = 'No verification token provided.';
      this.canResend = false;
      return;
    }
    this.auth.verifyEmail(token).subscribe({
      next: (res: { verified: boolean; message: string }) => {
        this.loading = false;
        this.verified = res.verified;
        this.message = res.message;
        this.canResend = !res.verified;
      },
      error: () => {
        this.loading = false;
        this.verified = false;
        this.message = 'Verification failed.';
        this.canResend = true;
      }
    });
  }

  resend() {
    if (!this.email) {
      this.resendMessage = 'Please register again.';
      return;
    }
    this.resendMessage = null;
    this.auth.resendVerificationEmail(this.email).subscribe({
      next: (res) => {
        this.resendMessage = res.message;
      },
      error: (err) => {
        this.resendMessage = err?.error?.message || 'Failed to resend email.';
      },
    });
  }

  goToLogin() {
    this.router.navigate(['/login']);
  }
} 