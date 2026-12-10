import { Component, OnInit } from '@angular/core';
import { AdminApiService } from './admin-api.service';
import { CommonModule, DatePipe } from '@angular/common';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, DatePipe],
  template: `
    <h1>Admin Dashboard</h1>
    <div *ngIf="loading" class="admin-loading">Loading dashboard...</div>
    <div *ngIf="error" class="admin-error">{{ error }}</div>
    <div *ngIf="!loading">
      <div class="dashboard-stats">
        <div class="dashboard-stat">
          <div class="stat-label">Total Users</div>
          <div class="stat-value">{{ userCount }}</div>
        </div>
        <div class="dashboard-stat">
          <div class="stat-label">Total Chats</div>
          <div class="stat-value">{{ chatCount }}</div>
        </div>
      </div>
      <div class="dashboard-section">
        <h2>Recent Admin Activity</h2>
        <ul class="dashboard-activity">
          <li *ngFor="let log of recentLogs">
            <span class="activity-time">{{ log.createdAt | date:'short' }}</span>
            <span class="activity-actor">{{ log.actorId }}</span>
            <span class="activity-action">{{ log.action }}</span>
            <span class="activity-target">{{ log.targetId }}</span>
          </li>
        </ul>
        <div *ngIf="!recentLogs.length" class="admin-empty">No recent activity.</div>
      </div>
    </div>
  `,
  styles: [`
    .dashboard-stats {
      display: flex;
      gap: 32px;
      margin-bottom: 32px;
    }
    .dashboard-stat {
      background: var(--surface-alt);
      border-radius: 12px;
      padding: 24px 36px;
      min-width: 160px;
      text-align: center;
      box-shadow: 0 2px 8px 0 rgba(37, 99, 235, 0.06);
    }
    .stat-label {
      font-size: 1.08rem;
      color: var(--text-secondary-light);
      margin-bottom: 8px;
    }
    .stat-value {
      font-size: 2.1rem;
      font-weight: 800;
      color: var(--primary-blue);
    }
    .dashboard-section {
      margin-top: 32px;
    }
    .dashboard-activity {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    .dashboard-activity li {
      display: flex;
      gap: 18px;
      padding: 8px 0;
      border-bottom: 1px solid #eee;
      font-size: 1.01rem;
    }
    .activity-time { color: #888; min-width: 90px; }
    .activity-actor { color: var(--primary-blue); font-weight: 600; }
    .activity-action { color: #333; }
    .activity-target { color: #666; }
    .admin-loading, .admin-error, .admin-empty {
      margin: 32px 0;
      color: var(--primary-blue);
      font-size: 1.13rem;
    }
    .admin-error { color: #b00020; }
    .admin-empty { color: #888; }
  `]
})
export class AdminDashboardComponent implements OnInit {
  userCount = 0;
  chatCount = 0;
  recentLogs: any[] = [];
  loading = true;
  error = '';

  constructor(private adminApi: AdminApiService) {}

  ngOnInit() {
    this.loading = true;
    Promise.all([
      this.adminApi.getUsers().toPromise(),
      this.adminApi.getChats().toPromise(),
      this.adminApi.getAuditLogs().toPromise(),
    ]).then(([usersRes, chatsRes, logsRes]) => {
      this.userCount = usersRes.total || usersRes.users.length;
      this.chatCount = chatsRes.total || chatsRes.chats.length;
      this.recentLogs = logsRes.logs.slice(0, 8);
      this.loading = false;
    }).catch(() => {
      this.error = 'Failed to load dashboard data.';
      this.loading = false;
    });
  }
} 