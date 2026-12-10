import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { AuthService, UserProfile } from '../services/auth.service';
import { HistoryService } from '../services/history.service';
import { HttpClient } from '@angular/common/http';
import { I18nService } from '../services/i18n.service';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';
import { VisualSystemService } from '../services/visual-system.service';
import { Subject, debounceTime, takeUntil, filter, take, of, switchMap } from 'rxjs';

@Component({
  standalone: true,
  selector: 'app-settings',
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatSlideToggleModule,
  ],
  animations: [
    trigger('staggerEntry', [
      transition(':enter', [
        query('.settings-group', [
          style({ opacity: 0, transform: 'translateY(15px)' }),
          stagger(60, [
            animate('400ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
          ])
        ], { optional: true })
      ])
    ])
  ],
  template: `
    <div class="settings-container" [@staggerEntry]>
      <div *ngIf="saveMsg" class="settings-toast" [class.error]="isError">{{ saveMsg }}</div>
      
      <!-- INTERFACE & APPEARANCE -->
      <div class="settings-group">
        <div class="settings-header">
          <div class="icon-box purple"><mat-icon>palette</mat-icon></div>
          <div class="header-text">
            <h3>{{ t('interfaceAppearance') }}</h3>
            <span>{{ t('appearanceDesc') }}</span>
          </div>
        </div>
        
        <div class="settings-item">
          <div class="item-label">
             <label>{{ t('theme') }}</label>
             <span>Synchronize interface style</span>
          </div>
          <div class="item-action">
             <select [(ngModel)]="theme" (change)="onThemeChange()" class="pro-select">
                <option value="light">{{ t('light') }}</option>
                <option value="dark">{{ t('dark') }}</option>
                <option value="midnight">Midnight Indigo</option>
                <option value="cream">Cream Minimalist</option>
                <option value="terminal">Terminal Hacker</option>
                <option value="synthwave">Synthwave Neon</option>
                <option value="system">{{ t('system') }}</option>
             </select>
          </div>
        </div>

        <div class="settings-item">
          <div class="item-label">
             <label>{{ t('fontSize') }}</label>
             <span>Optimize text for your display</span>
          </div>
          <div class="item-action">
             <div class="segmented-control">
                <button [class.active]="fontSize === 'sm'" (click)="fontSize='sm'; onFontSizeChange()">Small</button>
                <button [class.active]="fontSize === 'md'" (click)="fontSize='md'; onFontSizeChange()">Med</button>
                <button [class.active]="fontSize === 'lg'" (click)="fontSize='lg'; onFontSizeChange()">Large</button>
             </div>
          </div>
        </div>

        <div class="settings-item">
          <div class="item-label">
             <label>UI Scaling</label>
             <span>Adjust the global interface zoom</span>
          </div>
          <div class="item-action">
             <div class="segmented-control glass">
                <button [class.active]="uiScaling === '80'" (click)="uiScaling='80'; onScalingChange()">80%</button>
                <button [class.active]="uiScaling === '100'" (click)="uiScaling='100'; onScalingChange()">100%</button>
                <button [class.active]="uiScaling === '120'" (click)="uiScaling='120'; onScalingChange()">120%</button>
             </div>
          </div>
        </div>

        <div class="settings-item">
          <div class="item-label">
             <label>{{ t('soundEffects') }}</label>
             <span>{{ t('soundDesc') }}</span>
          </div>
          <div class="item-action">
             <mat-slide-toggle [(ngModel)]="soundEnabled" (change)="onSoundChange()"></mat-slide-toggle>
          </div>
        </div>

        <div class="settings-item">
          <div class="item-label">
             <label>UI Intensity</label>
             <span>Optimize for speed or visual polish</span>
          </div>
          <div class="item-action">
             <div class="segmented-control pro">
                <button [class.active]="uiIntensity === 'auto'" (click)="uiIntensity='auto'; onIntensityChange()">Auto</button>
                <button [class.active]="uiIntensity === 'performance'" (click)="uiIntensity='performance'; onIntensityChange()">Performance</button>
                <button [class.active]="uiIntensity === 'polish'" (click)="uiIntensity='polish'; onIntensityChange()">Polish</button>
             </div>
          </div>
        </div>
      </div>

      <!-- NOTIFICATIONS -->
      <div class="settings-group">
        <div class="settings-header">
          <div class="icon-box orange"><mat-icon>notifications</mat-icon></div>
          <div class="header-text">
            <h3>{{ t('notifications') }}</h3>
            <span>{{ t('notifDesc') }}</span>
          </div>
        </div>

        <div class="settings-item">
          <div class="item-label">
             <label>{{ t('emailNotifications') }}</label>
             <span>Receive updates via email</span>
          </div>
          <div class="item-action">
             <mat-slide-toggle [(ngModel)]="notifications.email" (change)="onNotificationsChange()"></mat-slide-toggle>
          </div>
        </div>

        <div class="settings-item">
          <div class="item-label">
             <label>{{ t('pushNotifications') }}</label>
             <span>Browser desktop alerts</span>
          </div>
          <div class="item-action">
             <mat-slide-toggle [(ngModel)]="notifications.push" (change)="onPushChange()"></mat-slide-toggle>
          </div>
        </div>
      </div>

      <!-- SECURITY & PRIVACY -->
      <div class="settings-group">
        <div class="settings-header">
          <div class="icon-box blue"><mat-icon>security</mat-icon></div>
          <div class="header-text">
            <h3>{{ t('securityPrivacy') }}</h3>
            <span>{{ t('securityDesc') }}</span>
          </div>
        </div>

        <div class="settings-item">
          <div class="item-label">
             <label>{{ t('twoFactor') }}</label>
             <span>Advanced multi-factor security</span>
          </div>
          <div class="item-action">
             <mat-slide-toggle [(ngModel)]="twoFactorEnabled" (change)="onSecurityChange()"></mat-slide-toggle>
          </div>
        </div>

        <div class="settings-item">
          <div class="item-label">
             <label>{{ t('privacyMode') }}</label>
             <span>{{ t('privacyDesc') }}</span>
          </div>
          <div class="item-action">
             <mat-slide-toggle [(ngModel)]="privacyMode" (change)="onPrivacyChange()"></mat-slide-toggle>
          </div>
        </div>

        <div class="settings-item danger">
          <div class="item-label">
             <label>{{ t('clearData') }}</label>
             <span>{{ t('clearDataDesc') }}</span>
          </div>
          <div class="item-action">
             <button class="action-btn danger" (click)="onClearData()">Nuke Everything</button>
          </div>
        </div>
      </div>

      <!-- SUPPORT -->
      <div class="settings-group">
         <div class="settings-header">
            <div class="icon-box green"><mat-icon>help</mat-icon></div>
            <div class="header-text">
               <h3>{{ t('helpFeedback') }}</h3>
               <span>Connect with our team</span>
            </div>
         </div>
         <div class="support-plate">
            <button class="pro-button" (click)="contactSupport()">
               <mat-icon>support_agent</mat-icon> Contact Support Team
            </button>
            <div class="footer-links">
               <a href="/privacy" target="_blank">Privacy Policy</a>
               <span class="sep">•</span>
               <a href="/terms" target="_blank">Terms</a>
               <span class="sep">•</span>
               <span class="v">v{{ version }}</span>
            </div>
         </div>
      </div>

    </div>
  `,
  styles: [`
    .settings-container { display: flex; flex-direction: column; gap: 28px; padding: 4px; }
    
    .settings-toast {
      position: fixed; top: 30px; left: 50%; transform: translateX(-50%);
      background: #3b82f6; color: white; padding: 12px 28px;
      border-radius: 99px; font-weight: 800; font-size: 0.9rem; z-index: 5000;
      box-shadow: 0 15px 40px rgba(59,130,246,0.5); animation: toastIn 0.3s ease-out;
    }
    .settings-toast.error { background: #ef4444; box-shadow: 0 15px 40px rgba(239,68,68,0.4); }
    @keyframes toastIn { from { transform: translate(-50%, -15px); opacity: 0; } to { transform: translate(-50%, 0); opacity: 1; } }

    .settings-group { display: flex; flex-direction: column; gap: 12px; }
    .settings-header { display: flex; align-items: center; gap: 18px; margin-bottom: 8px; padding: 0 8px; }
    .icon-box {
      width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: center;
      box-shadow: 0 4px 12px rgba(0,0,0,0.05);
    }
    .icon-box mat-icon { font-size: 20px; width: 20px; height: 20px; }
    .icon-box.purple { background: rgba(139,92,246,0.15); color: #8b5cf6; }
    .icon-box.orange { background: rgba(249,115,22,0.15); color: #f97316; }
    .icon-box.blue { background: rgba(59,130,246,0.15); color: #3b82f6; }
    .icon-box.green { background: rgba(16,185,129,0.15); color: #10b981; }

    .header-text { display: flex; flex-direction: column; }
    .header-text h3 { margin: 0; font-size: 1.15rem; font-weight: 900; color: var(--content-primary); letter-spacing: -0.01em; }
    .header-text span { font-size: 0.8rem; color: var(--content-secondary); font-weight: 600; }

    .settings-item {
      display: flex; align-items: center; justify-content: space-between;
      padding: 18px 24px; border-radius: 16px;
      background: rgba(255,255,255,0.7); border: 1px solid rgba(0,0,0,0.08);
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    }
    body.dark .settings-item { background: rgba(255,255,255,0.04); border-color: rgba(255,255,255,0.05); }
    .settings-item:hover {
      background: white; border-color: #3b82f6; transform: translateY(-2px);
      box-shadow: 0 10px 25px rgba(0,0,0,0.05);
    }
    body.dark .settings-item:hover { background: rgba(255,255,255,0.08); border-color: rgba(255,255,255,0.15); }
    .settings-item.danger:hover { border-color: #ef4444; }

    .item-label { display: flex; flex-direction: column; gap: 2px; }
    .item-label label { font-weight: 800; font-size: 0.95rem; color: var(--content-primary); cursor: pointer; }
    .item-label span { font-size: 0.75rem; color: var(--content-secondary); font-weight: 600; }

    .pro-select {
      background: rgba(0,0,0,0.08); border: 1px solid #cbd5e1;
      border-radius: 10px; padding: 10px 14px; font-size: 0.85rem; font-weight: 800;
      color: #1e293b; min-width: 140px; cursor: pointer; outline: none; transition: 0.2s;
    }
    body.dark .pro-select { background: rgba(255,255,255,0.06); border-color: #334155; color: white; }
    .pro-select:hover { background: #f1f5f9; border-color: #3b82f6; }
    body.dark .pro-select:hover { background: rgba(255,255,255,0.12); }

    .segmented-control {
      display: flex; background: rgba(0,0,0,0.08); padding: 5px; border-radius: 12px; gap: 4px;
    }
    body.dark .segmented-control { background: rgba(255,255,255,0.07); }
    .segmented-control button {
      border: none; background: none; padding: 8px 14px; font-size: 0.75rem;
      font-weight: 800; border-radius: 8px; cursor: pointer; transition: 0.2s;
      color: #64748b;
    }
    .segmented-control button.active { background: white; color: #2563eb; box-shadow: 0 4px 10px rgba(0,0,0,0.08); }
    body.dark .segmented-control button.active { background: #3b82f6; color: white; }

    .action-btn {
      padding: 10px 24px; border-radius: 12px; border: none; font-weight: 900;
      font-size: 0.85rem; cursor: pointer; transition: all 0.2s;
    }
    .action-btn.danger { background: #fee2e2; color: #ef4444; }
    .action-btn.danger:hover { background: #ef4444; color: white; transform: rotate(1deg) scale(1.05); }

    .pro-button {
      width: 100%; padding: 18px; border-radius: 20px; border: 2px solid #3b82f6;
      background: white; color: #3b82f6;
      font-weight: 900; font-size: 1rem; display: flex; align-items: center; justify-content: center;
      gap: 12px; cursor: pointer; transition: all 0.3s;
    }
    .pro-button:hover { background: #3b82f6; color: white; transform: translateY(-4px); box-shadow: 0 15px 35px rgba(59,130,246,0.3); }
    body.dark .pro-button { background: transparent; }
    body.dark .pro-button:hover { background: #3b82f6; }

    .support-plate { padding: 10px; display: flex; flex-direction: column; gap: 20px; }
    .footer-links { display: flex; align-items: center; justify-content: center; gap: 16px; }
    .footer-links a { text-decoration: none; font-size: 0.75rem; font-weight: 800; color: #94a3b8; transition: 0.2s; }
    .footer-links a:hover { color: #3b82f6; }
    .footer-links .sep { color: #cbd5e1; font-size: 0.7rem; }
    .footer-links .v { font-size: 0.75rem; font-weight: 800; color: #cbd5e1; }
  `]
})
export class SettingsComponent implements OnInit, OnDestroy {
  version = '1.4.3-LIVE';
  theme = 'system';
  language = 'en';
  fontSize = 'md';
  uiScaling = '100';
  uiIntensity: 'auto' | 'performance' | 'polish' = 'auto';
  soundEnabled = true;
  privacyMode = false;
  notifications = { email: true, push: false, newsletter: false };
  twoFactorEnabled = false;
  saveMsg = '';
  isError = false;

