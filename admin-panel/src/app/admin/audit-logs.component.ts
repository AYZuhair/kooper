import { Component, OnInit } from '@angular/core';
import { AdminApiService } from './admin-api.service';
import { CommonModule, DatePipe, JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-admin-audit-logs',
  template: `
    <h1>Audit Logs</h1>
    <div class="admin-filters">
      <input type="text" placeholder="Search actor..." [(ngModel)]="searchActor" (input)="applyFilters()" />
      <input type="text" placeholder="Search action..." [(ngModel)]="searchAction" (input)="applyFilters()" />
      <input type="date" [(ngModel)]="filterDate" (change)="applyFilters()" />
    </div>
    <div class="admin-actions">
      <button (click)="exportAuditLogs()" [disabled]="exporting">Export CSV</button>
    </div>
    <div *ngIf="loading" class="admin-loading">Loading audit logs...</div>
    <div *ngIf="error" class="admin-error">{{ error }}</div>
    <table *ngIf="!loading && logs.length" class="admin-table">
      <thead>
        <tr>
          <th>Time</th>
          <th>Actor</th>
          <th>Action</th>
          <th>Target</th>
          <th>Details</th>
        </tr>
      </thead>
      <tbody>
        <tr *ngFor="let log of logs">
          <td>{{ log.createdAt | date:'short' }}</td>
          <td>{{ log.actorId }}</td>
          <td>{{ log.action }}</td>
          <td>{{ log.targetId }}</td>
          <td><pre>{{ log.details | json }}</pre></td>
        </tr>
      </tbody>
    </table>
    <div *ngIf="!loading && !logs.length" class="admin-empty">No audit logs found.</div>
    <div class="pagination" *ngIf="!loading && totalLogs > pageSize">
      <button (click)="prevPage()" [disabled]="page === 1">Prev</button>
      <span>Page {{ page }} of {{ totalPages }}</span>
      <button (click)="nextPage()" [disabled]="page === totalPages">Next</button>
    </div>
  `,
  styles: [
    `.admin-filters {
      display: flex;
      gap: 16px;
      margin-bottom: 18px;
      align-items: center;
    }
    .admin-filters input, .admin-filters select {
      padding: 7px 12px;
      border-radius: 6px;
      border: 1px solid #ddd;
      font-size: 1.01rem;
    }
    .pagination {
      margin: 18px 0;
      display: flex;
      gap: 18px;
      align-items: center;
    }
    .pagination button {
      padding: 6px 14px;
      border-radius: 6px;
      border: none;
      background: var(--primary-blue);
      color: #fff;
      font-weight: 600;
      cursor: pointer;
    }
    .pagination button:disabled { background: #eee; color: #aaa; cursor: not-allowed; }
    .admin-table th, .admin-table td { vertical-align: middle; }
    pre { margin: 0; font-size: 0.98em; background: none; border: none; padding: 0; }
    `
  ],
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, JsonPipe]
})
export class AdminAuditLogsComponent implements OnInit {
  logs: any[] = [];
  totalLogs = 0;
  loading = true;
  error = '';
  searchActor = '';
  searchAction = '';
  filterDate = '';
  page = 1;
  pageSize = 10;
  totalPages = 1;
  exporting = false;

  constructor(private adminApi: AdminApiService) {}

  ngOnInit() {
    this.loadLogs();
  }

  loadLogs() {
    this.loading = true;
    this.adminApi.getAuditLogs({
      page: this.page,
      pageSize: this.pageSize,
      actor: this.searchActor,
      action: this.searchAction,
      date: this.filterDate
    }).subscribe({
      next: res => {
        this.logs = res.logs;
        this.totalLogs = res.total;
        this.totalPages = Math.ceil(res.total / this.pageSize) || 1;
        this.loading = false;
      },
      error: err => {
        this.error = 'Failed to load audit logs.';
        this.loading = false;
      }
    });
  }

  applyFilters() {
    this.page = 1;
    this.loadLogs();
  }

  prevPage() {
    if (this.page > 1) {
      this.page--;
      this.loadLogs();
    }
  }
  nextPage() {
    if (this.page < this.totalPages) {
      this.page++;
      this.loadLogs();
    }
  }

  exportAuditLogs() {
    this.exporting = true;
    this.adminApi.exportAuditLogs({
      format: 'csv',
      actor: this.searchActor,
      action: this.searchAction,
      date: this.filterDate
    }).subscribe({
      next: res => {
        const blob = res.body;
        if (!blob) { alert('Export failed.'); this.exporting = false; return; }
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'audit-logs.csv';
        a.click();
        window.URL.revokeObjectURL(url);
        this.exporting = false;
      },
      error: () => {
        alert('Failed to export audit logs.');
        this.exporting = false;
      }
    });
  }
} 