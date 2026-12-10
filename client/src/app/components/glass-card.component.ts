import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-glass-card',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div 
      class="liquid-glass-card" 
      [class.hover-effect]="hoverable"
      [ngStyle]="customStyle"
    >
      <div class="glass-reflection"></div>
      <div class="card-content">
        <ng-content></ng-content>
      </div>
    </div>
  `,
  styles: [`
    .liquid-glass-card {
      background: var(--glass-base);
      backdrop-filter: var(--glass-blur);
      -webkit-backdrop-filter: var(--glass-blur);
      border: 1px solid var(--glass-border);
      box-shadow: var(--glass-shadow);
      border-radius: 32px;
      padding: 32px;
      transition: all 0.5s cubic-bezier(0.23, 1, 0.32, 1);
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .glass-reflection {
      position: absolute;
      top: -50%;
      left: -50%;
      width: 200%;
      height: 200%;
      background: radial-gradient(
        circle at center,
        rgba(255, 255, 255, 0.1) 0%,
        transparent 70%
      );
      pointer-events: none;
      transition: transform 0.5s ease-out;
    }

    .liquid-glass-card.hover-effect:hover {
      transform: translateY(-8px) scale(1.02);
      box-shadow: 
        0 30px 60px -12px rgba(0, 0, 0, 0.25),
        0 18px 36px -18px rgba(0, 0, 0, 0.3),
        inset 0 0 0 1px rgba(255, 255, 255, 0.6);
      border-color: rgba(255, 255, 255, 0.8);
    }

    .liquid-glass-card.hover-effect:hover .glass-reflection {
      transform: translate(10%, 10%);
    }

    .card-content {
      position: relative;
      z-index: 2;
    }

    /* Subtle Animated Border Gradient */
    .liquid-glass-card::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      padding: 1px;
      background: linear-gradient(
        135deg,
        rgba(255, 255, 255, 0.4),
        rgba(255, 255, 255, 0.1) 40%,
        rgba(255, 255, 255, 0.1) 60%,
        rgba(255, 255, 255, 0.4)
      );
      -webkit-mask: 
        linear-gradient(#fff 0 0) content-box, 
        linear-gradient(#fff 0 0);
      -webkit-mask-composite: xor;
      mask-composite: exclude;
      pointer-events: none;
    }
  `]
})
export class GlassCardComponent {
  @Input() hoverable = true;
  @Input() customStyle: { [key: string]: string } = {};
}
