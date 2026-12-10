import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';

@Component({
  selector: 'app-user-detail',
  template: `
    <div class="user-detail-modal">
      <div class="user-detail-header">
        <h2>User Details</h2>
        <button (click)="close.emit()" class="close-btn">&times;</button>
      </div>
      <div *ngIf="user">
        <div><b>ID:</b> {{ user.id }}</div>
        <div><b>Email:</b> {{ user.email }}</div>
        <div><b>Role:</b> {{ user.role }}</div>
        <div><b>Status:</b> {{ user.status || 'active' }}</div>
        <div><b>Created:</b> {{ user.createdAt | date:'short' }}</div>
        <div class="user-detail-actions">
          <button (click)="banUser()" [disabled]="user.status === 'banned'">Ban</button>
          <button (click)="suspendUser()" [disabled]="user.status === 'suspended'">Suspend</button>
          <button (click)="reactivateUser()" [disabled]="user.status === 'active'">Reactivate</button>
          <button *ngIf="user.role === 'user'" (click)="promote.emit('staff')">Promote to Staff</button>
          <button *ngIf="user.role === 'staff'" (click)="promote.emit('admin')">Promote to Admin</button>
          <button *ngIf="user.role === 'admin'" (click)="demote.emit('staff')">Demote to Staff</button>
          <button *ngIf="user.role === 'staff'" (click)="demote.emit('user')">Demote to User</button>
        </div>
      </div>
      <div *ngIf="chats && chats.length">
        <h3>User Chats</h3>
        <ul class="user-chats-list">
          <li *ngFor="let chat of chats">
            <b>{{ chat.createdAt | date:'short' }}</b> - {{ chat.agentNames?.join(', ') }} ({{ chat.messages?.length }} messages)
          </li>
        </ul>
      </div>
      <div *ngIf="chats && !chats.length" class="admin-empty">No chats found for this user.</div>
    </div>
  `,
  styles: [`
    .user-detail-modal {
      background: #fff;
      border-radius: 12px;
      box-shadow: 0 4px 32px 0 rgba(37,99,235,0.13);
      padding: 32px 28px 24px 28px;
      min-width: 340px;
      max-width: 480px;
      position: relative;
    }
    .user-detail-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 18px;
    }
    .close-btn {
      background: none;
      border: none;
      font-size: 2rem;
      color: #888;
      cursor: pointer;
      line-height: 1;
    }
    .user-detail-actions {
      margin: 18px 0 0 0;
      display: flex;
      gap: 12px;
    }
    .user-detail-actions button {
      padding: 7px 18px;
      border-radius: 8px;
      border: none;
      font-size: 1.01rem;
      font-weight: 600;
      cursor: pointer;
      background: var(--primary-blue);
      color: #fff;
      transition: background 0.18s;
    }
    .user-detail-actions button:disabled {
      background: #eee;
      color: #aaa;
      cursor: not-allowed;
    }
    .user-chats-list {
      margin: 18px 0 0 0;
      padding: 0;
      list-style: none;
    }
    .user-chats-list li {
      margin-bottom: 8px;
      font-size: 0.98rem;
    }
    .admin-empty { color: #888; margin: 18px 0; }
  `],
  standalone: true,
  imports: [CommonModule, DatePipe]
})
export class UserDetailComponent {
  @Input() user: any;
  @Input() chats: any[] = [];
  @Output() close = new EventEmitter<void>();
  @Output() ban = new EventEmitter<void>();
  @Output() suspend = new EventEmitter<void>();
  @Output() reactivate = new EventEmitter<void>();
  @Output() promote = new EventEmitter<'staff' | 'admin'>();
  @Output() demote = new EventEmitter<'user' | 'staff'>();

  banUser() { this.ban.emit(); }
  suspendUser() { this.suspend.emit(); }
  reactivateUser() { this.reactivate.emit(); }
} 