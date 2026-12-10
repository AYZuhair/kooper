import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ADMIN_ROUTES } from './admin.routes';
import {
  AdminDashboardComponent,
  AdminUsersComponent,
  AdminChatsComponent,
  AdminAuditLogsComponent,
} from './index';
import { UserDetailComponent } from './user-detail.component';

@NgModule({
  imports: [
    CommonModule,
    RouterModule.forChild(ADMIN_ROUTES),
    AdminDashboardComponent,
    AdminUsersComponent,
    AdminChatsComponent,
    AdminAuditLogsComponent,
    UserDetailComponent,
  ],
})
export class AdminModule {} 