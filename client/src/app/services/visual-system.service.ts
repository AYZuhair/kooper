import { Injectable } from '@angular/core';
import { AuthService, UserProfile } from './auth.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class VisualSystemService {
  private destroy$ = new Subject<void>();
  private initialSyncComplete = false;

  constructor(private auth: AuthService) {
    // 1. Initial Local Application (Boot Sequence)
    this.applyLocalSettings();

    // 2. Reactive Cloud Sync (Session Lifecycle)
    this.auth.user$.pipe(takeUntil(this.destroy$)).subscribe(user => {
      if (!user) {
        this.initialSyncComplete = false;
        // Optional: Reset to default or system on logout? 
        // Usually, we keep local settings as 'guest' feels.
        return;
      }

      // We only apply cloud settings ONCE per legitimate login/session load
      // to avoid 'pushing back' against optimistic user clicks in Settings UI.
      if (!this.initialSyncComplete && user.id) {
        console.log('[Visual System] Syncing Cloud Preferences:', user.id);
        if (user.fontSize) this.applyFontSize(user.fontSize);
        if (user.uiScaling) this.applyScaling(user.uiScaling);
        if (user.theme) this.applyTheme(user.theme);
        if (user.uiIntensity) this.applyUiIntensity(user.uiIntensity);
        this.initialSyncComplete = true;
      }
    });
  }

  private applyLocalSettings() {
    const fontSize = localStorage.getItem('fontSize') || 'md';
    const uiScaling = localStorage.getItem('uiScaling') || '100';
    const theme = localStorage.getItem('theme') || 'system';
    const uiIntensity = localStorage.getItem('uiIntensity') || 'auto';
    
    this.applyFontSize(fontSize);
    this.applyScaling(uiScaling);
    this.applyTheme(theme);
    this.applyUiIntensity(uiIntensity as any);
  }

  public applyTheme(theme: string) {
    const root = document.body;
    const themeClasses = ['light', 'dark', 'midnight', 'cream', 'terminal', 'synthwave'];
    root.classList.remove(...themeClasses);
    
    if (theme === 'system') {
      const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const activeTheme = dark ? 'dark' : 'light';
      root.classList.add(activeTheme);
      this.updateThemeColorMeta(activeTheme);
    } else {
      root.classList.add(theme);
      this.updateThemeColorMeta(theme);
    }
    localStorage.setItem('theme', theme);
  }

  public applyFontSize(size: string) {
    const root = document.body;
    root.classList.remove('font-sm', 'font-md', 'font-lg');
    root.classList.add(`font-${size}`);
    localStorage.setItem('fontSize', size);
  }

  public applyScaling(scale: string) {
    const root = document.documentElement;
    root.classList.remove('scale-80', 'scale-90', 'scale-100', 'scale-110', 'scale-120');
    root.classList.add(`scale-${scale}`);
    localStorage.setItem('uiScaling', scale);
  }

  public applyUiIntensity(mode: 'auto' | 'performance' | 'polish') {
    const root = document.body;
    root.classList.remove('mode-performance', 'mode-polish');
    
    let activeMode = mode;
    if (mode === 'auto') {
      activeMode = this.detectPerformanceMode() ? 'performance' : 'polish';
    }
    
    root.classList.add(`mode-${activeMode}`);
    localStorage.setItem('uiIntensity', mode);
  }

  private updateThemeColorMeta(theme: string) {
    const themeColors: { [key: string]: string } = {
      light: '#f8fafc',
      dark: '#04070f',
      midnight: '#020308',
      cream: '#fdfcf7',
      terminal: '#020202',
      synthwave: '#1a1133'
    };

    const color = themeColors[theme] || '#f8fafc';
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    
    if (metas.length > 0) {
      metas.forEach(meta => meta.setAttribute('content', color));
    } else {
      const meta = document.createElement('meta');
      (meta as any).name = 'theme-color';
      meta.setAttribute('content', color);
      document.head.appendChild(meta);
    }
  }

  private detectPerformanceMode(): boolean {
    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 600;
    if (isMobile) return true;
    if (typeof navigator !== 'undefined') {
      if (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 8) return true;
      const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      if (isSafari && isIOS) return true;
    }
    return false;
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
