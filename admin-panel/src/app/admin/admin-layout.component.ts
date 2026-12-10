import { Component, OnInit } from '@angular/core';
import { RouterModule, Router } from '@angular/router';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterModule],
  template: `
    <div class="admin-shell">
      <aside class="admin-nav">
        <div class="brand">
          <img src="/transparent-logo.png" alt="Logo" class="brand-logo-img">
          <span class="brand-text">KORP ADMIN</span>
        </div>
        <ul class="nav-links">
          <li>
            <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
              Overview
            </a>
          </li>
          <li>
            <a routerLink="/users" routerLinkActive="active">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
              Identities
            </a>
          </li>
          <li>
            <a routerLink="/chats" routerLinkActive="active">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
              Comms Logs
            </a>
          </li>
          <li>
            <a routerLink="/audit-logs" routerLinkActive="active">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              Activity Matrix
            </a>
          </li>
        </ul>
        <div class="nav-footer">
          <button class="logout-btn" (click)="logout()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
            DISCONNECT
          </button>
        </div>
      </aside>
      <main class="admin-content">
        <div class="top-bar">
          <div class="status-indicator">
            <div class="pulse-dot"></div>
            System Online
          </div>
          <div class="admin-profile">
            <div class="avatar">A</div>
            <div>
              <div class="admin-name">ADMIN COMMAND</div>
              <div class="admin-role">Level 4 Clearance</div>
            </div>
          </div>
        </div>
        <div class="scrollable">
          <router-outlet></router-outlet>
        </div>
      </main>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      height: 100vh;
      width: 100vw;
      background: #09090b;
      color: #fafafa;
      font-family: 'Inter', sans-serif;
      overflow: hidden;
      position: absolute;
      top: 0; left: 0;
      z-index: 9999;
    }

    .admin-shell {
      display: flex;
      height: 100%;
      width: 100%;
      background: radial-gradient(circle at top right, rgba(37, 99, 235, 0.05), transparent 40%),
                  radial-gradient(circle at bottom left, rgba(16, 185, 129, 0.05), transparent 40%);
    }

    .admin-nav {
      width: 260px;
      background: rgba(24, 24, 27, 0.5);
      backdrop-filter: blur(24px);
      -webkit-backdrop-filter: blur(24px);
      border-right: 1px solid rgba(255, 255, 255, 0.05);
      display: flex;
      flex-direction: column;
    }

    .brand {
      padding: 32px 24px;
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .brand-logo-img {
      width: 40px;
      height: auto;
      filter: drop-shadow(0 0 8px rgba(37, 99, 235, 0.3));
    }
    .brand-text {
      font-size: 0.95rem;
      font-weight: 700;
      letter-spacing: 0.15em;
      color: #fff;
    }

    .nav-links {
      list-style: none;
      padding: 0 16px;
      margin: 0;
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .nav-links li a {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 12px 18px;
      color: #a1a1aa;
      text-decoration: none;
      font-size: 0.9rem;
      font-weight: 500;
      border-radius: 10px;
      transition: all 0.2s ease;
      letter-spacing: 0.03em;
    }

    .nav-links li a svg {
      opacity: 0.7;
      transition: opacity 0.2s ease, color 0.2s ease;
    }

    .nav-links li a:hover {
      background: rgba(255, 255, 255, 0.05);
      color: #e4e4e7;
    }

    .nav-links li a.active {
      background: rgba(37, 99, 235, 0.15);
      color: #60a5fa;
      border: 1px solid rgba(59, 130, 246, 0.2);
    }
    .nav-links li a.active svg {
      opacity: 1;
      color: #60a5fa;
    }

    .nav-footer {
      padding: 24px 16px;
      border-top: 1px solid rgba(255, 255, 255, 0.05);
    }

    .logout-btn {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      background: transparent;
      border: 1px solid rgba(239, 68, 68, 0.3);
      color: #fca5a5;
      padding: 12px;
      border-radius: 10px;
      font-size: 0.8rem;
      letter-spacing: 0.1em;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
    }

    .logout-btn:hover {
      background: rgba(239, 68, 68, 0.1);
      color: #fef2f2;
    }

    .admin-content {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
      position: relative;
    }

    .top-bar {
      height: 72px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 40px;
      background: rgba(9, 9, 11, 0.6);
      backdrop-filter: blur(12px);
      z-index: 10;
    }

    .status-indicator {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 0.8rem;
      color: #10b981;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      font-weight: 600;
      background: rgba(16, 185, 129, 0.1);
      padding: 6px 14px;
      border-radius: 20px;
      border: 1px solid rgba(16, 185, 129, 0.2);
    }

    .pulse-dot {
      width: 8px;
      height: 8px;
      background: #10b981;
      border-radius: 50%;
      box-shadow: 0 0 8px #10b981;
      animation: pulse 2s infinite;
    }

    @keyframes pulse {
      0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.4); }
      70% { box-shadow: 0 0 0 6px rgba(16, 185, 129, 0); }
      100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
    }

    .admin-profile {
      display: flex;
      align-items: center;
      gap: 14px;
    }

    .avatar {
      width: 36px;
      height: 36px;
      background: #2563eb;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 1.1rem;
      border: 1px solid rgba(255, 255, 255, 0.2);
    }

    .admin-name {
      font-size: 0.85rem;
      font-weight: 700;
      letter-spacing: 0.05em;
    }

    .admin-role {
      font-size: 0.7rem;
      color: #a1a1aa;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .scrollable {
      flex: 1;
      overflow-y: auto;
      padding: 40px;
      position: relative;
    }

    ::-webkit-scrollbar {
      width: 8px;
      height: 8px;
    }
    ::-webkit-scrollbar-track {
      background: rgba(0,0,0,0.2);
    }
    ::-webkit-scrollbar-thumb {
      background: rgba(255,255,255,0.1);
      border-radius: 4px;
    }
    ::-webkit-scrollbar-thumb:hover {
      background: rgba(255,255,255,0.2);
    }
  `]
})
export class AdminLayoutComponent {
  constructor(private router: Router) {}
  
  logout() {
    localStorage.removeItem('access_token');
    this.router.navigate(['/login']);
  }
}