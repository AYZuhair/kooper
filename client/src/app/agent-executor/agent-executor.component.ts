import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Agent } from 'shared-interfaces';
import { ApiService } from '../services/api.service';
import { HistoryService, AgentHistory } from '../services/history.service';
import { AuthService } from '../services/auth.service';
import { I18nService } from '../services/i18n.service';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';
import { Subject, takeUntil, map } from 'rxjs';

@Component({
  selector: 'app-agent-executor',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
  ],
  animations: [
    trigger('staggerEntry', [
      transition(':enter', [
        query('.nexus-hero, .nexus-console-card, .connectivity-sidebar, .result-card', [
          style({ opacity: 0, transform: 'translateY(16px)' }),
          stagger(60, [
            animate('500ms cubic-bezier(0.16, 1, 0.3, 1)', style({ opacity: 1, transform: 'translateY(0)' }))
          ])
        ], { optional: true })
      ])
    ]),
    trigger('streamContent', [
      transition(':enter', [
        style({ opacity: 0, filter: 'var(--blur-subtle)', transform: 'translateY(8px)' }),
        animate('400ms 100ms ease-out', style({ opacity: 1, filter: 'blur(0)', transform: 'translateY(0)' }))
      ])
    ]),
    trigger('pulseIcon', [
      transition(':enter', [
        style({ scale: 0.8, opacity: 0 }),
        animate('400ms cubic-bezier(0.175, 0.885, 0.32, 1.275)', style({ scale: 1, opacity: 1 }))
      ])
    ])
  ],
  template: `
    <div class="nexus-executor-container" [@staggerEntry] [attr.dir]="i18n.dir" [attr.lang]="i18n.lang">
      
      <!-- HERO HEADER -->
      <section class="nexus-hero" *ngIf="agent">
        <div class="hero-header-row">
            <button class="back-link-btn" routerLink="/agents">
                <mat-icon>arrow_back</mat-icon>
                {{ i18n.t('backToLibrary') }}
            </button>
            <div class="category-badge">{{ agent.category }}</div>
        </div>
        <h1 class="hero-title">{{ agent.translations?.[i18n.lang]?.name || agent.name }}</h1>
        <p class="hero-subtitle">{{ agent.translations?.[i18n.lang]?.description || agent.description }}</p>
      </section>

      <div class="nexus-console-layout" *ngIf="!loading && agent">
        
        <!-- MAIN CONSOLE -->
        <div class="nexus-main-console">
          <div class="nexus-console-card liquid-glass-heavy">
            <div class="console-header">
               <div class="icon-orb" [@pulseIcon]>
                  <mat-icon>{{ agent.icon }}</mat-icon>
               </div>
               <div class="header-text">
                  <h3>NEXUS COMMAND CONSOLE</h3>
                  <p>Fine-tune agent parameters</p>
               </div>
            </div>

            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="nexus-form">
              <div class="input-grid">
                <div
                  *ngFor="let placeholder of agent.placeholders; let i = index"
                  class="glass-input-tile"
                  [class.focused]="activeField === placeholder.key"
                  [class.compact]="isCompact(placeholder.key)"
                >
                  <label>{{ agent.translations?.[i18n.lang]?.fields?.[i]?.label || placeholder.label }}</label>
                  
                  <!-- CASE: Toggle (Call to Action, Emojis, etc.) -->
                  <div *ngIf="isToggle(placeholder.key)" class="toggle-container">
                    <span class="toggle-label">{{ form.get(placeholder.key)?.value ? 'ACTIVE' : 'INACTIVE' }}</span>
                    <button type="button" class="nexus-switch" [class.active]="form.get(placeholder.key)?.value" (click)="toggleField(placeholder.key)">
                        <div class="switch-handle"></div>
                    </button>
                  </div>

                  <!-- CASE: Dropdown + Manual (Platform, Tone) -->
                  <div *ngIf="isSelectable(placeholder.key) && !isToggle(placeholder.key)" class="select-container">
                    <input
                      [formControlName]="placeholder.key"
                      [placeholder]="placeholder.label"
                      (focus)="activeField = placeholder.key"
                      (blur)="onFieldBlur(placeholder.key)"
                      required
                    />
                    <div class="dropdown-glow-arrow">
                        <mat-icon>expand_more</mat-icon>
                    </div>
                    <div class="nexus-dropdown-peek liquid-glass-heavy" *ngIf="activeField === placeholder.key">
                        <button type="button" *ngFor="let opt of getOptions(placeholder.key)" (mousedown)="selectOption(placeholder.key, opt)">
                            {{ opt }}
                        </button>
                    </div>
                  </div>

                  <!-- DEFAULT: Text Input -->
                  <input
                    *ngIf="!isSelectable(placeholder.key) && !isToggle(placeholder.key)"
                    [formControlName]="placeholder.key"
                    [placeholder]="placeholder.label"
                    (focus)="activeField = placeholder.key"
                    (blur)="activeField = ''"
                    required
                  />
                  
                  <div class="tile-glow"></div>
                </div>
              </div>

              <div class="console-actions">
                <button
                  type="submit"
                  [disabled]="form.invalid || generating"
                  class="nexus-generate-btn"
                  [class.generating]="generating"
                >
                  <div class="btn-content">
                    <mat-spinner *ngIf="generating" diameter="24" color="accent"></mat-spinner>
                    <mat-icon *ngIf="!generating">auto_awesome</mat-icon>
                    <span>{{ generating ? 'SYNCHRONIZING...' : i18n.t('generateContent') }}</span>
                  </div>
                  <div class="liquid-bg"></div>
                </button>
              </div>
            </form>
          </div>

          <!-- RESULT AREA (GLASS PAPER 2.0) -->
          <div
            *ngIf="generatedContent"
            class="result-card liquid-glass-heavy"
          >
            <div class="result-header">
               <div class="header-tag-group">
                  <div class="header-tag">GENERATED INTELLIGENCE</div>
                  <div class="header-stats">
                     <span>{{ wordCount }} WORDS</span>
                     <div class="stat-dot"></div>
                     <span>{{ readTime }} MIN READ</span>
                  </div>
               </div>
               <div class="result-actions">
                  <button class="post-btn" (click)="postToPlatform()" *ngIf="form.get('platform')?.value || form.get('socialMediaPlatform')?.value">
                    <mat-icon>send</mat-icon>
                    POST TO {{ (form.get('platform')?.value || form.get('socialMediaPlatform')?.value).toUpperCase() }}
                  </button>
                  <button class="action-icon-btn" (click)="copyToClipboard()" title="Copy to clipboard">
                    <mat-icon>content_copy</mat-icon>
                  </button>
                  <button class="action-icon-btn" title="Share intelligence">
                    <mat-icon>share</mat-icon>
                  </button>
               </div>
            </div>
            <div class="result-body glass-paper-v2">
               <div class="paper-mesh"></div>
               <div class="content-formatter">
                  <p *ngFor="let paragraph of formattedContent" class="output-p" @streamContent>
                    {{ paragraph }}
                  </p>
               </div>
            </div>
          </div>
        </div>

        <!-- CONNECTIVITY SIDEBAR (PULSE TIMELINE) -->
        <aside class="connectivity-sidebar liquid-glass-heavy">
           <div class="sidebar-header">
              <mat-icon>history</mat-icon>
              <h4>PULSE TIMELINE</h4>
              <button class="clear-history-btn" (click)="clearAgentHistory()" *ngIf="agentHistory.length > 0">
                 <mat-icon>delete_sweep</mat-icon>
              </button>
           </div>
           
           <div class="timeline-container custom-scrollbar">
              <div *ngIf="agentHistory.length === 0" class="empty-timeline">
                 <div class="empty-icon-pulse">
                    <mat-icon>history</mat-icon>
                 </div>
                 <p>Timeline is synchronized but empty.</p>
              </div>
              
              <div class="timeline-nodes">
                 <div class="timeline-line"></div>
                 <div *ngFor="let item of agentHistory; let i = index" class="timeline-node" [class.latest]="i === 0" (click)="loadFromHistory(item)">
                    <div class="node-pulse"></div>
                    <div class="node-content">
                       <div class="node-meta">
                          <span class="node-time">{{ item.createdAt | date:'shortTime' }}</span>
                          <span class="node-date">{{ item.createdAt | date:'MMM d' }}</span>
                       </div>
                       <p class="node-peek">{{ item.output | slice:0:55 }}...</p>
                       <div class="node-tags">
                          <span class="tag-pill" *ngIf="item.input?.platform">{{ item.input.platform }}</span>
                          <span class="tag-pill" *ngIf="item.input?.tone">{{ item.input.tone }}</span>
                       </div>
                    </div>
                    <div class="node-hover-reveal">
                       <mat-icon>arrow_forward</mat-icon>
                    </div>
                 </div>
              </div>
           </div>
        </aside>

      </div>

      <!-- LOADING STATE -->
      <div *ngIf="loading" class="nexus-loading-full">
         <div class="nexus-spinner"></div>
         <p>SYNCHRONIZING NEXUS...</p>
      </div>

    </div>
  `,
  styles: [`
    .nexus-executor-container {
      max-width: 1200px; margin: 0 auto; padding: 40px 24px 280px;
      display: flex; flex-direction: column; gap: 32px;
      min-height: 100vh;
    }

    /* Hero */
    .nexus-hero { display: flex; flex-direction: column; gap: 8px; }
    .hero-header-row { display: flex; justify-content: space-between; align-items: center; }
    .back-link-btn {
      display: flex; align-items: center; gap: 6px; background: none; border: none;
      color: var(--content-tertiary); font-weight: 700; cursor: pointer; transition: 0.2s; padding: 0; font-size: 0.9rem;
    }
    .back-link-btn:hover { color: var(--primary-blue); transform: translateX(-4px); }
    .category-badge {
      background: rgba(59, 130, 246, 0.1); color: #3b82f6;
      padding: 4px 12px; border-radius: 999px; font-weight: 900; font-size: 0.7rem; letter-spacing: 0.08em;
    }

    .hero-title { font-size: 3rem; font-weight: 900; margin: 0; color: var(--content-primary); letter-spacing: -0.02em; }
    .hero-subtitle { font-size: 1.1rem; color: var(--content-secondary); font-weight: 500; max-width: 750px; margin: 0; line-height: 1.5; }

    /* Layout */
    .nexus-console-layout { display: grid; grid-template-columns: 1fr 320px; gap: 24px; align-items: start; }

    /* Main Console */
    .nexus-main-console { display: flex; flex-direction: column; gap: 24px; }
    
    .nexus-console-card {
      padding: 32px; border-radius: 28px; display: flex; flex-direction: column; gap: 32px;
      position: relative; overflow: visible;
    }

    .console-header { display: flex; align-items: center; gap: 20px; }
    .icon-orb {
      width: 56px; height: 56px; border-radius: 16px; background: #3b82f6;
      display: flex; align-items: center; justify-content: center; color: white;
      box-shadow: 0 10px 25px rgba(59, 130, 246, 0.25);
    }
    .icon-orb mat-icon { font-size: 32px; width: 32px; height: 32px; }

    .header-text h3 { margin: 0; font-size: 0.75rem; font-weight: 900; color: var(--primary-blue); letter-spacing: 0.15em; text-transform: uppercase; }
    .header-text p { margin: 2px 0 0; font-size: 1rem; font-weight: 600; color: var(--content-secondary); }

    /* Form */
    .nexus-form { display: flex; flex-direction: column; gap: 32px; }
    .input-grid { 
        display: grid; 
        grid-template-columns: repeat(2, 1fr); 
        gap: 16px; 
    }

    .glass-input-tile {
      position: relative; display: flex; flex-direction: column; gap: 8px;
      padding: 14px 20px; background: var(--bg-hover); border-radius: 20px;
      border: 1px solid var(--border-glass); transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      z-index: 1;
    }
    
    .glass-input-tile.compact { grid-column: span 1; }
    .glass-input-tile:not(.compact) { grid-column: span 2; }

    .glass-input-tile.focused {
      background: var(--bg-surface); transform: translateY(-2px);
      box-shadow: 0 12px 30px rgba(59,130,246,0.1); border-color: var(--primary-blue);
      z-index: 100;
    }

    .glass-input-tile label { font-size: 0.65rem; font-weight: 900; color: var(--content-tertiary); text-transform: uppercase; letter-spacing: 0.1em; }
    .glass-input-tile input {
      border: none; background: none; font-size: 1.05rem; font-weight: 600; color: var(--content-primary); outline: none; padding: 0;
      width: 100%;
    }

    /* Dropdown */
    .select-container { position: relative; display: flex; align-items: center; }
    .dropdown-glow-arrow { position: absolute; right: 0; color: #cbd5e1; pointer-events: none; }
    .nexus-dropdown-peek {
        position: absolute; top: calc(100% + 14px); left: -2px; right: -2px;
        padding: 8px; border-radius: 20px; z-index: 200;
        display: flex; flex-direction: column; gap: 4px;
        box-shadow: 0 30px 70px rgba(0,0,0,0.2);
        background: var(--bg-surface);
        border: 1px solid var(--border-adaptive);
    }
    .nexus-dropdown-peek button {
        width: 100%; padding: 10px 16px; border: none; background: none;
        text-align: left; font-weight: 700; color: var(--content-secondary); font-size: 0.9rem;
        border-radius: 12px; cursor: pointer; transition: 0.2s;
    }
    .nexus-dropdown-peek button:hover { background: rgba(59,130,246,0.1); color: #3b82f6; }

    /* Switch */
    .toggle-container { display: flex; justify-content: space-between; align-items: center; padding: 4px 0; }
    .toggle-label { font-size: 0.75rem; font-weight: 900; color: #3b82f6; letter-spacing: 0.05em; }
    .nexus-switch {
        width: 48px; height: 26px; background: #e2e8f0; border-radius: 999px;
        position: relative; border: none; cursor: pointer; transition: 0.4s;
    }
    body.dark .nexus-switch { background: rgba(255,255,255,0.1); }
    .nexus-switch.active { background: var(--primary-blue); }
    .switch-handle {
        position: absolute; top: 3px; left: 3px; width: 20px; height: 20px;
        background: white; border-radius: 50%; box-shadow: 0 2px 5px rgba(0,0,0,0.2);
        transition: 0.4s cubic-bezier(0.68, -0.55, 0.265, 1.55);
    }
    .nexus-switch.active .switch-handle { left: calc(100% - 23px); }

    /* Button */
    .nexus-generate-btn {
      position: relative; padding: 20px 48px; border-radius: 20px; border: none;
      background: var(--content-primary); color: var(--bg-surface); font-weight: 900; font-size: 1.1rem;
      cursor: pointer; overflow: hidden; transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      width: 100%; max-width: 450px; margin: 0 auto; display: flex; align-items: center; justify-content: center;
    }
    .nexus-generate-btn:hover:not(:disabled) { transform: translateY(-4px); box-shadow: 0 20px 40px rgba(59,130,246,0.3); opacity: 0.9; }
    .nexus-generate-btn:active:not(:disabled) { transform: scale(0.98); }
    .btn-content { z-index: 2; position: relative; display: flex; align-items: center; gap: 12px; }

    /* Result Card (Glass Paper 2.0) */
    .result-card { 
        padding: 40px; border-radius: 32px; display: flex; flex-direction: column; gap: 24px; 
    }
    .header-tag-group { display: flex; flex-direction: column; gap: 4px; }
    .header-tag { font-size: 0.75rem; font-weight: 900; color: var(--primary-blue); letter-spacing: 0.15em; }
    .header-stats { display: flex; align-items: center; gap: 8px; font-size: 0.65rem; font-weight: 800; color: var(--content-tertiary); letter-spacing: 0.05em; }
    .stat-dot { width: 4px; height: 4px; border-radius: 50%; background: var(--border-adaptive); }
    
    .result-actions { display: flex; align-items: center; gap: 12px; }
    .post-btn {
        display: flex; align-items: center; gap: 10px; background: var(--primary-blue); border: none;
        color: white; font-weight: 900; font-size: 0.85rem; padding: 10px 24px; border-radius: 14px;
        cursor: pointer; transition: 0.2s cubic-bezier(0.4, 0, 0.2, 1);
        letter-spacing: 0.05em;
    }
    .post-btn:hover { opacity: 0.9; transform: translateY(-2px); box-shadow: 0 8px 20px rgba(59, 130, 246, 0.3); }
    .post-btn mat-icon { font-size: 18px; width: 18px; height: 18px; }

    .action-icon-btn {
        width: 40px; height: 40px; border-radius: 12px; background: var(--bg-hover);
        border: none; color: var(--primary-blue); display: flex; align-items: center; justify-content: center;
        cursor: pointer; transition: 0.2s;
    }
    .action-icon-btn:hover { background: var(--content-primary); color: var(--bg-surface); transform: translateY(-2px); }

    .result-body.glass-paper-v2 {
      background: var(--bg-surface-alt); border-radius: 28px; padding: 48px;
      border: 1px solid var(--border-adaptive); position: relative; overflow: hidden;
      box-shadow: inset 0 0 50px rgba(255,255,255,0.05);
    }

    .paper-mesh {
        position: absolute; top: 0; left: 0; width: 100%; height: 100%;
        background-image: 
            radial-gradient(circle at 20% 30%, rgba(59, 130, 246, 0.03) 0%, transparent 40%),
            radial-gradient(circle at 80% 70%, rgba(139, 92, 246, 0.03) 0%, transparent 40%);
        pointer-events: none;
    }

    .content-formatter { 
        color: var(--content-primary); line-height: 2; font-size: 1.25rem; font-weight: 500; 
        font-family: inherit; position: relative; z-index: 2;
    }
    .output-p { margin-bottom: 24px; letter-spacing: -0.01em; }
    .output-p:last-child { margin-bottom: 0; }

    /* Sidebar (Pulse Timeline) */
    .connectivity-sidebar { 
        padding: 24px; border-radius: 32px; height: 650px; 
        display: flex; flex-direction: column; gap: 24px; 
    }
    .sidebar-header { display: flex; align-items: center; gap: 12px; }
    .sidebar-header h4 { margin: 0; font-weight: 900; font-size: 0.85rem; letter-spacing: 0.1em; color: var(--primary-blue); flex: 1; }
    .clear-history-btn {
        background: none; border: none; color: #94a3b8; cursor: pointer;
        padding: 4px; border-radius: 6px; transition: 0.2s;
    }
    .clear-history-btn:hover { color: #ef4444; background: rgba(239, 68, 68, 0.08); }

    .timeline-container { flex: 1; overflow-y: auto; padding-right: 8px; }
    .timeline-nodes { position: relative; display: flex; flex-direction: column; gap: 24px; padding-left: 20px; }
    .timeline-line {
        position: absolute; left: 4px; top: 10px; bottom: 10px; width: 2px;
        background: linear-gradient(to bottom, var(--primary-blue) 0%, var(--border-adaptive) 100%);
        border-radius: 1px;
    }

    .timeline-node {
        position: relative; cursor: pointer; transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        padding: 16px; border-radius: 20px; background: var(--bg-surface-alt);
        border: 1px solid var(--border-adaptive); display: flex; align-items: center; gap: 20px;
    }
    
    .node-pulse {
        position: absolute; left: -19px; top: 22px; width: 10px; height: 10px;
        border-radius: 50%; background: var(--primary-blue); border: 3px solid var(--bg-surface);
        z-index: 2; box-shadow: 0 0 0 rgba(59,130,246,0.4);
        transition: 0.3s;
    }
    
    .timeline-node.latest .node-pulse { animation: nodePulse 2s infinite; }
    @keyframes nodePulse { 0% { box-shadow: 0 0 0 0 rgba(59,130,246,0.6); } 70% { box-shadow: 0 0 0 8px rgba(59,130,246,0); } 100% { box-shadow: 0 0 0 0 rgba(59,130,246,0); } }

    .timeline-node:hover {
        background: var(--bg-surface); border-color: var(--primary-blue); transform: translateX(8px);
        box-shadow: 0 10px 25px rgba(0,0,0,0.05);
    }
    
    .timeline-node:hover .node-pulse { transform: scale(1.5); }

    .node-content { flex: 1; display: flex; flex-direction: column; gap: 6px; }
    .node-meta { display: flex; gap: 8px; align-items: center; }
    .node-time { font-size: 0.75rem; font-weight: 900; color: var(--primary-blue); }
    .node-date { font-size: 0.7rem; font-weight: 700; color: var(--content-tertiary); text-transform: uppercase; }
    
    .node-peek { margin: 0; font-size: 0.9rem; color: var(--content-secondary); line-height: 1.4; font-weight: 600; }

    .node-tags { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
    .tag-pill {
        padding: 2px 8px; border-radius: 999px; background: rgba(59, 130, 246, 0.08);
        color: #3b82f6; font-size: 0.65rem; font-weight: 800; text-transform: uppercase;
    }

    .node-hover-reveal {
        opacity: 0; transform: translateX(-10px); transition: 0.3s;
        color: #3b82f6;
    }
    .timeline-node:hover .node-hover-reveal { opacity: 1; transform: translateX(0); }

    .empty-timeline {
        padding: 60px 0; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 16px;
    }
    .empty-icon-pulse {
        width: 60px; height: 60px; border-radius: 50%; background: rgba(59, 130, 246, 0.05);
        display: flex; align-items: center; justify-content: center; color: #cbd5e1;
    }
    .empty-timeline p { font-weight: 800; color: #94a3b8; font-size: 0.9rem; margin: 0; }

    /* Premium Loading State */
    .nexus-loading-full {
      position: absolute; top: 0; left: 0; right: 0; bottom: 0;
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px;
      z-index: 1000;
      background: var(--bg-main);
      animation: fadeIn 0.4s ease-out;
    }
    
    .nexus-spinner {
      width: 64px; height: 64px;
      border: 4px solid rgba(59, 130, 246, 0.1);
      border-top-color: var(--primary-blue);
      border-radius: 50%;
      animation: spin 1s cubic-bezier(0.68, -0.55, 0.265, 1.55) infinite;
      box-shadow: 0 0 30px rgba(59, 130, 246, 0.2);
    }
    
    .nexus-loading-full p {
      font-size: 1rem; font-weight: 900; color: var(--primary-blue);
      letter-spacing: 0.2em; text-transform: uppercase;
      animation: pulseOpacity 1.5s infinite alternate;
    }
    
    @keyframes pulseOpacity {
      from { opacity: 0.6; transform: scale(0.98); }
      to { opacity: 1; transform: scale(1.02); }
    }

    @keyframes spin { 
      100% { transform: rotate(360deg); } 
    }

    @media (max-width: 1000px) {
      .nexus-console-layout { grid-template-columns: 1fr; }
      .input-grid { grid-template-columns: 1fr; }
    }
  `]
})
export class AgentExecutorComponent implements OnInit, OnDestroy {
  agent: Agent | null = null;
  loading = true;
  generating = false;
  generatedContent: string | null = null;
  form: FormGroup;
  activeField = '';
  agentHistory: AgentHistory[] = [];
  private destroy$ = new Subject<void>();

