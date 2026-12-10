import { Component, HostListener } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import {
  trigger,
  transition,
  style,
  animate,
  query,
  group,
  stagger,
} from '@angular/animations';
import { AuthService } from './services/auth.service';
import { NotificationService } from './services/notification.service';
import { SeoService } from './services/seo.service';
import { PersonalAssistantComponent } from './personal-assistant/personal-assistant.component';
import { VisualSystemService } from './services/visual-system.service';
import { Router, NavigationEnd, ActivatedRoute } from '@angular/router';
import { AsyncPipe } from '@angular/common';
import { filter } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { LogoComponent } from './components/logo.component';
import { SettingsComponent } from './settings/settings.component';
import { I18nService } from './services/i18n.service';
import { ProfileSidebarComponent } from './auth/profile.component';
import { GuestTrackerComponent } from './components/guest-tracker.component';


@Component({
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    AsyncPipe,
    LogoComponent,
    SettingsComponent,
    ProfileSidebarComponent,
    PersonalAssistantComponent,
    GuestTrackerComponent,
  ],
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.scss',
  animations: [
    trigger('routeAnimations', [
      transition('* <=> *', [
        query(
          ':enter, :leave',
          [
            style({
              position: 'absolute',
              left: 0,
              width: '100%',
              opacity: 0,
              transform: 'translateY(24px)',
            }),
          ],
          { optional: true }
        ),
        group([
          query(
            ':leave',
            [
              animate(
                '300ms cubic-bezier(0.4,0,0.2,1)',
                style({ opacity: 0, transform: 'translateY(-24px)' })
              ),
            ],
            { optional: true }
          ),
          query(
            ':enter',
            [
              animate(
                '400ms cubic-bezier(0.4,0,0.2,1)',
                style({ opacity: 1, transform: 'none' })
              ),
            ],
            { optional: true }
          ),
        ]),
      ]),
    ]),
    trigger('menuAnimation', [
      transition(':enter', [
        style({ 
          opacity: 0, 
          transform: 'translateY(-20px) scale(0.92)'
        }),
        animate(
          '400ms cubic-bezier(0.16, 1, 0.3, 1)',
          style({ opacity: 1, transform: 'none' })
        ),
      ]),
      transition(':leave', [
        animate(
          '250ms cubic-bezier(0.4, 0, 1, 1)',
          style({ 
            opacity: 0, 
            transform: 'translateY(-10px) scale(0.95)'
          })
        ),
      ]),
    ]),
    trigger('backdropAnimation', [
      transition(':enter', [
        style({ opacity: 0 }),
        animate('300ms ease-out', style({ opacity: 1 }))
      ]),
      transition(':leave', [
        animate('250ms ease-in', style({ opacity: 0 }))
      ])
    ]),
    trigger('sidebarSlideIn', [
      transition(':enter', [
        style({ transform: 'translateX(100%)', opacity: 0 }),
        animate(
          '380ms cubic-bezier(0.4,0,0.2,1)',
          style({ transform: 'translateX(0)', opacity: 1 })
        ),
      ]),
      transition(':leave', [
        animate(
          '220ms cubic-bezier(0.4,0,0.2,1)',
          style({ transform: 'translateX(100%)', opacity: 0 })
        ),
      ]),
    ]),
    trigger('toastAnimation', [
      transition(':enter', [
        style({ transform: 'translateX(120%) scale(0.9)', opacity: 0 }),
        animate('400ms cubic-bezier(0.175, 0.885, 0.32, 1.275)', 
          style({ transform: 'translateX(0) scale(1)', opacity: 1 })
        )
      ]),
      transition(':leave', [
        animate('300ms cubic-bezier(0.4, 0, 0.2, 1)', 
          style({ transform: 'translateX(120%)', opacity: 0 })
        )
      ])
    ]),
    trigger('navbarAnimation', [
      transition('* => *', [
        query('.liquid-nav-pill-modern', [
          style({ opacity: 0, transform: 'translateY(15px)' }),
          stagger(80, [
            animate('600ms cubic-bezier(0.16, 1, 0.3, 1)', 
              style({ opacity: 1, transform: 'translateY(0)' })
            )
          ])
        ], { optional: true })
      ])
    ])
  ],
})
export class App {
  protected title = 'Kooper AI';
  public currentYear = new Date().getFullYear();
  profileMenuOpen = false;
  settingsSidebarOpen = false;
  profileSidebarOpen = false;
  unreadCount = 0;
  notificationsOpen = false;
  isChatRoute = false;
  isHistoryPage = false;
  isAuthRoute = false;
  isLandingPage = false;
  isMobile = false;
  profileTriggerPos = { x: 0, y: 0 };
  activeToasts: any[] = [];
  resendMessage: string | null = null;



  @HostListener('window:resize')
  onResize() {
    this.checkMobile();
  }

