import { Component, OnInit } from '@angular/core';
import { AdminApiService } from './admin-api.service';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-admin-chats',
  template: `
    <h1>Chats</h1>
    <div class="admin-filters">
      <input type="text" placeholder="Search user email..." [(ngModel)]="searchUser" (input)="applyFilters()" />
      <input type="text" placeholder="Search agent..." [(ngModel)]="searchAgent" (input)="applyFilters()" />
      <input type="date" [(ngModel)]="filterDate" (change)="applyFilters()" />
    </div>
    <div class="admin-actions">
      <button (click)="exportChats()" [disabled]="exporting">Export CSV</button>
    </div>
    <div *ngIf="loading" class="admin-loading">Loading chats...</div>
    <div *ngIf="error" class="admin-error">{{ error }}</div>
    <table *ngIf="!loading && chats.length" class="admin-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>User</th>
          <th>Agents</th>
          <th>Messages</th>
          <th>Created</th>
        </tr>
      </thead>
      <tbody>
        <tr *ngFor="let chat of chats">
          <td>{{ chat.id }}</td>
          <td>
            <div *ngFor="let p of chat.participants" class="participant-tag">{{ p.email }}</div>
            <span *ngIf="!chat.participants?.length">No participants</span>
          </td>
          <td>{{ chat.agentNames?.join(', ') }}</td>
          <td>{{ chat.messages?.length }}</td>
          <td>{{ chat.createdAt | date:'short' }}</td>
        </tr>
      </tbody>
    </table>
    <div *ngIf="!loading && !chats.length" class="admin-empty">No chats found.</div>
    <div class="pagination" *ngIf="!loading && totalChats > pageSize">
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
    button { padding: 6px 14px; border-radius: 6px; border: none; background: var(--primary-blue); color: #fff; font-weight: 600; cursor: pointer; }
    `
  ],
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe]
})
export class AdminChatsComponent implements OnInit {
  chats: any[] = [];
  totalChats = 0;
  loading = true;
  error = '';
  searchUser = '';
  searchAgent = '';
  filterDate = '';
  page = 1;
  pageSize = 10;
  totalPages = 1;
  exporting = false;

  constructor(private adminApi: AdminApiService) {}

  ngOnInit() {
    this.loadChats();
  }

  loadChats() {
    this.loading = true;
    this.adminApi.getChats({
      page: this.page,
      pageSize: this.pageSize,
      agent: this.searchAgent,
      date: this.filterDate,
      // userId: to be added if/when user search is by ID
    }).subscribe({
      next: res => {
        this.chats = res.chats;
        this.totalChats = res.total;
        this.totalPages = Math.ceil(res.total / this.pageSize) || 1;
        this.loading = false;
      },
      error: err => {
        this.error = 'Failed to load chats.';
        this.loading = false;
      }
    });
  }

  applyFilters() {
    this.page = 1;
    this.loadChats();
  }

  prevPage() {
    if (this.page > 1) {
      this.page--;
      this.loadChats();
    }
  }
  nextPage() {
    if (this.page < this.totalPages) {
      this.page++;
      this.loadChats();
    }
  }

  exportChats() {
    this.exporting = true;
    this.adminApi.exportChats({
      format: 'csv',
      agent: this.searchAgent,
      date: this.filterDate
    }).subscribe({
      next: res => {
        const blob = res.body;
        if (!blob) { alert('Export failed.'); this.exporting = false; return; }
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'chats.csv';
        a.click();
        window.URL.revokeObjectURL(url);
        this.exporting = false;
      },
      error: () => {
        alert('Failed to export chats.');
        this.exporting = false;
      }
    });
  }
} 