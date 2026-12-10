import { Component, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from './admin-api.service';
import { UserDetailComponent } from './user-detail.component';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, UserDetailComponent],
  template: `
    <div class="admin-page-header">
      <div>
        <h1 class="page-title">Identity Access Management</h1>
        <p class="page-subtitle">Manage user identities, privileges, and system access.</p>
      </div>
      <div class="header-actions">
        <button class="sys-btn secondary" (click)="exportUsers()" [disabled]="exporting">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
          EXPORT DATA
        </button>
        <button class="sys-btn primary" (click)="openAddModal()">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          ADD IDENTITY
        </button>
      </div>
    </div>

    <div class="sys-card">
      <div class="filters-bar">
        <div class="search-box">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <input type="text" placeholder="Search by email..." [(ngModel)]="searchEmail" (input)="applyFilters()" />
        </div>
        <div class="filter-group">
          <select [(ngModel)]="filterRole" (change)="applyFilters()">
            <option value="">All Roles</option>
            <option value="admin">Admin</option>
            <option value="staff">Staff</option>
            <option value="user">User</option>
          </select>
          <select [(ngModel)]="filterStatus" (change)="applyFilters()">
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="banned">Banned</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
      </div>

      <div class="table-container">
        <div *ngIf="loading" class="loading-state">
          <div class="spinner"></div>
          Loading Matrix...
        </div>

        <table *ngIf="!loading && users.length > 0" class="sys-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>IDENTIFIER (EMAIL)</th>
              <th>ROLE</th>
              <th>STATUS</th>
              <th>VERIFIED</th>
              <th>CREATED</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let user of users">
              <td class="id-col">{{ user.id.slice(0, 8) }}...</td>
              <td>
                <div class="user-email">{{ user.email }}</div>
                <div class="user-name">{{ user.username || user.name || 'N/A' }}</div>
              </td>
              <td>
                <span class="badge role-{{ user.role }}">{{ user.role | uppercase }}</span>
              </td>
              <td>
                <span class="badge stat-{{ user.status || 'active' }}">{{ (user.status || 'active') | uppercase }}</span>
              </td>
              <td>
                <span class="verify-badge" [class.verified]="user.emailVerified">
                  {{ user.emailVerified ? 'VERIFIED' : 'PENDING' }}
                </span>
              </td>
              <td class="date-col">{{ user.createdAt | date:'MMM d, y, HH:mm' }}</td>
              <td>
                <div class="action-menu">
                  <button class="icon-btn" title="View" (click)="viewUser(user)">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                  </button>
                  <button class="icon-btn" title="Edit" (click)="openEditModal(user)">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                  </button>
                  <button class="icon-btn danger" title="Delete" (click)="deleteUser(user)">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                  </button>
                  <button *ngIf="!user.emailVerified" class="icon-btn success" title="Verify Bypass" (click)="verifyUser(user)">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <div *ngIf="!loading && users.length === 0" class="empty-state">
          No records found matching criteria.
        </div>
      </div>

      <div class="pagination" *ngIf="!loading && totalPages > 1">
        <button class="sys-btn icon-only" (click)="prevPage()" [disabled]="page === 1">
           <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"></polyline></svg>
        </button>
        <span class="page-info">PAGE {{ page }} OF {{ totalPages }}</span>
        <button class="sys-btn icon-only" (click)="nextPage()" [disabled]="page === totalPages">
           <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg>
        </button>
      </div>
    </div>

    <!-- Modals -->
    <div class="modal-backdrop" *ngIf="showModal" (click)="closeModal()">
      <div class="modal-content" (click)="$event.stopPropagation()">
        <h2 class="modal-title">{{ modalMode === 'add' ? 'INITIALIZE NEW IDENTITY' : 'MODIFY IDENTITY' }}</h2>
        <form (ngSubmit)="submitModal()" class="sys-form">
          <div class="form-row">
            <div class="form-group">
              <label>EMAIL IDENTIFIER</label>
              <input type="email" [(ngModel)]="modalData.email" name="email" required />
            </div>
            <div class="form-group">
              <label>USERNAME</label>
              <input type="text" [(ngModel)]="modalData.username" name="username" required />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>ROLE ASSIGNMENT</label>
              <select [(ngModel)]="modalData.role" name="role">
                <option value="user">User</option>
                <option value="staff">Staff</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div class="form-group" *ngIf="modalMode === 'add'">
              <label>PASSKEY</label>
              <input type="password" [(ngModel)]="modalData.password" name="password" required />
            </div>
          </div>
          <div class="form-row" *ngIf="modalMode === 'edit'">
            <div class="form-group">
              <label>STATUS</label>
              <select [(ngModel)]="modalData.status" name="status">
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="banned">Banned</option>
              </select>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="sys-btn ghost" (click)="closeModal()">CANCEL</button>
            <button type="submit" class="sys-btn primary" [disabled]="saving">
              {{ saving ? 'PROCESSING...' : (modalMode === 'add' ? 'CREATE' : 'UPDATE') }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <div class="modal-backdrop" *ngIf="showDetail" (click)="closeDetail()">
      <div class="modal-content large" (click)="$event.stopPropagation()">
        <app-user-detail
          [user]="selectedUser"
          [chats]="userChats"
          (close)="closeDetail()"
        ></app-user-detail>
      </div>
    </div>
  `,
  styles: [`
    /* Core Typography & Spacing */
    .admin-page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-bottom: 32px;
    }
    .page-title {
      font-size: 1.6rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      margin: 0 0 8px 0;
      color: #fff;
    }
    .page-subtitle {
      font-size: 0.9rem;
      color: #a1a1aa;
      margin: 0;
    }
    .header-actions {
      display: flex;
      gap: 12px;
    }

    /* Buttons */
    .sys-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 10px 16px;
      border-radius: 8px;
      font-size: 0.8rem;
      font-weight: 600;
      letter-spacing: 0.1em;
      cursor: pointer;
      border: 1px solid transparent;
      transition: all 0.2s ease;
    }
    .sys-btn.primary {
      background: #2563eb;
      color: #fff;
    }
    .sys-btn.primary:hover {
      background: #1d4ed8;
      box-shadow: 0 0 12px rgba(37,99,235,0.4);
    }
    .sys-btn.secondary {
      background: rgba(255,255,255,0.05);
      border-color: rgba(255,255,255,0.1);
      color: #e4e4e7;
    }
    .sys-btn.secondary:hover {
      background: rgba(255,255,255,0.1);
    }
    .sys-btn.ghost {
      background: transparent;
      color: #a1a1aa;
    }
    .sys-btn.ghost:hover {
      color: #fff;
    }
    .sys-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .sys-btn.icon-only {
      padding: 8px;
    }

    /* Card & Surace */
    .sys-card {
      background: rgba(24, 24, 27, 0.4);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid rgba(255, 255, 255, 0.05);
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    /* Filters */
    .filters-bar {
      padding: 20px 24px;
      border-bottom: 1px solid rgba(255,255,255,0.05);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 20px;
    }
    .search-box {
      display: flex;
      align-items: center;
      gap: 12px;
      background: rgba(0,0,0,0.2);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 8px;
      padding: 8px 16px;
      flex: 1;
      max-width: 400px;
    }
    .search-box svg { color: #a1a1aa; }
    .search-box input {
      background: transparent;
      border: none;
      color: #fff;
      font-size: 0.9rem;
      width: 100%;
      outline: none;
    }
    .filter-group {
      display: flex;
      gap: 12px;
    }
    .filter-group select {
      background: rgba(0,0,0,0.2);
      border: 1px solid rgba(255,255,255,0.1);
      color: #e4e4e7;
      padding: 8px 16px;
      border-radius: 8px;
      font-size: 0.85rem;
      outline: none;
    }

    /* Table */
    .table-container {
      width: 100%;
      overflow-x: auto;
    }
    .sys-table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
    }
    .sys-table th {
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.1em;
      color: #a1a1aa;
      padding: 16px 24px;
      border-bottom: 1px solid rgba(255,255,255,0.05);
      background: rgba(0,0,0,0.1);
    }
    .sys-table td {
      padding: 16px 24px;
      border-bottom: 1px solid rgba(255,255,255,0.03);
      font-size: 0.9rem;
      vertical-align: middle;
    }
    .sys-table tr:hover td {
      background: rgba(255,255,255,0.02);
    }
    .id-col {
      color: #71717a;
      font-family: monospace;
      font-size: 0.85rem;
    }
    .user-email {
      font-weight: 500;
      color: #e4e4e7;
    }
    .user-name {
      font-size: 0.75rem;
      color: #a1a1aa;
      margin-top: 2px;
    }
    .date-col {
      color: #a1a1aa;
      font-size: 0.85rem;
    }

    /* Badges */
    .badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 20px;
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.05em;
    }
    .role-admin { background: rgba(59,130,246,0.1); color: #60a5fa; border: 1px solid rgba(59,130,246,0.2); }
    .role-staff { background: rgba(168,85,247,0.1); color: #c084fc; border: 1px solid rgba(168,85,247,0.2); }
    .role-user { background: rgba(255,255,255,0.05); color: #a1a1aa; border: 1px solid rgba(255,255,255,0.1); }
    
    .stat-active { color: #10b981; }
    .stat-banned { color: #ef4444; }
    .stat-suspended { color: #f59e0b; }

    .verify-badge {
      font-size: 0.7rem;
      font-weight: 600;
      color: #f59e0b;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .verify-badge::before { content: ''; display: block; width: 6px; height: 6px; border-radius: 50%; background: #f59e0b; }
    .verify-badge.verified { color: #10b981; }
    .verify-badge.verified::before { background: #10b981; }

    /* Action Icons */
    .action-menu {
      display: flex;
      gap: 8px;
    }
    .icon-btn {
      background: transparent;
      border: none;
      color: #a1a1aa;
      cursor: pointer;
      padding: 6px;
      border-radius: 6px;
      transition: all 0.2s;
    }
    .icon-btn:hover { background: rgba(255,255,255,0.1); color: #fff; }
    .icon-btn.danger:hover { background: rgba(239,68,68,0.1); color: #ef4444; }
    .icon-btn.success:hover { background: rgba(16,185,129,0.1); color: #10b981; }

    /* Pagination */
    .pagination {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 16px;
      padding: 16px 24px;
      border-top: 1px solid rgba(255,255,255,0.05);
    }
    .page-info {
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.1em;
      color: #a1a1aa;
    }

    /* Loading / Empty */
    .loading-state, .empty-state {
      padding: 60px;
      text-align: center;
      color: #a1a1aa;
      font-size: 0.9rem;
      letter-spacing: 0.05em;
    }
    .spinner {
      margin: 0 auto 16px;
      width: 24px; height: 24px;
      border: 3px solid rgba(255,255,255,0.1); border-top-color: #3b82f6; border-radius: 50%;
      animation: spin 1s linear infinite;
    }

    /* Modals */
    .modal-backdrop {
      position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
      background: rgba(0,0,0,0.6); backdrop-filter: blur(8px);
      z-index: 99999; display: flex; align-items: center; justify-content: center;
    }
    .modal-content {
      background: #18181b; border: 1px solid rgba(255,255,255,0.1); border-radius: 16px;
      padding: 32px; width: 100%; max-width: 500px;
      box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5);
    }
    .modal-content.large { max-width: 800px; }
    .modal-title { font-size: 1.2rem; font-weight: 700; color: #fff; margin: 0 0 24px 0; letter-spacing: 0.05em; }
    .sys-form .form-row { display: flex; gap: 16px; margin-bottom: 20px; }
    .sys-form .form-group { flex: 1; }
    .sys-form label { display: block; font-size: 0.7rem; font-weight: 600; color: #a1a1aa; margin-bottom: 8px; letter-spacing: 0.05em; }
    .sys-form input, .sys-form select {
      width: 100%; padding: 10px 14px; border-radius: 8px; background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1);
      color: #fff; font-size: 0.95rem; box-sizing: border-box; outline: none; transition: border-color 0.2s;
    }
    .sys-form input:focus, .sys-form select:focus { border-color: #3b82f6; }
    .modal-actions { display: flex; justify-content: flex-end; gap: 12px; margin-top: 32px; }

    @keyframes spin { to { transform: rotate(360deg); } }
  `]
})
export class AdminUsersComponent implements OnInit {
  users: any[] = [];
  totalUsers = 0;
  loading = true;
  error = '';
  
