import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-glass-button',
  standalone: true,
  imports: [CommonModule],
  template: `
    <button 
      class="liquid-button" 
      [class.btn-primary]="variant === 'primary'"
      [class.btn-secondary]="variant === 'secondary'"
      [class.btn-outline]="variant === 'outline'"
    >
      <div class="liquid-bg"></div>
      <span class="btn-text">
        <ng-content></ng-content>
      </span>
    </button>
  `,
  styles: [`
    .liquid-button {
      position: relative;
      padding: 14px 32px;
      border-radius: 20px;
      font-weight: 700;
      font-size: 1.05rem;
      cursor: pointer;
      transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      border: 1px solid var(--glass-border);
      background: var(--glass-base);
      backdrop-filter: var(--glass-blur);
      -webkit-backdrop-filter: var(--glass-blur);
      color: var(--text-main);
      overflow: hidden;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      letter-spacing: -0.01em;
    }

    .liquid-bg {
      position: absolute;
      inset: 0;
      background: var(--liquid-gradient);
      opacity: 0;
      transition: opacity 0.4s ease;
      z-index: 1;
    }

    .btn-text {
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
      gap: 10px;
      transition: transform 0.3s ease;
    }

    .liquid-button.btn-primary {
      border: none;
      color: white;
    }

    .liquid-button.btn-primary .liquid-bg {
      opacity: 1;
    }

    .liquid-button.btn-primary:hover {
      transform: translateY(-4px) scale(1.05);
      box-shadow: 0 15px 30px rgba(59, 130, 246, 0.3);
    }

    .liquid-button:hover {
      transform: translateY(-2px);
      box-shadow: var(--glass-shadow);
      border-color: rgba(255, 255, 255, 0.8);
    }

    .liquid-button:active {
      transform: scale(0.95);
    }

    .liquid-button.btn-outline {
      background: transparent;
      border: 2px solid var(--glass-border);
    }

    .liquid-button.btn-outline:hover {
      background: var(--glass-base);
      border-color: white;
    }
  `]
})
export class GlassButtonComponent {
  @Input() variant: 'primary' | 'secondary' | 'outline' | 'default' = 'default';
}
