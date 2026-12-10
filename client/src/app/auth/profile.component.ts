import {
  Component,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  TemplateRef,
  OnInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule,
  FormsModule,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { AuthService, UserProfile } from '../services/auth.service';
import { MatIconModule } from '@angular/material/icon';
import { I18nService } from '../services/i18n.service';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import {
  MatDialog,
  MatDialogModule,
} from '@angular/material/dialog';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatFormFieldModule } from '@angular/material/form-field';

@Component({
  selector: 'app-profile-sidebar',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MatButtonModule,
    MatInputModule,
    MatIconModule,
    MatSlideToggleModule,
    MatDialogModule,
    MatSnackBarModule,
    MatFormFieldModule,
  ],
  animations: [
    trigger('sidebarSlideIn', [
      transition(':enter', [
        style({ transform: 'translateX(100%)', opacity: 0 }),
        animate('400ms cubic-bezier(0.16, 1, 0.3, 1)', style({ transform: 'translateX(0)', opacity: 1 }))
      ]),
      transition(':leave', [
        animate('300ms cubic-bezier(0.16, 1, 0.3, 1)', style({ transform: 'translateX(100%)', opacity: 0 }))
      ])
    ]),
    trigger('staggerEntry', [
      transition(':enter', [
        query('.settings-group, .profile-hero', [
          style({ opacity: 0, transform: 'translateY(15px)' }),
          stagger(60, [
            animate('400ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
          ])
        ], { optional: true })
      ])
    ])
  ],
  template: `
    <div
      *ngIf="open"
      class="profile-sidebar-wrapper"
      [@sidebarSlideIn]
      [attr.dir]="i18n.dir"
      [attr.lang]="i18n.lang"
    >
      <div class="sidebar-header-nexus">
        <div class="header-content">
          <mat-icon>person</mat-icon>
          <h3>{{ i18n.t('profileSettings') }}</h3>
        </div>
        <button class="close-trigger" (click)="close.emit()">
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <div class="sidebar-scroll custom-scrollbar" [@staggerEntry]>
        
        <!-- HERO SECTION: AVATAR -->
        <div class="profile-hero">
           <div class="avatar-nexus-orb" [class.loading]="loadingProfile">
              <img [src]="profilePicUrl || defaultPic" alt="Avatar">
              <label class="nexus-upload-pulse">
                 <input type="file" accept="image/*" (change)="onFileSelected($event)" hidden>
                 <mat-icon>photo_camera</mat-icon>
              </label>
           </div>
           <div class="hero-info">
              <h2>{{ currentUser?.name }}</h2>
              <span>{{ '@' + (currentUser?.username || 'user') }}</span>
           </div>
        </div>

        <!-- IDENTITY GROUP -->
        <div class="settings-group">
           <div class="group-label">Identity & Access</div>
           
           <div class="settings-item">
              <div class="item-label">
                 <label>Display Name</label>
                 <span>How others see you</span>
              </div>
              <div class="item-action">
                 <input [(ngModel)]="localProfile.name" class="nexus-input" placeholder="Full Name">
              </div>
           </div>

           <div class="settings-item">
              <div class="item-label">
                 <label>Username</label>
                 <span>Your unique identity</span>
              </div>
              <div class="item-action">
                 <input [(ngModel)]="localProfile.username" class="nexus-input" placeholder="username">
              </div>
           </div>

           <div class="settings-item">
              <div class="item-label">
                 <label>Email Address</label>
                 <span>Primary communication link</span>
              </div>
              <div class="item-action">
                 <span class="read-only-val">{{ currentUser?.email }}</span>
              </div>
           </div>

           <div class="settings-item">
              <div class="item-label">
                 <label>Phone Number</label>
                 <span>Mobile verification link</span>
              </div>
              <div class="item-action">
                 <input [(ngModel)]="localProfile.phone" class="nexus-input" placeholder="+1 ...">
              </div>
           </div>

           <div class="update-pulse-btn-wrapper">
              <button class="nexus-update-btn" (click)="onSubmitProfile()" [disabled]="loadingProfile">
                 <mat-icon *ngIf="!loadingProfile">check_circle</mat-icon>
                 <span *ngIf="loadingProfile" class="btn-spinner"></span>
                 Sync Profile Changes
              </button>
           </div>
        </div>

        <!-- SECURITY GROUP -->
        <div class="settings-group">
           <div class="group-label">Security Protocol</div>

           <div class="settings-item">
              <div class="item-label">
                 <label>Change Password</label>
                 <span>Update your secure access key</span>
              </div>
              <div class="item-action">
                 <button class="mini-trigger" (click)="togglePasswordForm()">Manage</button>
              </div>
           </div>

           <div *ngIf="showPasswordForm" class="embedded-form-nexus" [@staggerEntry]>
              <input type="password" [(ngModel)]="passwords.current" class="nexus-input" placeholder="Current Password">
              <input type="password" [(ngModel)]="passwords.new" class="nexus-input" placeholder="New Password">
              <button class="nexus-sub-btn" (click)="onSubmitPassword()" [disabled]="loadingPassword">Update Passkey</button>
           </div>

           <div class="settings-item">
              <div class="item-label">
                 <label>Two-Factor Auth (2FA)</label>
                 <span>Multilayer security check</span>
              </div>
              <div class="item-action">
                 <mat-slide-toggle [(ngModel)]="twoFactorEnabled" (change)="onToggle2FA($event)"></mat-slide-toggle>
              </div>
           </div>

           <div class="settings-item">
              <div class="item-label">
                 <label>Active Sessions</label>
                 <span>Manage logged-in devices</span>
              </div>
              <div class="item-action">
                 <button class="mini-trigger danger" (click)="onLogoutAllDevices()">Logout All</button>
              </div>
           </div>
        </div>

        <!-- FRIENDS GROUP -->
        <div class="settings-group">
           <div class="group-label">Intelligence Network</div>
           
           <div class="settings-item">
              <div class="item-label">
                 <label>Add Connection</label>
                 <span>Synch with another identity</span>
              </div>
              <div class="item-action">
                 <div class="nexus-compact-add">
                    <input [(ngModel)]="newFriendUsername" class="nexus-input small" placeholder="username">
                    <button class="icon-add-btn" (click)="onAddFriend()"><mat-icon>add</mat-icon></button>
                 </div>
              </div>
           </div>

           <div class="friends-nexus-list" *ngIf="friends.length > 0">
              <div *ngFor="let friend of friends" class="friend-nexus-tile">
                 <div class="friend-info">
                    <div class="friend-orb">{{ friend.name.charAt(0) }}</div>
                    <div class="friend-text">
                       <span class="fn">{{ friend.name }}</span>
                       <span class="fu">&#64;{{ friend.username }}</span>
                    </div>
                 </div>
                 <button class="friend-nuke" (click)="onRemoveFriend(friend.username)"><mat-icon>delete_outline</mat-icon></button>
              </div>
           </div>
        </div>

        <!-- DANGER ZONE -->
        <div class="settings-group danger">
           <div class="group-label">Termination</div>
           <div class="settings-item danger">
              <div class="item-label">
                 <label>Account Deletion</label>
                 <span>Permanently purge all data</span>
              </div>
              <div class="item-action">
                 <button class="nuke-btn" (click)="openDeleteDialog()">Self-Destruct</button>
              </div>
           </div>
        </div>

        <div class="sidebar-spacer"></div>
      </div>
    </div>

    <!-- Delete Dialog Template -->
    <ng-template #deleteDialog>
       <div class="nexus-dialog">
          <h3>Confirm Termination</h3>
          <p>This action is irreversible. All data linked to your identity will be permanently purged.</p>
          <input type="password" [(ngModel)]="deleteConfirmPassword" class="nexus-input" placeholder="Password to confirm">
          <div class="dialog-actions">
             <button class="dialog-btn" mat-dialog-close>Cancel</button>
             <button class="dialog-btn nuke" (click)="confirmDeleteAccount()">Terminate Account</button>
          </div>
       </div>
    </ng-template>
  `,
  styles: [`
    .profile-sidebar-wrapper {
      position: fixed; top: 0; right: 0; bottom: 0; width: 25vw;
      min-width: 380px; max-width: 450px; z-index: 2100;
      display: flex; flex-direction: column; overflow: hidden;
      background: rgba(255, 255, 255, 0.95); backdrop-filter: var(--blur-heavy) saturate(1.8);
      border-left: 1px solid rgba(0,0,0,0.1);
      box-shadow: -20px 0 80px rgba(0,0,0,0.15);
      background-image: 
        radial-gradient(at 0% 0%, rgba(59, 130, 246, 0.05) 0px, transparent 50%),
        radial-gradient(at 100% 100%, rgba(139, 92, 246, 0.05) 0px, transparent 50%);
    }
    body.dark .profile-sidebar-wrapper {
      background: rgba(15, 23, 42, 0.96); border-color: rgba(255, 255, 255, 0.1);
    }

    .sidebar-header-nexus {
      padding: 24px 28px; display: flex; align-items: center; justify-content: space-between;
      border-bottom: 1px solid rgba(0,0,0,0.05);
    }
    body.dark .sidebar-header-nexus { border-color: rgba(255,255,255,0.05); }
    .header-content { display: flex; align-items: center; gap: 14px; color: #3b82f6; }
    body.dark .header-content { color: white; }
    .header-content h3 { margin: 0; font-weight: 800; font-size: 1.2rem; }
    .header-content mat-icon { font-size: 24px; width: 24px; height: 24px; }
    .close-trigger { background: none; border: none; cursor: pointer; color: #94a3b8; transition: 0.2s; }
    .close-trigger:hover { color: #3b82f6; transform: rotate(90deg); }

    .sidebar-scroll { flex: 1; overflow-y: auto; padding: 24px 28px; display: flex; flex-direction: column; gap: 28px; }
    .sidebar-spacer { height: 40px; }

    /* Hero Section */
    .profile-hero { display: flex; flex-direction: column; align-items: center; gap: 16px; text-align: center; margin-bottom: 8px; }
    .avatar-nexus-orb {
      position: relative; width: 110px; height: 110px; border-radius: 50%;
      padding: 4px; background: linear-gradient(135deg, #3b82f6, #8b5cf6);
      box-shadow: 0 10px 30px rgba(59,130,246,0.3);
    }
    .avatar-nexus-orb img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 3px solid white; }
    body.dark .avatar-nexus-orb img { border-color: #1e293b; }
    
    .nexus-upload-pulse {
      position: absolute; bottom: 0; right: 0; width: 34px; height: 34px;
      background: white; border-radius: 50%; display: flex; align-items: center; justify-content: center;
      box-shadow: 0 4px 12px rgba(0,0,0,0.1); cursor: pointer; transition: 0.3s;
    }
    body.dark .nexus-upload-pulse { background: #3b82f6; color: white; }
    .nexus-upload-pulse:hover { transform: scale(1.1) rotate(15deg); background: #3b82f6; color: white; }
    
    .hero-info h2 { margin: 0; font-size: 1.4rem; font-weight: 900; color: #0f172a; }
    .hero-info span { font-size: 0.9rem; font-weight: 700; color: #3b82f6; }
    body.dark .hero-info h2 { color: white; }

    /* Settings Group */
    .settings-group { display: flex; flex-direction: column; gap: 10px; }
    .group-label { font-size: 0.75rem; font-weight: 900; text-transform: uppercase; color: #94a3b8; letter-spacing: 0.1em; padding-left: 12px; }
    
    .settings-item {
      display: flex; align-items: center; justify-content: space-between;
      padding: 16px 20px; border-radius: 16px;
      background: rgba(255,255,255,0.7); border: 1px solid rgba(0,0,0,0.08);
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    }
    body.dark .settings-item { background: rgba(255,255,255,0.04); border-color: rgba(255,255,255,0.05); }
    .settings-item:hover { background: white; border-color: #3b82f6; transform: translateY(-2px); }
    body.dark .settings-item:hover { background: rgba(255,255,255,0.08); }

    .item-label { display: flex; flex-direction: column; }
    .item-label label { font-weight: 800; font-size: 0.9rem; color: #1e293b; }
    .item-label span { font-size: 0.7rem; color: #64748b; font-weight: 600; }
    body.dark .item-label label { color: white; }

    .nexus-input {
      background: rgba(0,0,0,0.05); border: 1px solid transparent;
      padding: 8px 12px; border-radius: 10px; font-weight: 700; font-size: 0.85rem;
      width: 140px; transition: 0.2s; color: #1e293b; outline: none;
    }
    body.dark .nexus-input { background: rgba(255,255,255,0.06); color: white; }
    .nexus-input:focus { background: white; border-color: #3b82f6; box-shadow: 0 0 0 4px rgba(59,130,246,0.1); width: 180px; }
    body.dark .nexus-input:focus { background: rgba(255,255,255,0.12); }
    .nexus-input.small { width: 100px; }
    .nexus-input.small:focus { width: 130px; }
    
    .read-only-val { font-size: 0.85rem; font-weight: 700; color: #64748b; }

    /* Buttons */
    .nexus-update-btn {
      width: 100%; padding: 14px; border-radius: 14px; border: none;
      background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white;
      font-weight: 900; display: flex; align-items: center; justify-content: center; gap: 10px;
      cursor: pointer; transition: 0.3s; box-shadow: 0 8px 20px rgba(59,130,246,0.25);
    }
    .nexus-update-btn:hover:not(:disabled) { transform: translateY(-3px); box-shadow: 0 12px 30px rgba(59,130,246,0.4); }
    .nexus-update-btn:disabled { opacity: 0.6; cursor: not-allowed; }

    .mini-trigger {
      padding: 6px 14px; border-radius: 8px; border: 1px solid #e2e8f0; background: white;
      font-weight: 800; font-size: 0.75rem; color: #3b82f6; cursor: pointer; transition: 0.2s;
    }
    .mini-trigger:hover { border-color: #3b82f6; background: #f8fafc; }
    .mini-trigger.danger { color: #ef4444; border-color: #fee2e2; }
    .mini-trigger.danger:hover { background: #ef4444; color: white; }

    .icon-add-btn {
       width: 34px; height: 34px; border-radius: 8px; border: none;
       background: #3b82f6; color: white; display: flex; align-items: center; justify-content: center;
       cursor: pointer; transition: 0.2s;
    }
    .icon-add-btn:hover { background: #2563eb; transform: scale(1.05); }

    .nexus-compact-add { display: flex; gap: 8px; align-items: center; }

    /* Friends List */
    .friends-nexus-list { display: flex; flex-direction: column; gap: 8px; margin-top: 4px; }
    .friend-nexus-tile {
       display: flex; align-items: center; justify-content: space-between;
       padding: 12px 16px; border-radius: 14px; background: rgba(0,0,0,0.03);
       border: 1px solid transparent; transition: 0.2s;
    }
    body.dark .friend-nexus-tile { background: rgba(255,255,255,0.03); }
    .friend-nexus-tile:hover { border-color: rgba(59,130,246,0.2); background: white; }
    body.dark .friend-nexus-tile:hover { background: rgba(255,255,255,0.06); }
    
    .friend-info { display: flex; align-items: center; gap: 12px; }
    .friend-orb { width: 32px; height: 32px; border-radius: 50%; background: #e2e8f0; display: flex; align-items: center; justify-content: center; font-weight: 900; color: #3b82f6; font-size: 0.8rem; }
    .friend-text { display: flex; flex-direction: column; }
    .friend-text .fn { font-size: 0.85rem; font-weight: 800; color: #1e293b; }
    .friend-text .fu { font-size: 0.7rem; font-weight: 600; color: #64748b; }
    body.dark .friend-text .fn { color: white; }
    
    .friend-nuke { background: none; border: none; color: #94a3b8; cursor: pointer; transition: 0.2s; }
    .friend-nuke:hover { color: #ef4444; transform: scale(1.1); }

    /* Embedded Form */
    .embedded-form-nexus { padding: 12px; display: flex; flex-direction: column; gap: 10px; background: rgba(0,0,0,0.02); border-radius: 12px; margin-top: -5px; }
    .nexus-sub-btn { padding: 10px; border-radius: 8px; border: none; background: #0f172a; color: white; font-weight: 800; font-size: 0.8rem; cursor: pointer; }
    body.dark .nexus-sub-btn { background: #3b82f6; }

    /* Danger */
    .settings-item.danger { border-color: rgba(239,68,68,0.1); }
    .nuke-btn { padding: 8px 16px; border-radius: 10px; background: #fee2e2; color: #ef4444; border: none; font-weight: 800; cursor: pointer; transition: 0.2s; }
    .nuke-btn:hover { background: #ef4444; color: white; transform: rotate(1deg); }

    .nexus-dialog { padding: 24px; display: flex; flex-direction: column; gap: 16px; }
    .nexus-dialog h3 { margin: 0; font-weight: 900; color: #ef4444; }
    .dialog-actions { display: flex; justify-content: flex-end; gap: 12px; }
    .dialog-btn { padding: 10px 20px; border-radius: 10px; border: none; font-weight: 800; cursor: pointer; }
    .dialog-btn.nuke { background: #ef4444; color: white; }
  `]
})
export class ProfileSidebarComponent implements OnInit {
  @Input() open = false;
  @Output() close = new EventEmitter<void>();
  @ViewChild('deleteDialog') deleteDialog!: TemplateRef<any>;