  // Viewing Detail State
  showDetail = false;
  selectedUser: any = null;
  userChats: any[] = [];

  // Add/Edit Modal State
  showModal = false;
  modalMode: 'add' | 'edit' = 'add';
  modalData: any = {};
  saving = false;

  // Filters / Pagination
  searchEmail = '';
  filterRole = '';
  filterStatus = '';
  page = 1;
  pageSize = 10;
  totalPages = 1;
  exporting = false;

  constructor(private adminApi: AdminApiService) {}

  ngOnInit() {
    this.loadUsers();
  }

  loadUsers() {
    this.loading = true;
    this.adminApi.getUsers({
      page: this.page,
      pageSize: this.pageSize,
      search: this.searchEmail,
      role: this.filterRole,
      status: this.filterStatus
    }).subscribe({
      next: res => {
        this.users = res.users;
        this.totalUsers = res.total;
        this.totalPages = Math.ceil(res.total / this.pageSize) || 1;
        this.loading = false;
      },
      error: err => {
        this.error = 'Failed to load users.';
        this.loading = false;
      }
    });
  }

  applyFilters() {
    this.page = 1;
    this.loadUsers();
  }

  prevPage() { if (this.page > 1) { this.page--; this.loadUsers(); } }
  nextPage() { if (this.page < this.totalPages) { this.page++; this.loadUsers(); } }