  private saveSubject = new Subject<void>();
  private pendingUpdates: any = {};
  private destroy$ = new Subject<void>();

  constructor(
    private auth: AuthService,
    private history: HistoryService,
    private http: HttpClient,
    public i18n: I18nService,
    private visualSystem: VisualSystemService
  ) {}

  ngOnInit() {
    // Initialize exactly once to prevent continuous backend polling from
    // overwriting optimistic fast-clicks during debounce periods.
    this.auth.user$.pipe(
      filter((user): user is UserProfile => !!user),
      take(1)
    ).subscribe((user: UserProfile) => {
      if (user) {
        // Prioritize local storage (authoritative for the current session) 
        // to prevent slow backend syncs from 'clapping back' with old data.
        const cachedTheme = localStorage.getItem('theme');
        const cachedSize = localStorage.getItem('fontSize');
        const cachedScaling = localStorage.getItem('uiScaling');
        const cachedIntensity = localStorage.getItem('uiIntensity');
        const cachedLang = localStorage.getItem('lang');

        this.theme = cachedTheme || user.theme || 'system';
        this.language = cachedLang || user.language || 'en';
        this.fontSize = cachedSize || user.fontSize || 'md';
        this.uiScaling = cachedScaling || user.uiScaling || '100';
        this.uiIntensity = (cachedIntensity || user.uiIntensity || 'auto') as any;
        
        this.twoFactorEnabled = !!user.twoFactorEnabled;
        this.notifications = this.normalizeNotifications(user.notifications);
        
        // Local settings (these don't go to backend yet or stay local)
        this.soundEnabled = localStorage.getItem('soundEnabled') !== '0';
        this.privacyMode = localStorage.getItem('privacyMode') === '1';
      }
    });

    this.saveSubject.pipe(
      debounceTime(800),
      switchMap(() => {
        if (Object.keys(this.pendingUpdates).length === 0) return of(null);
        
        const data = { ...this.pendingUpdates };
        this.pendingUpdates = {}; // Clear immediately
        return this.auth.updateProfile(data);
      }),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (res) => {
        if (res) this.showToast('Preference Uplinked');
      },
      error: () => this.showToast('Link Interrupted', true)
    });

