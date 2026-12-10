import { Routes } from '@angular/router';
import { AdminLayoutComponent } from './admin-layout.component';
import { AdminDashboardComponent } from './dashboard.component';
import { AdminUsersComponent } from './users.component';
import { AdminChatsComponent } from './chats.component';
import { AdminAuditLogsComponent } from './audit-logs.component';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AdminLayoutComponent,
    children: [
      { path: '', component: AdminDashboardComponent },
      { path: 'users', component: AdminUsersComponent },
      { path: 'chats', component: AdminChatsComponent },
      { path: 'audit-logs', component: AdminAuditLogsComponent },
    ],
  },
]; 