  // Modal logic Add/Edit
  openAddModal() {
    this.modalMode = 'add';
    this.modalData = { email: '', username: '', role: 'user', password: '' };
    this.showModal = true;
  }

  openEditModal(user: any) {
    this.modalMode = 'edit';
    this.modalData = { id: user.id, email: user.email, username: user.username, role: user.role, status: user.status || 'active' };
    this.showModal = true;
  }

  closeModal() {
    this.showModal = false;
    this.modalData = {};
  }

  submitModal() {
    this.saving = true;
    if (this.modalMode === 'add') {
      this.adminApi.addUser(this.modalData).subscribe({
        next: () => { this.saving = false; this.closeModal(); this.loadUsers(); },
        error: () => { alert('Failed to create identity'); this.saving = false; }
      });
    } else {
      const payload = { ...this.modalData };
      delete payload.id;
      this.adminApi.updateUser(this.modalData.id, payload).subscribe({
        next: () => { this.saving = false; this.closeModal(); this.loadUsers(); },
        error: () => { alert('Failed to modify identity'); this.saving = false; }
      });
    }
  }

  // Delete User
  deleteUser(user: any) {
    if (!confirm(`CRITICAL: Are you sure you want to permanently purge identity ${user.email}? This cannot be undone.`)) return;
    this.adminApi.deleteUser(user.id).subscribe({
      next: () => this.loadUsers(),
      error: () => alert('Failed to purge identity.')
    });
  }

