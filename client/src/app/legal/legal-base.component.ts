import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-legal-base',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule],
  template: `
    <div class="legal-terminal-host">
      <!-- Background Effects -->
      <div class="nexus-mesh-bg"></div>
      <div class="nexus-dots-bg"></div>
      
      <!-- Fixed Navigation -->
      <header class="legal-nav">
        <a routerLink="/" class="back-link">
          <mat-icon>arrow_back</mat-icon>
          <span>NEURAL TERMINAL</span>
        </a>
        <div class="legal-title">{{ title }}</div>
      </header>

      <main class="legal-container">
        <div class="legal-glass-scroll">
          <div class="legal-content">
             <div class="legal-hud">
                <span class="hud-tag">ID: LEGAL_NODE_{{ type }}</span>
                <span class="hud-tag">JURISDICTION: REPUBLIC_OF_IRAQ</span>
                <span class="hud-tag">VERSION: 2.1.0-RESONANCE</span>
             </div>
             
             <ng-content></ng-content>
             
             <footer class="legal-page-footer">
               <p>© {{ currentYear }} KOOPER AI - ALL SOVEREIGN RIGHTS RESERVED</p>
               <p>This document is governed by the laws of Iraq.</p>
             </footer>
          </div>
        </div>
      </main>
    </div>
  `,
  styles: [`
    .legal-terminal-host {
      width: 100vw; height: 100vh;
      background: var(--bg-main);
      color: var(--content-primary);
      overflow: hidden;
      display: flex; flex-direction: column;
      position: relative;
    }

    .nexus-mesh-bg, .nexus-dots-bg {
      position: absolute; top: 0; left: 0; width: 100%; height: 100%;
      pointer-events: none;
    }

    .legal-nav {
      position: fixed; top: 0; left: 0; width: 100%; height: 80px;
      display: flex; align-items: center; justify-content: space-between;
      padding: 0 40px; 
      background: var(--nexus-surface);
      backdrop-filter: var(--nexus-glass-blur);
      border-bottom: 1px solid var(--border-adaptive);
      z-index: 100;
    }

    .back-link {
      display: flex; align-items: center; gap: 12px;
      color: var(--nexus-primary); text-decoration: none;
      font-weight: 950; font-size: 0.8rem; letter-spacing: 0.2em;
      transition: 0.3s;
    }
    .back-link:hover { transform: translateX(-5px); opacity: 0.8; }

    .legal-title {
      font-size: 1.1rem; font-weight: 900; letter-spacing: -0.02em;
    }

    .legal-container {
      flex: 1; padding-top: 80px;
      display: flex; justify-content: center;
      position: relative; z-index: 10;
      min-height: 0; /* Force flex child to respect height for scrolling */
    }

    .legal-glass-scroll {
      width: 100%; max-width: 900px; height: 100%;
      overflow-y: auto; overflow-x: hidden;
      scrollbar-width: thin; scrollbar-color: var(--nexus-primary) transparent;
    }
    .legal-glass-scroll::-webkit-scrollbar { width: 6px; }
    .legal-glass-scroll::-webkit-scrollbar-thumb { background: var(--nexus-primary); border-radius: 10px; }

    .legal-content {
      padding: 60px 40px 120px;
      background: var(--nexus-surface);
      backdrop-filter: var(--nexus-glass-blur);
      min-height: 100%;
      border-left: 1px solid var(--border-adaptive);
      border-right: 1px solid var(--border-adaptive);
    }

    .legal-hud {
      display: flex; justify-content: space-between;
      margin-bottom: 60px; padding-bottom: 20px;
      border-bottom: 1px solid var(--border-adaptive);
    }
    .hud-tag {
      font-family: monospace; font-size: 0.65rem; font-weight: 900;
      color: var(--nexus-primary); opacity: 0.8;
    }

    .legal-page-footer {
      margin-top: 80px; padding-top: 40px;
      border-top: 1px solid var(--border-adaptive);
      text-align: center; font-family: monospace;
      font-size: 0.7rem; color: var(--content-tertiary);
      line-height: 2;
    }

    :host ::ng-content h1 { font-size: 3rem; font-weight: 950; margin-bottom: 40px; letter-spacing: -0.04em; }
    :host ::ng-content h2 { font-size: 1.4rem; font-weight: 900; margin: 40px 0 20px; color: var(--nexus-primary); border-left: 4px solid var(--nexus-primary); padding-left: 15px; }
    :host ::ng-content p { font-size: 1rem; line-height: 1.8; color: var(--content-secondary); margin-bottom: 20px; }
    :host ::ng-content ul { padding-left: 20px; margin-bottom: 30px; }
    :host ::ng-content li { margin-bottom: 12px; line-height: 1.6; color: var(--content-secondary); }
    :host ::ng-content blockquote { 
       margin: 30px 0; padding: 20px; background: rgba(var(--nexus-primary-rgb), 0.05); 
       border: 1px dashed var(--nexus-primary); border-radius: 8px;
       font-style: italic; font-weight: 600;
    }

    @media (max-width: 768px) {
      .back-link span { display: none; }
      .legal-content { padding: 40px 20px; }
      .legal-hud { flex-direction: column; gap: 10px; }
    }
  `]
})
export class LegalBaseComponent {
  @Input() title: string = '';
  @Input() type: string = 'GENERIC';
  currentYear = new Date().getFullYear();
}
