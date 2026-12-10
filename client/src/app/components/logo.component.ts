import { Component, Input, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-logo',
  standalone: true,
  imports: [CommonModule],
  template: `
    <img 
      [src]="currentLogoPath" 
      [alt]="altText" 
      [class]="cssClass"
      [style.height.px]="height"
      [style.width.px]="width"
    />
  `,
  styles: [`
    img {
      object-fit: contain;
      transition: all 0.3s ease;
    }
  `]
})
export class LogoComponent implements OnInit, OnDestroy {
  @Input() variant: 'text' | 'dark' | 'white' | 'transparent' = 'text';
  @Input() height?: number;
  @Input() width?: number;
  @Input() cssClass: string = '';
  @Input() altText: string = 'Kooper AI';
  @Input() autoTheme: boolean = true;

  private observer: MutationObserver | null = null;
  currentLogoPath: string = '';

  ngOnInit() {
    this.updateLogoPath();
    
    if (this.autoTheme) {
      this.observer = new MutationObserver(() => {
        this.updateLogoPath();
      });
      
      this.observer.observe(document.body, {
        attributes: true,
        attributeFilter: ['class']
      });
    }
  }

  ngOnDestroy() {
    if (this.observer) {
      this.observer.disconnect();
    }
  }

  private updateLogoPath() {
    const isDark = document.body.classList.contains('dark');
    
    if (this.autoTheme && isDark && this.variant === 'text') {
      this.currentLogoPath = '/images/white-logo.png';
    } else {
      const logoMap = {
        text: '/images/logo-text.png',
        dark: '/images/dark-logo.png',
        white: '/images/white-logo.png',
        transparent: '/images/transparent-logo.png'
      };
      this.currentLogoPath = logoMap[this.variant];
    }
  }

  get logoPath(): string {
    return this.currentLogoPath;
  }
} 