  // Verify User
  verifyUser(user: any) {
    if (!confirm(`Bypass verification protocol for ${user.email}?`)) return;
    this.adminApi.verifyUser(user.id).subscribe({
      next: () => { user.emailVerified = true; this.loadUsers(); },
      error: () => alert('Failed to verify identity.')
    });
  }

  // View User Logic
  viewUser(user: any) {
    this.selectedUser = null;
    this.showDetail = true;
    this.adminApi.getUserById(user.id).subscribe({
      next: u => { this.selectedUser = u; },
      error: () => { this.selectedUser = user; }
    });
    this.adminApi.getChats({ userId: user.id, page: 1, pageSize: 100 }).subscribe({
      next: res => { this.userChats = res.chats || []; },
      error: () => { this.userChats = []; }
    });
  }

  closeDetail() {
    this.showDetail = false;
    this.selectedUser = null;
    this.userChats = [];
  }

  exportUsers() {
    this.exporting = true;
    this.adminApi.exportUsers({
      format: 'csv',
      search: this.searchEmail,
      role: this.filterRole,
      status: this.filterStatus
    }).subscribe({
      next: res => {
        const blob = res.body;
        if (!blob) { alert('Export failed.'); this.exporting = false; return; }
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'identities.csv';
        a.click();
        window.URL.revokeObjectURL(url);
        this.exporting = false;
      },
      error: () => { alert('Failed to export data.'); this.exporting = false; }
    });
  }
}