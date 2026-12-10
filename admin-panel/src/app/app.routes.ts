import { Route } from '@angular/router';
import { AdminGuard } from './admin/admin.guard';

export const appRoutes: Route[] = [
  {
    path: '',
    children: [
      {
        path: 'login',
        loadComponent: () => import('./admin/admin-login.component').then(m => m.AdminLoginComponent),
      },
      {
        path: '',
        canActivate: [AdminGuard],
        loadComponent: () => import('./admin/admin-layout.component').then(m => m.AdminLayoutComponent),
        children: [
          {
            path: '',
            loadComponent: () => import('./admin/dashboard.component').then(m => m.AdminDashboardComponent),
          },
          {
            path: 'users',
            loadComponent: () => import('./admin/users.component').then(m => m.AdminUsersComponent),
          },
          {
            path: 'chats',
            loadComponent: () => import('./admin/chats.component').then(m => m.AdminChatsComponent),
          },
          {
            path: 'audit-logs',
            loadComponent: () => import('./admin/audit-logs.component').then(m => m.AdminAuditLogsComponent),
          },
        ],
      },
    ],
  },
];