  private optionsMap: Record<string, string[]> = {
    'platform': ['Instagram', 'Twitter', 'LinkedIn', 'Facebook', 'TikTok', 'YouTube', 'Reddit'],
    'tone': ['Professional', 'Creative', 'Witty', 'Aggressive', 'Empathetic', 'Minimalist', 'Sarcastic'],
    'socialMediaPlatform': ['Instagram', 'Twitter', 'LinkedIn', 'Facebook', 'TikTok'],
    'toneOfVoice': ['Professional', 'Creative', 'Witty', 'Formal', 'Casual']
  };

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private apiService: ApiService,
    private fb: FormBuilder,
    private snackBar: MatSnackBar,
    private historyService: HistoryService,
    private authService: AuthService,
    public i18n: I18nService
  ) {
    this.form = this.fb.group({});
  }

  ngOnInit(): void {
    this.route.params.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      const agentId = params['id'];
      if (agentId) {
        this.loadAgent(agentId);
        this.loadAgentHistory(agentId);
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get formattedContent(): string[] {
    if (!this.generatedContent) return [];
    return this.generatedContent.split('\\n').filter(p => p.trim().length > 0);
  }

  private cleanOutput(text: string): string {
    let cleaned = text.trim();
    // Remove leading/trailing quotes if they exist
    if ((cleaned.startsWith('"') && cleaned.endsWith('"')) || (cleaned.startsWith("'") && cleaned.endsWith("'"))) {
      cleaned = cleaned.substring(1, cleaned.length - 1);
    }
    return cleaned.trim();
  }

  get wordCount(): number {
    if (!this.generatedContent) return 0;
    return this.generatedContent.split(/\\s+/).length;
  }

  get readTime(): number {
    return Math.max(1, Math.ceil(this.wordCount / 200));
  }

  private loadAgent(agentId: string): void {
    this.loading = true;
    this.apiService.getAgentById(agentId).subscribe({
      next: (agent: Agent) => {
        this.agent = agent;
        this.setupForm();
        this.loading = false;
      },
      error: (error: any) => {
        console.error('Error loading agent:', error);
        this.loading = false;
      },
    });
  }

  private loadAgentHistory(agentId: string): void {
    if (this.authService.isLoggedInAsGuest() || !this.authService.hasToken()) return;
    
    this.historyService.getHistory().pipe(
      map(history => history.filter(h => h.agentId === agentId).reverse().slice(0, 8))
    ).subscribe({
      next: (history) => {
        this.agentHistory = history;
      }
    });
  }

  private setupForm(): void {
    if (!this.agent) return;

    const formControls: { [key: string]: any } = {};
    this.agent.placeholders.forEach((placeholder) => {
      const defaultValue = this.isToggle(placeholder.key) ? false : '';
      formControls[placeholder.key] = [defaultValue, Validators.required];
    });

    this.form = this.fb.group(formControls);
  }

  isCompact(key: string): boolean {
    const compactKeys = ['platform', 'tone', 'cta', 'socialMediaPlatform', 'toneOfVoice', 'emoji', 'emojis'];
    return compactKeys.some(ck => key.toLowerCase().includes(ck));
  }

  isSelectable(key: string): boolean {
    return !!this.optionsMap[key] || !!this.optionsMap[this.normalizeKey(key)];
  }

  isToggle(key: string): boolean {
    const k = key.toLowerCase();
    return k.includes('cta') || k.includes('calltoaction') || k.includes('emoji');
  }

  getOptions(key: string): string[] {
    return this.optionsMap[key] || this.optionsMap[this.normalizeKey(key)] || [];
  }

  private normalizeKey(key: string): string {
    const k = key.toLowerCase();
    if (k.includes('platform')) return 'platform';
    if (k.includes('tone')) return 'tone';
    return key;
  }

  selectOption(key: string, value: string) {
    this.form.get(key)?.setValue(value);
    this.activeField = '';
  }

  toggleField(key: string) {
    const current = this.form.get(key)?.value;
    this.form.get(key)?.setValue(!current);
  }

  onFieldBlur(key: string) {
    setTimeout(() => {
        if (this.activeField === key) this.activeField = '';
    }, 200);
  }

  clearAgentHistory() {
    this.snackBar.open('Agent history cleared.', 'Close', { duration: 2000 });
    // In a real app, this would call a service to delete records for this agentId
    this.agentHistory = [];
  }

  onSubmit(): void {
    if (this.form.invalid || !this.agent) return;

    if (this.authService.isLoggedInAsGuest() && this.authService.getGuestUsage() >= 3) {
       this.snackBar.open('Neural Limit Reached. Please Finalize your Identity (Register/Login) to continue.', 'Close', { duration: 5000 });
       return;
    }

    this.generating = true;
    this.generatedContent = null;

    let prompt = this.agent.promptTemplate;
    const formValues = { ...this.form.value };

    Object.keys(formValues).forEach(key => {
        if (typeof formValues[key] === 'boolean') {
            formValues[key] = formValues[key] ? 'Yes, please include it' : 'No, omit it';
        }
    });

    this.agent.placeholders.forEach((placeholder) => {
      const value = formValues[placeholder.key];
      prompt = prompt.replace(new RegExp(`{${placeholder.key}}`, 'g'), value);
    });

    this.apiService.generateContent(prompt).subscribe({
      next: (response: { content: string }) => {
        this.generatedContent = this.cleanOutput(response.content);
        this.generating = false;
        
        if (this.authService.isLoggedIn() && this.agent && !this.authService.isLoggedInAsGuest()) {
          this.historyService
            .createHistory({
              agentId: this.agent.id,
              agentName: this.agent.name,
              agentCategory: this.agent.category,
              input: this.form.value,
              output: this.generatedContent,
            })
            .subscribe({ 
                next: () => this.loadAgentHistory(this.agent!.id)
            });
        }
        
        if (this.authService.isLoggedInAsGuest()) {
           this.authService.incrementGuestUsage();
        }
      },
      error: (error: any) => {
        console.error('Error generating content:', error);
        this.snackBar.open('Neural link error. Resetting...', 'Close', { duration: 3000 });
        this.generating = false;
      },
    });
  }

  postToPlatform(): void {
    if (!this.generatedContent) return;
    
    const platform = (this.form.get('platform')?.value || this.form.get('socialMediaPlatform')?.value || '').toLowerCase();
    const text = this.generatedContent;
    
    if (platform === 'twitter' || platform === 'x') {
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank');
    } else {
      // For others, we simulate dispatch
      this.snackBar.open(`Dispatched to ${platform.toUpperCase()} via Neural Link.`, 'Close', { duration: 3000 });
    }
    
    // Smooth scroll to top to see feedback if needed
    // window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  loadFromHistory(item: AgentHistory) {
    this.generatedContent = this.cleanOutput(item.output);
    this.form.patchValue(item.input);
    this.snackBar.open('Neural session recovered.', 'Close', { duration: 2000 });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  copyToClipboard(): void {
    if (this.generatedContent) {
      navigator.clipboard.writeText(this.generatedContent).then(() => {
        this.snackBar.open('Intelligence copied.', 'Close', {
          duration: 2000,
        });
      });
    }
  }
}
