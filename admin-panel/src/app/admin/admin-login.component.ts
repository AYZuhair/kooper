import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="admin-login-container">
      <div class="glow-sphere"></div>
      <div class="glow-sphere s2"></div>
      <div class="admin-login-card">
        <div class="logo-area">
          <div class="logo-wrapper">
             <img src="/transparent-logo.png" alt="Admin Logo" class="admin-logo-img">
          </div>
          <h2>SYSTEM ACCESS</h2>
          <p>Authorized Personnel Only</p>
        </div>
        
        <form (ngSubmit)="login()" class="login-form">
          <div class="form-group">
            <label>IDENTIFIER</label>
            <input type="text" [(ngModel)]="identifier" name="identifier" placeholder="Admin ID or Email" required autofocus autocomplete="off" />
          </div>
          
          <div class="form-group">
            <label>CREDENTIAL</label>
            <input type="password" [(ngModel)]="password" name="password" placeholder="Passkey" required />
          </div>

          <div class="error-msg" *ngIf="error">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
            {{ error }}
          </div>
          
          <button type="submit" [disabled]="loading" class="login-btn">
            <span *ngIf="!loading">INITIALIZE SESSION</span>
            <span *ngIf="loading" class="spinner"></span>
          </button>
        </form>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      height: 100vh;
      width: 100vw;
      background: #09090b;
      color: #fafafa;
      font-family: 'Inter', -apple-system, sans-serif;
      overflow: hidden;
      position: absolute;
      top: 0; left: 0;
      z-index: 10000; /* Ensure it covers everything if needed, though route should handle it */
    }
    
    .admin-login-container {
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
    }

    .glow-sphere {
      position: absolute;
      width: 600px;
      height: 600px;
      background: radial-gradient(circle, rgba(59,130,246,0.15) 0%, rgba(0,0,0,0) 70%);
      top: -100px;
      left: -100px;
      border-radius: 50%;
      pointer-events: none;
    }
    .glow-sphere.s2 {
      top: auto;
      left: auto;
      bottom: -200px;
      right: -100px;
      background: radial-gradient(circle, rgba(16,185,129,0.15) 0%, rgba(0,0,0,0) 70%);
    }

    .admin-login-card {
      background: rgba(24, 24, 27, 0.4);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 20px;
      padding: 48px 40px;
      width: 100%;
      max-width: 440px;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
      position: relative;
      z-index: 10;
    }

    .logo-area {
      text-align: center;
      margin-bottom: 40px;
    }

    .logo-wrapper {
      margin-bottom: 24px;
      display: flex;
      justify-content: center;
    }
    .admin-logo-img {
      width: 120px;
      height: auto;
      filter: drop-shadow(0 0 15px rgba(59, 130, 246, 0.4));
    }

    .logo-area h2 {
      margin: 0;
      font-size: 1.5rem;
      font-weight: 700;
      letter-spacing: 0.1em;
      color: #fff;
    }

    .logo-area p {
      margin: 8px 0 0 0;
      font-size: 0.85rem;
      color: #a1a1aa;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .form-group {
      margin-bottom: 24px;
    }

    .form-group label {
      display: block;
      margin-bottom: 8px;
      font-size: 0.75rem;
      font-weight: 600;
      color: #a1a1aa;
      letter-spacing: 0.05em;
    }

    .form-group input {
      width: 100%;
      background: rgba(0, 0, 0, 0.3);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 10px;
      padding: 14px 16px;
      color: #fff;
      font-size: 1rem;
      transition: all 0.2s ease;
      box-sizing: border-box;
    }

    .form-group input:focus {
      outline: none;
      border-color: #3b82f6;
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.2);
    }

    .error-msg {
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.2);
      color: #ef4444;
      padding: 12px;
      border-radius: 8px;
      font-size: 0.85rem;
      margin-bottom: 24px;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .login-btn {
      width: 100%;
      background: linear-gradient(135deg, #2563eb, #1d4ed8);
      color: #fff;
      border: none;
      padding: 14px;
      border-radius: 10px;
      font-size: 0.9rem;
      font-weight: 600;
      letter-spacing: 0.1em;
      cursor: pointer;
      display: flex;
      justify-content: center;
      align-items: center;
      transition: all 0.2s ease;
      box-shadow: 0 4px 14px rgba(37, 99, 235, 0.3);
    }

    .login-btn:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 6px 20px rgba(37, 99, 235, 0.4);
    }

    .login-btn:disabled {
      background: rgba(255,255,255,0.1);
      color: rgba(255,255,255,0.3);
      box-shadow: none;
      cursor: not-allowed;
    }

    .spinner {
      display: block;
      width: 20px;
      height: 20px;
      border: 2px solid rgba(255,255,255,0.3);
      border-radius: 50%;
      border-top-color: #fff;
      animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }
  `]
})
export class AdminLoginComponent {
  identifier = '';
  password = '';
  error = '';
  loading = false;
  private readonly serverIp = process.env['NG_APP_SERVER_IP'] || 'localhost';
  private readonly isProd = this.serverIp.includes('onrender.com') || this.serverIp.includes('netlify.app');
  private readonly apiUrl = (this.isProd ? `https://${this.serverIp}` : `http://${this.serverIp}:3000`) + '/api';
  constructor(
    private http: HttpClient,
    private router: Router
  ) {}

  login() {
    if (!this.identifier || !this.password) return;
    this.loading = true;
    this.error = '';

    this.http.post<any>(`${this.apiUrl}/sys-admin/login`, {
      email: this.identifier,
      password: this.password
    }).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.user && (res.user.role === 'admin' || res.user.role === 'staff')) {
          localStorage.setItem('access_token', res.access_token);
          this.router.navigate(['/']);
        } else {
          this.error = 'Access Denied: Insufficient Privileges';
        }
      },
      error: (err) => {
        this.loading = false;
        this.error = 'Authentication Failed: Invalid Credentials';
      }
    });
  }
}