  currentUser: UserProfile | null = null;
  localProfile: any = { name: '', username: '', phone: '' };
  passwords = { current: '', new: '' };
  showPasswordForm = false;
  
  profilePicUrl: string | null = null;
  defaultPic = 'assets/default-avatar.png';
  loadingProfile = false;
  loadingPassword = false;
  addingFriend = false;
  newFriendUsername = '';
  friends: any[] = [];
  loadingFriends = false;
  twoFactorEnabled = false;
  deleteConfirmPassword = '';

  constructor(
    private auth: AuthService,
    public i18n: I18nService,
    private dialog: MatDialog
  ) {}

  ngOnInit() {
    this.auth.user$.subscribe(user => {
      if (user) {
        this.currentUser = user;
        this.localProfile = { 
          name: user.name || '', 
          username: user.username || '', 
          phone: user.phone || '' 
        };
        this.profilePicUrl = user.profilePicUrl || null;
        this.twoFactorEnabled = !!user.twoFactorEnabled;
        this.loadFriends();
      }
    });
  }

  loadFriends() {
    if (!this.auth.hasToken()) return;
    this.loadingFriends = true;
    this.auth.listFriends().subscribe({
      next: (res) => { this.friends = res; this.loadingFriends = false; },
      error: () => this.loadingFriends = false
    });
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      // In a real app, upload via service. Simulation:
      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.profilePicUrl = e.target.result;
        this.auth.updateProfile({ profilePicUrl: e.target.result }).subscribe();
      };
      reader.readAsDataURL(file);
    }
  }

  onSubmitProfile() {
    this.loadingProfile = true;
    this.auth.updateProfile(this.localProfile).subscribe({
      next: () => { this.loadingProfile = false; },
      error: () => { this.loadingProfile = false; }
    });
  }

  togglePasswordForm() { this.showPasswordForm = !this.showPasswordForm; }

  onSubmitPassword() {
    this.loadingPassword = true;
    this.auth.updateProfile({ 
      currentPassword: this.passwords.current, 
      password: this.passwords.new 
    }).subscribe({
      next: () => { 
        this.loadingPassword = false; 
        this.showPasswordForm = false;
        this.passwords = { current: '', new: '' };
      },
      error: () => this.loadingPassword = false
    });
  }

  onToggle2FA(event: any) {
    this.auth.updateProfile({ twoFactorEnabled: this.twoFactorEnabled }).subscribe();
  }

  onLogoutAllDevices() {
    if (confirm('Terminate all other active sessions?')) {
      this.auth.logoutAllDevices().subscribe();
    }
  }

  onAddFriend() {
    if (!this.newFriendUsername) return;
    this.addingFriend = true;
    this.auth.addFriend(this.newFriendUsername).subscribe({
      next: () => { 
        this.addingFriend = false; 
        this.newFriendUsername = '';
        this.loadFriends();
      },
      error: () => this.addingFriend = false
    });
  }

  onRemoveFriend(username: string) {
    this.auth.removeFriend(username).subscribe(() => this.loadFriends());
  }

  openDeleteDialog() {
    this.dialog.open(this.deleteDialog, { width: '400px' });
  }

  confirmDeleteAccount() {
    if (!this.deleteConfirmPassword) return;
    this.auth.deleteAccount().subscribe(() => {
      this.dialog.closeAll();
      this.auth.logout();
      window.location.reload();
    });
  }
}