    // Fallback if user model hasn't loaded yet - though auth.user$ should handle it.
    if (!this.auth.currentUser) {
      this.auth.getProfile().subscribe();
    }
  }

  ngOnDestroy() {
    // Flush any pending updates immediately if the user closes settings quickly.
    // We check if updates exist so we don't fire an empty network call.
    if (Object.keys(this.pendingUpdates || {}).length > 0) {
      const data = { ...this.pendingUpdates };
      this.pendingUpdates = {};
      this.auth.updateProfile(data).subscribe();
    }
    
    this.destroy$.next();
    this.destroy$.complete();
  }

  t(key: string) { return this.i18n.t(key); }

  normalizeNotifications(n: any) {
    return {
      email: typeof n?.email === 'boolean' ? n.email : true,
      push: typeof n?.push === 'boolean' ? n.push : false,
      newsletter: typeof n?.newsletter === 'boolean' ? n.newsletter : false,
    };
  }

  onThemeChange() { 
    this.saveProp({ theme: this.theme }); 
    this.visualSystem.applyTheme(this.theme); 
  }
  onLanguageChange() { this.i18n.setLanguage(this.language); this.saveProp({ language: this.language }); }
  
  onFontSizeChange() { 
    this.saveProp({ fontSize: this.fontSize }); 
    this.visualSystem.applyFontSize(this.fontSize); 
  }
  
  onScalingChange() { 
    this.saveProp({ uiScaling: this.uiScaling }); 
    this.visualSystem.applyScaling(this.uiScaling); 
  }

  onIntensityChange() {
    this.saveProp({ uiIntensity: this.uiIntensity });
    this.visualSystem.applyUiIntensity(this.uiIntensity);
  }
  
  onNotificationsChange() { this.saveProp({ notifications: this.notifications }); }
  onSecurityChange() { this.saveProp({ twoFactorEnabled: this.twoFactorEnabled }); }

  onPushChange() {
    if (this.notifications.push && 'Notification' in window) {
      Notification.requestPermission().then(res => {
        if (res !== 'granted') {
          this.notifications.push = false;
          this.showToast('Push Permissions Denied', true);
        } else {
          this.onNotificationsChange();
          this.showToast('Alerts Synchronized');
        }
      });
    } else {
      this.onNotificationsChange();
    }
  }

  onSoundChange() {
    localStorage.setItem('soundEnabled', this.soundEnabled ? '1' : '0');
    this.showToast('Audio Feedback Updated');
  }

  onPrivacyChange() {
    localStorage.setItem('privacyMode', this.privacyMode ? '1' : '0');
    this.showToast(this.privacyMode ? 'Privacy Protocol Enabled' : 'Public Mode Active');
  }

  onClearData() {
    if (confirm('Irreversible Action: Clear all account history and chat data now?')) {
      this.history.clearAllChats().subscribe(() => {
         this.history.clearAllHistory().subscribe(() => {
            this.showToast('Protocol Purge Complete');
            setTimeout(() => window.location.reload(), 1200);
         });
      });
    }
  }

  saveProp(data: any) {
    // 1. Persist to localStorage immediately
    if (data.uiIntensity) localStorage.setItem('uiIntensity', data.uiIntensity);
    if (data.theme) localStorage.setItem('theme', data.theme);
    if (data.fontSize) localStorage.setItem('fontSize', data.fontSize);
    if (data.uiScaling) localStorage.setItem('uiScaling', data.uiScaling);

    // 2. Optimistically update shared AuthService state
    this.auth.updateUserState(data);

    // 3. Accumulate the payload for the debounced network call
    this.pendingUpdates = { ...this.pendingUpdates, ...data };
    this.saveSubject.next();
  }

  showToast(msg: string, error = false) {
    this.saveMsg = msg;
    this.isError = error;
    setTimeout(() => this.saveMsg = '', 2500);
    // Play a subtle click sound if we had an asset
  }



  contactSupport() { window.open('mailto:support@kooper.ai', '_blank'); }
}