  constructor(
    public authService: AuthService,
    public i18n: I18nService,
    public router: Router,
    public route: ActivatedRoute,
    public notificationService: NotificationService,
    private visualSystem: VisualSystemService,
    private seo: SeoService
  ) {
    this.checkMobile();
    // Set language and direction on app start
    const localLang = localStorage.getItem('lang');
    this.i18n.setLanguage(localLang || 'en');
    // Universal Language Sync
    this.authService.user$.subscribe((user: any) => {
      if (!user) return;
      
      if (user.language && user.language !== this.i18n.lang) {
        this.i18n.setLanguage(user.language);
        localStorage.setItem('lang', user.language);
      }
    });

    // Neural Real-time Toast Sync
    this.notificationService.activeToast$.subscribe(toast => {
      this.activeToasts = [...this.activeToasts, toast];
      // Auto-dismiss after 6 seconds
      setTimeout(() => this.removeToast(toast.id), 6000);
    });



    // Route detection for Chat Immersivity
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: any) => {
      this.updateRouteStates(event.urlAfterRedirects);
    });

    // Initial check for current route
    this.updateRouteStates(this.router.url);

    // Global SEO Synchronization
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe(() => {
      let rt = this.route.root;
      while (rt.firstChild) rt = rt.firstChild;
      if (rt.snapshot.data['seo']) {
        this.seo.updateSeo(rt.snapshot.data['seo']);
      }
    });

    // Default Schema for the Platform
    this.seo.setSchemaData({
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      "name": "Kooper AI",
      "operatingSystem": "Web, Android, iOS",
      "applicationCategory": "ProductivityApplication",
      "offers": {
        "@type": "Offer",
        "price": "0",
        "priceCurrency": "USD"
      },
      "url": "https://kooperai.netlify.app/",
      "description": "Kooper AI is a next-generation neural productivity platform featuring collaborative AI agents and real-time intelligent networking."
    });
  }

  private updateRouteStates(url: string) {
    this.isChatRoute = url.startsWith('/chat');
    this.isHistoryPage = url.includes('/history');
    this.isAuthRoute = url.includes('/login') || url.includes('/register');
    // Use the official router method to check if we are on the exact root path
    const isRootExact = this.router.url === '/' || this.router.url === '' || this.router.isActive('/', {
      paths: 'exact',
      queryParams: 'ignored',
      fragment: 'ignored',
      matrixParams: 'ignored'
    });
    this.isLandingPage = isRootExact && !this.authService.isLoggedIn();
  }



  setLanguage(lang: string) {
    this.i18n.setLanguage(lang);
    localStorage.setItem('lang', lang);
  }

  async onProfileIconClick(event: MouseEvent) {
    event.stopPropagation();
    
    // Capture position for desktop relative placement (Right-aligned with trigger)
    const trigger = event.currentTarget as HTMLElement;
    const rect = trigger.getBoundingClientRect();
    this.profileTriggerPos = {
      x: window.innerWidth - rect.right, // Use distance from right
      y: rect.top
    };

    if (!this.authService.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }
    this.profileMenuOpen = !this.profileMenuOpen;
    this.notificationsOpen = false; // Close others
  }

  toggleNotifications(event: MouseEvent) {
    event.stopPropagation();
    this.notificationsOpen = !this.notificationsOpen;
    this.profileMenuOpen = false;
  }

  onNotificationClick(note: any) {
    this.notificationService.markAsRead(note.id);
    this.notificationsOpen = false;
    
    if (note.type === 'friend_request') {
      this.router.navigate(['/friends']);
    } else if (note.type === 'message') {
      this.router.navigate(['/chat']);
    }
  }

  openSettingsSidebar() {
    this.profileMenuOpen = false;
    this.settingsSidebarOpen = true;
  }

  closeSettingsSidebar() {
    this.settingsSidebarOpen = false;
  }

  openProfileSidebar() {
    this.profileMenuOpen = false;
    this.profileSidebarOpen = true;
  }
  closeProfileSidebar() {
    this.profileSidebarOpen = false;
  }

  removeToast(id: string) {
    this.activeToasts = this.activeToasts.filter(t => t.id !== id);
  }

  navigateToChat() {
    this.router.navigate(['/chat']);
    this.activeToasts = [];
  }

  resendVerification(email: string | undefined) {
    if (!email) return;
    this.resendMessage = null;
    this.authService.resendVerificationEmail(email).subscribe({
      next: (res: any) => {
        this.resendMessage = res.message;
      },
      error: (err: any) => {
        this.resendMessage = err?.error?.message || 'Failed to resend email.';
      },
    });
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/']);
  }

  prepareRoute(outlet: RouterOutlet) {
    return (
      outlet &&
      outlet.activatedRouteData &&
      outlet.activatedRouteData['animation']
    );
  }

  closeProfileMenu() {
    this.profileMenuOpen = false;
  }

  private checkMobile() {
    this.isMobile = window.innerWidth <= 600;
  }


}
