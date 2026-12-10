import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';
import { HistoryService, AgentHistory } from '../services/history.service';
import { I18nService } from '../services/i18n.service';

@Component({
  selector: 'app-history-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, MatIconModule, MatProgressSpinnerModule],
  animations: [
    trigger('staggerPanel', [
      transition(':enter', [
        query('.detail-panel', [
          style({ opacity: 0, transform: 'translateY(30px)', filter: 'blur(10px)' }),
          stagger(100, [
            animate('800ms cubic-bezier(0.16, 1, 0.3, 1)', style({ opacity: 1, transform: 'translateY(0)', filter: 'blur(0px)' }))
          ])
        ], { optional: true })
      ])
    ])
  ],
  template: `

    <div class="history-detail-nexus" *ngIf="history" [@staggerPanel] [attr.dir]="i18n.dir">
      
      <!-- Premium Header / Breadcrumbs -->
      <nav class="detail-nav">
        <button class="back-btn nexus-glass" routerLink="/history">
          <mat-icon>keyboard_backspace</mat-icon>
          <span>Neural Archives</span>
        </button>
        <div class="record-id-chip nexus-glass">
          <span class="label">UUID:</span>
          <code>#{{ history.id }}</code>
        </div>
      </nav>

      <header class="detail-header fade-in">
        <div class="header-main">
          <div class="agent-icon-large nexus-glass">
             <mat-icon>{{ getAgentIcon(history.agentCategory) }}</mat-icon>
          </div>
          <div class="header-title-block">
             <div class="category-tag">{{ history.agentCategory || 'Neural Assistant' }}</div>
             <h1 class="agent-name">{{ history.agentName }}</h1>
             <div class="time-stamp">
                <mat-icon>schedule</mat-icon>
                <span>Synchronized on {{ history.createdAt | date : 'MMMM d, YYYY' }} at {{ history.createdAt | date : 'HH:mm' }}</span>
             </div>
          </div>
        </div>
      </header>

      <div class="detail-grid">
        
        <!-- Left: Intelligence Metadata -->
        <aside class="detail-aside detail-panel nexus-glass">
           <h3 class="panel-title"><mat-icon>analytics</mat-icon> Registry Data</h3>
           <div class="registry-list">
              <div class="registry-item">
                 <span class="reg-label">Pathway ID</span>
                 <span class="reg-val">#{{ history.agentId.slice(0, 12) }}</span>
              </div>
              <div class="registry-item">
                 <span class="reg-label">Status</span>
                 <span class="reg-val status-active">Stored</span>
              </div>
              <div class="registry-item">
                 <span class="reg-label">Last Modified</span>
                 <span class="reg-val">{{ history.updatedAt | date : 'medium' }}</span>
              </div>
           </div>
           
           <div class="action-stack">
              <button class="action-pill delete" (click)="delete()" [disabled]="deleting">
                <mat-icon *ngIf="!deleting">delete_outline</mat-icon>
                <mat-progress-spinner *ngIf="deleting" mode="indeterminate" diameter="18"></mat-progress-spinner>
                <span>De-archive</span>
              </button>
           </div>
        </aside>

        <!-- Right: Content Panels -->
        <main class="detail-main">
          
          <!-- Input Parameters -->
          <section class="detail-panel nexus-glass">
            <h3 class="panel-title"><mat-icon>input</mat-icon> Input Parameters</h3>
            
            <div class="input-grid" *ngIf="!showRawInput">
               <div *ngFor="let key of inputKeys()" class="input-item">
                  <span class="input-key">{{ key }}</span>
                  <div class="input-val">{{ history.input[key] }}</div>
               </div>
            </div>

            <div class="raw-code-block" *ngIf="showRawInput">
               <pre><code>{{ history.input | json }}</code></pre>
            </div>

            <button class="toggle-raw-btn" (click)="showRawInput = !showRawInput">
               {{ showRawInput ? 'Show Visual Grid' : 'Show Raw Data' }}
            </button>
          </section>

          <!-- Agent Response / Output -->
          <section class="detail-panel nexus-glass output-panel">
            <div class="panel-header-actions">
              <h3 class="panel-title"><mat-icon>psychology</mat-icon> Neural Output</h3>
              <div class="header-tools">
                <button class="mode-toggle" (click)="editMode = !editMode">
                  <mat-icon>{{ editMode ? 'visibility' : 'edit' }}</mat-icon>
                  <span>{{ editMode ? 'Read' : 'Edit' }}</span>
                </button>
                <button class="copy-btn" (click)="copyOutput()" [class.success]="copied">
                   <mat-icon>{{ copied ? 'done' : 'content_copy' }}</mat-icon>
                   <span>{{ copied ? 'Copied' : 'Copy' }}</span>
                </button>
              </div>
            </div>

            <div class="output-content">
               <!-- Read Mode: Formatted Output -->
               <div *ngIf="!editMode" class="formatted-output custom-scrollbar" [innerHTML]="formatOutput(editableOutput)"></div>
               
               <!-- Edit Mode: Textarea -->
               <textarea 
                  *ngIf="editMode"
                  class="nexus-textarea" 
                  [(ngModel)]="editableOutput" 
                  placeholder="Analyze and refine..."></textarea>
            </div>

            <div class="panel-footer" *ngIf="editMode">
               <div class="save-status" *ngIf="success">
                  <mat-icon>cloud_done</mat-icon>
                  <span>Memory Updated</span>
               </div>
               <button class="save-btn-large" (click)="save()" [disabled]="saving">
                  <mat-icon *ngIf="!saving">auto_fix_high</mat-icon>
                  <mat-progress-spinner *ngIf="saving" mode="indeterminate" diameter="20"></mat-progress-spinner>
                  <span>Commit Refinements</span>
               </button>
            </div>
          </section>

        </main>
      </div>
    </div>

    <div *ngIf="loading" class="history-loading-nexus">
       <mat-progress-spinner mode="indeterminate" diameter="48"></mat-progress-spinner>
       <span>Decoding Memory Segment...</span>
    </div>

    <div *ngIf="!loading && !history" class="history-empty-nexus nexus-glass">
       <mat-icon>warning</mat-icon>
       <h3>Archive Corrupted or Not Found</h3>
       <button class="nexus-btn-primary" routerLink="/history">Return to Library</button>
    </div>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; overflow-x: hidden; padding-bottom: 120px; }
    
    .history-detail-nexus { max-width: 1200px; margin: 40px auto; padding: 0 24px; display: flex; flex-direction: column; gap: 32px; }

    /* Navigation */
    .detail-nav { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
    .back-btn { display: flex; align-items: center; gap: 10px; padding: 12px 20px; border-radius: 14px; color: var(--nexus-primary); font-weight: 800; border: none; cursor: pointer; transition: 0.3s; }
    .back-btn:hover { transform: translateX(-8px); background: white; }
    .record-id-chip { padding: 8px 16px; border-radius: 10px; display: flex; gap: 8px; align-items: center; }
    .record-id-chip .label { font-size: 0.65rem; font-weight: 900; color: var(--content-tertiary); text-transform: uppercase; }
    .record-id-chip code { font-family: 'Fira Code', monospace; font-size: 0.75rem; color: var(--content-secondary); }

    /* Header */
    .detail-header { display: flex; align-items: center; gap: 24px; padding: 40px; }
    .header-main { display: flex; align-items: center; gap: 32px; }
    .agent-icon-large { width: 80px; height: 80px; border-radius: 24px; background: rgba(59, 130, 246, 0.1); color: var(--nexus-primary); display: flex; align-items: center; justify-content: center; position: relative; }
    .agent-icon-large mat-icon { font-size: 40px; width: 40px; height: 40px; }
    
    .header-title-block { display: flex; flex-direction: column; gap: 4px; }
    .category-tag { font-size: 0.65rem; font-weight: 900; text-transform: uppercase; color: var(--nexus-secondary); letter-spacing: 0.1em; }
    .agent-name { font-size: 2.8rem; font-weight: 950; letter-spacing: -0.04em; margin: 0; color: var(--content-primary); line-height: 1; }
    .time-stamp { display: flex; align-items: center; gap: 8px; font-size: 0.85rem; color: var(--content-tertiary); font-weight: 600; margin-top: 8px; }
    .time-stamp mat-icon { font-size: 16px; width: 16px; height: 16px; }

    /* Grid Layout */
    .detail-grid { display: grid; grid-template-columns: 320px 1fr; gap: 32px; align-items: start; }
    .detail-panel { padding: 24px; border-radius: 28px; border: 1px solid var(--border-adaptive); background: var(--bg-surface-alt); }
    .panel-title { font-size: 0.75rem; font-weight: 900; text-transform: uppercase; letter-spacing: 0.08em; color: var(--content-primary); display: flex; align-items: center; gap: 10px; margin: 0 0 20px 0; }
    .panel-title mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--nexus-primary); opacity: 0.7; }

    /* Aside Components */
    .registry-list { display: flex; flex-direction: column; gap: 16px; margin-bottom: 32px; }
    .registry-item { display: flex; flex-direction: column; gap: 2px; }
    .reg-label { font-size: 0.65rem; font-weight: 800; color: var(--content-tertiary); text-transform: uppercase; }
    .reg-val { font-size: 0.9rem; font-weight: 700; color: var(--content-secondary); }
    .status-active { color: #10b981; display: flex; align-items: center; gap: 6px; }
    .status-active::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; box-shadow: 0 0 10px currentColor; }
    
    .action-stack { display: flex; flex-direction: column; gap: 12px; }
    .action-pill { border: none; padding: 14px 20px; border-radius: 14px; font-weight: 800; font-size: 0.9rem; cursor: pointer; display: flex; align-items: center; gap: 12px; transition: 0.3s; }
    .action-pill.delete { background: #fef2f2; color: #ef4444; }
    .action-pill.delete:hover { background: #fee2e2; color: #dc2626; transform: translateY(-3px); }

    /* Main Content Components */
    .detail-main { display: flex; flex-direction: column; gap: 32px; }
    
    .input-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }
    .input-item { padding: 16px; background: var(--bg-hover); border-radius: 16px; border: 1px solid var(--border-glass); }
    .input-key { font-size: 0.65rem; font-weight: 900; color: var(--primary-blue); text-transform: uppercase; margin-bottom: 4px; display: block; }
    .input-val { font-weight: 600; color: var(--content-primary); font-size: 1rem; }
    
    .raw-code-block { background: #1e293b; color: #94a3b8; padding: 20px; border-radius: 16px; font-family: 'Fira Code', monospace; font-size: 0.85rem; overflow-x: auto; }
    .raw-code-block pre { margin: 0; }
    
    .toggle-raw-btn { background: none; border: none; color: var(--nexus-primary); font-size: 0.75rem; font-weight: 800; cursor: pointer; margin-top: 16px; text-transform: uppercase; }

    .output-panel { min-height: 500px; display: flex; flex-direction: column; }
    .panel-header-actions { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; }
    
    .header-tools { display: flex; gap: 12px; }
    .mode-toggle, .copy-btn { background: var(--bg-hover); color: var(--content-secondary); border: none; padding: 8px 16px; border-radius: 12px; display: flex; align-items: center; gap: 8px; font-size: 0.75rem; font-weight: 800; cursor: pointer; transition: 0.3s; }
    .mode-toggle:hover { background: var(--bg-surface); color: var(--primary-blue); transform: translateY(-2px); }
    .copy-btn { background: var(--content-primary); color: var(--bg-surface); }
    .copy-btn.success { background: #10b981; }
    
    .output-content { flex: 1; margin-bottom: 24px; position: relative; display: flex; flex-direction: column; }
    .formatted-output { flex: 1; padding: 32px; background: var(--bg-surface); border: 2px solid var(--border-adaptive); border-radius: 20px; color: var(--content-secondary); font-size: 1.15rem; line-height: 1.7; overflow-y: auto; max-height: 600px; }
    .formatted-output b { color: var(--content-primary); font-weight: 900; }
    .formatted-output ul { padding-left: 20px; margin: 16px 0; }
    .formatted-output li { margin-bottom: 8px; }
    .formatted-output br { margin-bottom: 8px; display: block; content: ""; }
    
    .nexus-textarea { width: 100%; height: 100%; min-height: 450px; background: var(--bg-surface); border: 2px solid var(--primary-blue); border-radius: 20px; padding: 24px; font-size: 1.1rem; line-height: 1.6; color: var(--content-primary); font-family: inherit; resize: vertical; transition: all 0.3s; }
    .nexus-textarea:focus { outline: none; background: var(--bg-surface); border-color: var(--primary-blue); box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1); }

    .panel-footer { display: flex; align-items: center; justify-content: flex-end; gap: 24px; padding-top: 24px; border-top: 1px solid rgba(0,0,0,0.03); }
    .save-status { display: flex; align-items: center; gap: 8px; color: #10b981; font-weight: 800; font-size: 0.85rem; }
    .save-status mat-icon { font-size: 18px; width: 18px; height: 18px; }
    
    .save-btn-large { background: var(--content-primary); color: var(--bg-surface); border: none; padding: 16px 32px; border-radius: 16px; font-weight: 900; font-size: 1rem; cursor: pointer; display: flex; align-items: center; gap: 12px; transition: 0.3s; }
    .save-btn-large:hover { transform: translateY(-4px); box-shadow: 0 12px 24px rgba(0,0,0,0.15); opacity: 0.95; }
    .save-btn-large:disabled { opacity: 0.6; cursor: not-allowed; }

    @media (max-width: 900px) {
      .detail-grid { grid-template-columns: 1fr; }
      .detail-aside { order: 2; }
      .detail-main { order: 1; }
      .agent-name { font-size: 2rem; }
    }

    .history-loading-nexus { display: flex; flex-direction: column; align-items: center; gap: 16px; margin: 120px 0; font-weight: 800; color: #94a3b8; letter-spacing: 0.05em; text-transform: uppercase; font-size: 0.75rem; }

  `]
})
export class HistoryDetailComponent implements OnInit {
  history: AgentHistory | null = null;
  editableOutput = '';
  loading = true;
  saving = false;
  deleting = false;
  error: string | null = null;
  success = false;
  copied = false;
  showRawInput = false;
  editMode = false;

  constructor(
    private historyService: HistoryService,
    private route: ActivatedRoute,
    private router: Router,
    public i18n: I18nService
  ) {}

  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.historyService.getHistoryById(id).subscribe({
        next: (data) => {
          this.history = data;
          this.editableOutput = data.output;
          this.loading = false;
        },
        error: () => {
          this.loading = false;
          this.error = 'Memory segment unreachable.';
        },
      });
    } else {
      this.loading = false;
      this.error = 'Invalid pathway ID.';
    }
  }

  inputKeys() {
    if (!this.history || !this.history.input) return [];
    return Object.keys(this.history.input);
  }

  getAgentIcon(category?: string): string {
    const cat = category?.toLowerCase() || '';
    if (cat.includes('marketing')) return 'campaign';
    if (cat.includes('content')) return 'edit_note';
    if (cat.includes('code') || cat.includes('dev')) return 'terminal';
    if (cat.includes('seo')) return 'search_insights';
    if (cat.includes('social')) return 'share';
    return 'smart_toy';
  }

  formatOutput(text: string): string {
    if (!text) return '';
    let html = text
      .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
      .replace(/\*(.*?)\*/g, '<i>$1</i>')
      .replace(/`(.*?)`/g, '<code>$1</code>')
      .replace(/^\s*-\s+(.*)$/gm, '<li>$1</li>');
    
    if (html.includes('<li>')) {
      html = `<ul>${html}</ul>`.replace(/<\/li>\s*<ul>/g, '</li>').replace(/<\/ul>\s*<li>/g, '<li>');
    }
    return html.replace(/\n/g, '<br>');
  }

  copyOutput() {
    if (!this.editableOutput) return;
    navigator.clipboard.writeText(this.editableOutput).then(() => {
      this.copied = true;
      setTimeout(() => this.copied = false, 2000);
    });
  }

  save() {
    if (!this.history) return;
    this.saving = true;
    this.historyService
      .updateHistory(this.history.id, { output: this.editableOutput })
      .subscribe({
        next: (data) => {
          this.history = data;
          this.editableOutput = data.output;
          this.saving = false;
          this.success = true;
          setTimeout(() => (this.success = false), 3000);
        },
        error: () => {
          this.saving = false;
          this.error = 'Sync failed. Delta loss detected.';
        },
      });
  }

  delete() {
    if (!this.history) return;
    if (!confirm('Permanent de-archiving cannot be undone. Proceed?')) return;
    
    this.deleting = true;
    this.historyService.deleteHistory(this.history.id).subscribe({
      next: () => {
        this.deleting = false;
        this.router.navigate(['/history']);
      },
      error: () => {
        this.deleting = false;
        this.error = 'Deletion failed. Registry locked.';
      },
    });
  }
}
