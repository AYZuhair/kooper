import { Component, OnInit } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';
import { HistoryService, AgentHistory, ChatSession } from '../services/history.service';
import { ApiService } from '../services/api.service';
import { I18nService } from '../services/i18n.service';

@Component({
  selector: 'app-history-list',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, MatIconModule, MatProgressSpinnerModule],
  animations: [
    trigger('streamContent', [
      transition(':enter', [
        style({ opacity: 0, filter: 'var(--blur-subtle)', transform: 'translateY(8px)' }),
        animate('400ms 100ms ease-out', style({ opacity: 1, filter: 'blur(0)', transform: 'translateY(0)' }))
      ])
    ]),
    trigger('staggerEntry', [
      transition(':enter', [
        query('.record-card, .nexus-header, .control-deck', [
          style({ opacity: 0, transform: 'translateY(20px)', filter: 'var(--blur-subtle)' }),
          stagger(50, [
            animate('600ms cubic-bezier(0.16, 1, 0.3, 1)', style({ opacity: 1, transform: 'translateY(0)', filter: 'blur(0px)' }))
          ])
        ], { optional: true })
      ])
    ])
  ],
  template: `
    
    <div class="history-nexus-container" [@staggerEntry] [attr.dir]="i18n.dir">
      
      <!-- Operational Brief Header -->
      <header class="nexus-header liquid-glass-heavy">
        <div class="header-main">
          <div class="radar-scan-mini">
             <mat-icon>history</mat-icon>
          </div>
          <div class="header-text">
            <h1 class="nexus-title">{{ i18n.t('agentUsageHistoryTitle') }}</h1>
            <p class="nexus-subtitle">Synchronizing with <b>{{ history.length }}</b> neural records across <b>{{ getUniqueAgentsCount() }}</b> specialized pathways.</p>
          </div>
        </div>
        
        <div class="header-stats">
          <div class="stat-pill">
            <mat-icon class="blue">auto_fix_high</mat-icon>
            <div class="stat-info">
              <span class="stat-val">{{ stats.totalInvocations }}</span>
              <span class="stat-label">Invocations</span>
            </div>
          </div>
          <div class="stat-pill">
            <mat-icon class="purple">psychology</mat-icon>
            <div class="stat-info">
              <span class="stat-val">{{ stats.activeAgents }}</span>
              <span class="stat-label">Active Agents</span>
            </div>
          </div>
          
          <div class="header-actions">
            <!-- Sync/Refresh -->
            <button class="action-btn-mini nexus-glass" (click)="loadHistory()" [disabled]="loading" title="Sync Records">
              <mat-icon [class.spinner]="loading">sync</mat-icon>
            </button>
            
            <!-- Clear All Logic -->
            <div class="clear-confirm-wrapper" [class.active]="confirmClearAll">
               <button *ngIf="!confirmClearAll" class="action-btn-mini danger nexus-glass" (click)="toggleClearConfirm()" title="Purge History">
                 <mat-icon>delete_sweep</mat-icon>
               </button>
               
               <div *ngIf="confirmClearAll" class="confirm-box nexus-glass-heavy">
                 <span class="confirm-text">Purge all records?</span>
                 <div class="confirm-btns">
                    <button class="confirm-yes" (click)="clearAll()" [disabled]="clearing">
                      <mat-icon *ngIf="!clearing">check</mat-icon>
                      <mat-progress-spinner *ngIf="clearing" mode="indeterminate" diameter="16"></mat-progress-spinner>
                    </button>
                    <button class="confirm-no" (click)="toggleClearConfirm()">
                      <mat-icon>close</mat-icon>
                    </button>
                 </div>
               </div>
            </div>
          </div>
        </div>
      </header>

      <!-- Neural Tabs Sub-Navigation -->
      <div class="neural-tabs nexus-glass">
         <div class="n-tab" [class.active]="activeTab === 'analytics'" (click)="activeTab = 'analytics'">
            <mat-icon>insert_chart_outlined</mat-icon>
            <span>Analytics & Quota</span>
         </div>
         <div class="n-tab" [class.active]="activeTab === 'chats'" (click)="activeTab = 'chats'">
            <mat-icon>forum</mat-icon>
            <span>Chat Transcripts</span>
         </div>
         <div class="n-tab" [class.active]="activeTab === 'executions'" (click)="activeTab = 'executions'">
            <mat-icon>api</mat-icon>
            <span>Agent Executions</span>
         </div>
         <div class="n-tab" [class.active]="activeTab === 'memory'" (click)="activeTab = 'memory'">
            <mat-icon>hub</mat-icon>
            <span>Cognitive Lattice</span>
         </div>
      </div>

      <!-- Advanced Operations: Neural Quota Analytics -->
      <section class="usage-analytics-panel nexus-glass" *ngIf="activeTab === 'analytics' && tokenUsage">
        <div class="analytics-header">
           <mat-icon class="green">data_usage</mat-icon>
           <div class="an-head-txt">
              <h3>Neural Resource Analytics</h3>
              <p>Weekly Token Quota Allocation & detailed agent-level consumption breakdown</p>
           </div>
           <div class="quota-summary">
              <div class="q-ring-box">
                <svg class="q-ring" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="8"></circle>
                  <circle cx="50" cy="50" r="45" fill="none" 
                          stroke="url(#purpleGrad)" 
                          stroke-width="8" stroke-linecap="round" 
                          stroke-dasharray="283" 
                          [attr.stroke-dashoffset]="283 - (parseFloat($any(tokenUsage).dashArray.split(' ')[0]) || 0)">
                  </circle>
                  <defs>
                    <linearGradient id="purpleGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stop-color="#3b82f6" />
                      <stop offset="100%" stop-color="#8b5cf6" />
                    </linearGradient>
                  </defs>
                </svg>
                <div class="q-ring-center">
                  <span class="q-pct">{{ tokenUsage.percentUsed | number:'1.0-0' }}%</span>
                </div>
              </div>
              <div class="q-detail">
                 <span class="q-vol">{{ tokenUsage.totalUsed | number }} / {{ tokenUsage.limit | number }}</span>
                 <span class="q-lab">Tokens Utilized</span>
                 <span class="q-reset">Reset on {{ tokenUsage.nextReset | date:'mediumDate' }}</span>
              </div>
           </div>
        </div>

        <div class="agent-distribution">
           <h4>Pathway Distribution Profiles</h4>
           <div class="distribution-grid">
              
              <div class="dist-card" *ngFor="let agent of tokenUsage.agents">
                 <div class="dist-icon">
                    <mat-icon [class]="agent.category || 'blue'">{{ getAgentIcon(agent.category) }}</mat-icon>
                 </div>
                 <div class="dist-info">
                    <div class="dist-top">
                       <span class="dist-name">{{ agent.name }}</span>
                       <span class="dist-cat">{{ agent.category || 'assistant' }}</span>
                    </div>
                    <div class="dist-metrics">
                       <div class="d-metric">
                          <span class="d-val">{{ agent.tokens | number }}</span>
                          <span class="d-lab">Tokens</span>
                       </div>
                       <div class="d-metric">
                          <span class="d-val">{{ agent.invocations | number }}</span>
                          <span class="d-lab">Calls</span>
                       </div>
                    </div>
                    <div class="dist-bar-bg">
                       <div class="dist-bar-fill" [style.width.%]="agent.percentage" 
                            [style.background]="getCategoryColor(agent.category)"></div>
                    </div>
                 </div>
                 <div class="dist-pct">{{ agent.percentage | number:'1.0-1' }}%</div>
              </div>

           </div>
        </div>
      </section>

      <div *ngIf="activeTab === 'executions'">
        <!-- Advanced Control Deck -->
        <section class="control-deck nexus-glass">
          <div class="search-box">
            <mat-icon>search</mat-icon>
            <input type="text" [(ngModel)]="searchTerm" (input)="filterHistory()" placeholder="Search neural archives...">
          </div>
          
          <div class="filter-group">
            <div class="filter-item">
              <mat-icon>sort</mat-icon>
              <select [(ngModel)]="sortBy" (change)="filterHistory()">
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="agent">Agent Name</option>
              </select>
            </div>
            <div class="filter-item">
              <mat-icon>category</mat-icon>
              <select [(ngModel)]="filterCategory" (change)="filterHistory()">
                <option value="all">All Pathways</option>
                <option *ngFor="let cat of categories" [value]="cat">{{ cat }}</option>
              </select>
            </div>
          </div>
        </section>

        <!-- --- Multi-Selection System --->
        <div *ngIf="loading" class="usage-analytics-panel nexus-glass" style="display: flex; gap: 24px; margin-top: 24px;">
           <div class="sk-avatar" style="width: 80px; height: 80px; border-radius: 20px;"></div>
           <div style="flex: 1; display: flex; flex-direction: column; gap: 12px;">
              <div class="sk-line thick" style="width: 40%"></div>
              <div class="sk-line long"></div>
           </div>
        </div>

        <div *ngIf="loading" class="records-lattice" style="margin-top: 24px;">
           <div *ngFor="let i of [1,2,3,4,5]" class="sk-list-item" style="height: 140px; border-radius: 28px; padding: 24px; display: flex; flex-direction: column; gap: 16px;">
              <div style="display: flex; gap: 12px; align-items: center;">
                 <div class="sk-avatar" style="width: 44px; height: 44px; border-radius: 14px;"></div>
                 <div style="flex: 1; display: flex; flex-direction: column; gap: 6px;">
                    <div class="sk-line med"></div>
                    <div class="sk-line short"></div>
                 </div>
              </div>
              <div class="sk-line long"></div>
           </div>
        </div>
        
        <div *ngIf="!loading && filteredHistory.length === 0" class="history-empty-nexus nexus-glass" style="margin-top: 24px;">
          <mat-icon>cloud_off</mat-icon>
          <h3>No neural remnants detected.</h3>
          <p>Start a conversation with an Agent to populate your history.</p>
          <button class="nexus-btn-primary" routerLink="/agents">Ignite Search</button>
        </div>

        <!-- History Records Lattice -->
        <div *ngIf="!loading && filteredHistory.length > 0" class="records-lattice" style="margin-top: 24px;">
          <div *ngFor="let h of filteredHistory" class="record-card nexus-glass" [routerLink]="['/history', h.id]">
            <div class="card-glow"></div>
            
            <div class="card-identity">
              <div class="agent-avatar-box">
                <mat-icon [class]="h.agentCategory || 'blue'">{{ getAgentIcon(h.agentCategory) }}</mat-icon>
              </div>
              <div class="identity-info">
                <span class="agent-name">{{ h.agentName }}</span>
                <span class="agent-category">{{ h.agentCategory || 'Neural Assistant' }}</span>
              </div>
              <div class="card-date">{{ h.createdAt | date : 'MMM d, HH:mm' }}</div>
            </div>

            <div class="card-preview">
              <div class="preview-line input-summary">
                 <span class="summary-pill">
                    <mat-icon>terminal</mat-icon>
                    <span>{{ formatInputSummary(h.input) }}</span>
                 </span>
              </div>
              <div class="preview-line output-preview">
                <p>{{ h.output | slice : 0 : 180 }}<span *ngIf="h.output.length > 180">...</span></p>
              </div>
            </div>

            <div class="card-foot">
               <div class="record-id">#{{ h.id.slice(0,8) }}</div>
               <button class="nexus-arrow-btn">
                  <mat-icon>east</mat-icon>
               </button>
            </div>
          </div>
        </div>
      </div>

      <!-- CHAT TRANSCRIPTS TAB -->
      <div *ngIf="activeTab === 'chats'">
         <div *ngIf="loadingChats" class="records-lattice">
            <div *ngFor="let i of [1,2,3]" class="sk-list-item" style="height: 120px; border-radius: 20px;"></div>
         </div>
         <div *ngIf="!loadingChats && chatSessions.length === 0" class="history-empty-nexus nexus-glass">
            <mat-icon>forum</mat-icon>
            <h3>No Chat Transcripts Found</h3>
            <p>Engage in multi-agent discussions to generate chat logs.</p>
         </div>
         <div *ngIf="!loadingChats && chatSessions.length > 0" class="chat-lattice">
            <div *ngFor="let session of chatSessions" class="chat-card nexus-glass" [routerLink]="['/chat', session.id]">
               <!-- Group Avatars Layout -->
               <div class="chat-avatars">
                  <div class="group-avatar-container" *ngIf="(session.agentNames.length || 0) > 1">
                     <mat-icon>hub</mat-icon>
                  </div>
                  <div class="single-avatar-container" *ngIf="(session.agentNames.length || 0) <= 1">
                     <mat-icon>smart_toy</mat-icon>
                  </div>
               </div>
               <div class="chat-details">
                  <h4>{{ session.groupName || (session.agentNames ? session.agentNames.join(', ') : 'Direct Protocol') }}</h4>
                  <p class="chat-preview">{{ getChatPreview(session) }}</p>
                  <div class="chat-meta">
                     <span class="date">{{ session.createdAt | date:'short' }}</span>
                     <span class="msgs">{{ session.messages ? session.messages.length : 0 }} Tensors</span>
                     <span class="tag" *ngIf="session.isGroup">SWARM</span>
                  </div>
               </div>
               <button class="nexus-arrow-btn"><mat-icon>fullscreen</mat-icon></button>
            </div>
         </div>
      </div>

      <!-- MEMORY LATTICE TAB -->
      <div *ngIf="activeTab === 'memory'">
         <div class="memory-grid">
            <div class="memory-header nexus-glass-heavy">
               <mat-icon class="pulse-icon">memory</mat-icon>
               <div class="mem-text">
                  <h3>Supabase <code>pgvector</code> Memory Lattice</h3>
                  <p>Kooper automatically parses long-term facts from your standard conversations and commits them into localized hyperspace. Context is seamlessly retrieved via Cosine Similarity.</p>
               </div>
            </div>
            
            <div class="empty-memory-state nexus-glass" *ngIf="true">
               <mat-icon>data_array</mat-icon>
               <h4>Lattice Uninitialized</h4>
               <p>Vector database hooks are currently architected but empty. System is awaiting dimensional embeddings to be synchronized.</p>
            </div>
         </div>
      </div>

    </div>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; overflow-x: hidden; padding-bottom: 80px; }
    

    .history-nexus-container { max-width: 1200px; margin: 48px auto; padding: 0 24px; display: flex; flex-direction: column; gap: 32px; }

    /* Nexus Header */
    .nexus-header { padding: 40px; border-radius: 32px; display: flex; align-items: center; justify-content: space-between; gap: 24px; position: relative; overflow: hidden; }
    .header-main { display: flex; align-items: center; gap: 24px; }
    .radar-scan-mini { width: 56px; height: 56px; border-radius: 16px; background: rgba(59, 130, 246, 0.1); color: var(--nexus-primary); display: flex; align-items: center; justify-content: center; position: relative; }
    .radar-scan-mini mat-icon { font-size: 28px; width: 28px; height: 28px; }
    .radar-scan-mini::after { content: ''; position: absolute; top: -4px; left: -4px; right: -4px; bottom: -4px; border: 2px solid var(--nexus-primary); border-radius: 20px; opacity: 0.3; animation: miniRadarPulse 2s infinite; }
    @keyframes miniRadarPulse { 0% { scale: 1; opacity: 0.5; } 100% { scale: 1.3; opacity: 0; } }

    .nexus-title { font-size: 2.5rem; font-weight: 900; margin: 0; letter-spacing: -0.04em; color: var(--content-primary); }
    .nexus-subtitle { font-size: 0.95rem; color: var(--content-secondary); margin: 4px 0 0 0; font-weight: 600; }
    .nexus-subtitle b { color: var(--primary-blue); font-weight: 800; }

    .header-stats { display: flex; gap: 16px; }
    .stat-pill { background: var(--bg-surface-alt); padding: 12px 20px; border-radius: 20px; display: flex; align-items: center; gap: 12px; border: 1px solid var(--border-adaptive); box-shadow: 0 4px 12px rgba(0,0,0,0.02); }
    .stat-pill mat-icon { font-size: 20px; width: 20px; height: 20px; opacity: 0.8; }
    .stat-pill mat-icon.blue { color: var(--primary-blue); }
    .stat-pill mat-icon.purple { color: var(--primary-purple); }
    .stat-info { display: flex; flex-direction: column; }
    .stat-val { font-weight: 900; font-size: 1.1rem; line-height: 1.1; color: var(--content-primary); }
    .stat-label { font-size: 0.65rem; font-weight: 800; color: var(--content-tertiary); text-transform: uppercase; letter-spacing: 0.05em; }

    /* Control Deck */
    .control-deck { padding: 16px 24px; border-radius: 24px; display: flex; align-items: center; justify-content: space-between; gap: 24px; }
    .search-box { flex: 1; display: flex; align-items: center; gap: 12px; background: var(--bg-surface-alt); padding: 10px 16px; border-radius: 14px; border: 1px solid var(--border-adaptive); transition: all 0.3s; }
    .search-box:focus-within { background: var(--bg-surface); border-color: var(--primary-blue); box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1); }
    .search-box input { flex: 1; background: none; border: none; outline: none; font-weight: 600; color: var(--content-primary); font-size: 0.95rem; }
    .search-box mat-icon { font-size: 20px; width: 20px; height: 20px; color: var(--content-tertiary); }

    .filter-group { display: flex; gap: 12px; }
    .filter-item { display: flex; align-items: center; gap: 8px; background: var(--bg-surface-alt); padding: 8px 16px; border-radius: 12px; border: 1px solid var(--border-adaptive); }
    .filter-item mat-icon { font-size: 16px; width: 16px; height: 16px; color: var(--content-tertiary); }
    .filter-item select { background: none; border: none; outline: none; font-size: 0.85rem; font-weight: 700; color: var(--content-secondary); appearance: none; padding-right: 8px; cursor: pointer; }

    /* Records Lattice */
    .records-lattice { display: grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); gap: 12px; }
    .record-card { padding: 24px; border-radius: 28px; cursor: pointer; display: flex; flex-direction: column; gap: 20px; transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1); border: 1px solid var(--border-adaptive); position: relative; overflow: hidden; background: var(--bg-surface-alt); }
    .record-card:hover { transform: translateY(-6px); background: var(--bg-surface); border-color: var(--primary-blue); box-shadow: 0 20px 40px rgba(59, 130, 246, 0.1); }
    .card-glow { position: absolute; top: -50%; left: -50%; width: 200%; height: 200%; background: radial-gradient(circle at center, rgba(59, 130, 246, 0.05) 0%, transparent 50%); opacity: 0; transition: opacity 0.4s; pointer-events: none; }
    .record-card:hover .card-glow { opacity: 1; }

    .card-identity { display: flex; align-items: center; gap: 14px; }
    .agent-avatar-box { width: 44px; height: 44px; border-radius: 14px; background: rgba(59, 130, 246, 0.08); display: flex; align-items: center; justify-content: center; }
    .agent-avatar-box mat-icon { font-size: 22px; width: 22px; height: 22px; }
    .agent-avatar-box mat-icon.blue { color: var(--nexus-primary); }
    .agent-avatar-box mat-icon.purple { color: var(--nexus-secondary); }
    .agent-avatar-box mat-icon.orange { color: #f59e0b; }
    
    .identity-info { flex: 1; display: flex; flex-direction: column; gap: 1px; }
    .agent-name { font-weight: 900; font-size: 1.05rem; letter-spacing: -0.02em; color: var(--content-primary); }
    .agent-category { font-size: 0.65rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: var(--content-secondary); }
    .card-date { font-size: 0.7rem; font-weight: 700; color: var(--primary-blue); background: var(--bg-hover); padding: 4px 10px; border-radius: 8px; }

    .card-preview { display: flex; flex-direction: column; gap: 8px; }
    .preview-line { display: flex; gap: 10px; font-size: 0.85rem; color: var(--content-secondary); }
    .preview-line mat-icon { font-size: 14px; width: 14px; height: 14px; margin-top: 2px; opacity: 0.5; }
    
    .input-summary { margin-bottom: 4px; }
    .summary-pill { display: flex; align-items: center; gap: 6px; padding: 4px 10px; background: var(--bg-hover); color: var(--primary-blue); border-radius: 8px; border: 1px solid var(--border-glass); font-size: 0.72rem; font-weight: 800; letter-spacing: 0.02em; }
    .summary-pill mat-icon { font-size: 14px; width: 14px; height: 14px; opacity: 0.8 !important; margin: 0 !important; }

    .output-preview p { margin: 0; font-weight: 500; line-height: 1.6; color: var(--content-secondary); display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; font-size: 0.88rem; opacity: 0.9; }

    .card-foot { display: flex; align-items: center; justify-content: space-between; padding-top: 12px; border-top: 1px solid var(--border-adaptive); }
    .record-id { font-size: 0.65rem; font-weight: 600; font-family: 'Fira Code', monospace; color: var(--content-tertiary); }
    .nexus-arrow-btn { background: var(--bg-hover); color: var(--primary-blue); border: none; border-radius: 8px; padding: 4px; display: flex; align-items: center; justify-content: center; }

    .history-loading-nexus { display: flex; flex-direction: column; align-items: center; gap: 16px; margin: 80px 0; font-weight: 800; color: var(--content-tertiary); letter-spacing: 0.05em; text-transform: uppercase; font-size: 0.75rem; }
    .history-empty-nexus { padding: 80px 40px; border-radius: 48px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 16px; }
    .history-empty-nexus mat-icon { font-size: 64px; width: 64px; height: 64px; color: var(--content-tertiary); margin-bottom: 8px; }
    .history-empty-nexus h3 { font-size: 1.5rem; font-weight: 900; margin: 0; color: var(--content-primary); }
    .history-empty-nexus p { color: var(--content-secondary); font-weight: 600; margin-bottom: 12px; }

    .nexus-btn-primary { background: var(--content-primary); color: var(--bg-surface); border: none; padding: 14px 28px; border-radius: 14px; font-weight: 900; font-size: 0.9rem; cursor: pointer; transition: 0.3s; }
    .nexus-btn-primary:hover { transform: translateY(-3px); box-shadow: 0 10px 20px rgba(0,0,0,0.1); }
    

    /* Header Actions & Deletion Logic */
    .header-actions { display: flex; align-items: center; gap: 12px; margin-left: 24px; padding-left: 24px; border-left: 1px solid rgba(0,0,0,0.05); }
    .action-btn-mini { width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: center; color: var(--nexus-primary); cursor: pointer; border: none; transition: 0.3s; }
    .action-btn-mini:hover { transform: translateY(-3px); background: white; color: var(--nexus-secondary); }
    .action-btn-mini.danger { color: #ef4444; }
    .action-btn-mini.danger:hover { background: #fef2f2; color: #dc2626; box-shadow: 0 8px 16px rgba(239, 68, 68, 0.1); }
    
    .spinner { animation: spin 1s linear infinite; }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

    .clear-confirm-wrapper { position: relative; }
    .confirm-box { position: absolute; right: 0; top: 50%; transform: translateY(-50%); width: 200px; padding: 12px; border-radius: 14px; display: flex; flex-direction: column; gap: 8px; z-index: 100; box-shadow: 0 12px 32px rgba(0,0,0,0.15); border: 1px solid rgba(239, 68, 68, 0.1); }
    .confirm-text { font-size: 0.75rem; font-weight: 800; color: #dc2626; text-transform: uppercase; text-align: center; }
    .confirm-btns { display: flex; gap: 8px; }
    .confirm-btns button { flex: 1; height: 32px; border-radius: 8px; border: none; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: 0.2s; }
    .confirm-btns button mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .confirm-yes { background: #ef4444; color: white; }
    .confirm-yes:hover { background: #dc2626; }
    .confirm-no { background: rgba(0,0,0,0.05); color: #64748b; }
    .confirm-no:hover { background: rgba(0,0,0,0.1); }

    .nexus-glass-heavy { background: rgba(255, 255, 255, 0.9); backdrop-filter: var(--blur-medium); -webkit-backdrop-filter: var(--blur-medium); }
    body.dark .nexus-glass-heavy { background: rgba(15, 23, 42, 0.95); }
    body.dark .action-btn-mini:hover { background: rgba(255,255,255,0.05); }
    body.dark .confirm-no { background: rgba(255,255,255,0.05); color: #94a3b8; }
    .usage-analytics-panel { border-radius: 24px; padding: 32px; margin-bottom: 24px; animation: slideDown 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    .analytics-header { display: flex; gap: 24px; align-items: flex-start; padding-bottom: 24px; border-bottom: 1px solid var(--border-adaptive); margin-bottom: 24px; }
    .analytics-header mat-icon { font-size: 48px; width: 48px; height: 48px; background: rgba(16, 185, 129, 0.1); color: #10b981; border-radius: 16px; display: flex; align-items: center; justify-content: center; padding: 12px; }
    .an-head-txt { flex: 1; }
    .an-head-txt h3 { margin: 0 0 8px 0; font-size: 1.4rem; font-weight: 900; color: var(--content-primary); letter-spacing: -0.02em; }
    .an-head-txt p { margin: 0; color: var(--content-secondary); font-size: 0.9rem; }
    
    .quota-summary { display: flex; align-items: center; gap: 20px; background: rgba(0,0,0,0.03); padding: 16px 24px; border-radius: 20px; }
    body.dark .quota-summary { background: rgba(0,0,0,0.2); }
    .q-ring-box { position: relative; width: 72px; height: 72px; }
    .q-ring { width: 100%; height: 100%; transform: rotate(-90deg); }
    .q-ring circle { transition: stroke-dashoffset 1.5s cubic-bezier(0.16, 1, 0.3, 1); }
    .q-ring-center { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
    .q-pct { font-size: 1rem; font-weight: 900; color: var(--content-primary); }
    .q-detail { display: flex; flex-direction: column; }
    .q-vol { font-size: 1.2rem; font-weight: 900; color: var(--content-primary); letter-spacing: -0.02em; }
    .q-lab { font-size: 0.7rem; font-weight: 800; color: var(--content-tertiary); text-transform: uppercase; margin-top: 2px; }
    .q-reset { font-size: 0.7rem; color: var(--nexus-secondary); margin-top: 6px; font-weight: 600; }
    
    .agent-distribution h4 { margin: 0 0 16px 0; font-size: 0.85rem; font-weight: 800; color: var(--content-secondary); text-transform: uppercase; letter-spacing: 0.05em; }
    .distribution-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
    .dist-card { display: flex; align-items: center; gap: 16px; padding: 16px; background: rgba(255,255,255,0.03); border: 1px solid var(--border-adaptive); border-radius: 16px; transition: transform 0.2s, box-shadow 0.2s; }
    .dist-card:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.08); background: rgba(255,255,255,0.05); }
    body.dark .dist-card { background: rgba(0,0,0,0.2); }
    body.dark .dist-card:hover { background: rgba(0,0,0,0.3); box-shadow: 0 8px 24px rgba(0,0,0,0.4); }
    
    .dist-icon mat-icon { width: 40px; height: 40px; font-size: 40px; display: flex; align-items: center; justify-content: center; opacity: 0.8; }
    .dist-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
    .dist-top { display: flex; justify-content: space-between; align-items: center; }
    .dist-name { font-weight: 800; font-size: 0.95rem; color: var(--content-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .dist-cat { font-size: 0.65rem; font-weight: 700; color: var(--content-tertiary); text-transform: uppercase; background: rgba(0,0,0,0.05); padding: 2px 8px; border-radius: 12px; }
    body.dark .dist-cat { background: rgba(255,255,255,0.1); }
    .dist-metrics { display: flex; gap: 16px; }
    .d-metric { display: flex; flex-direction: column; }
    .d-val { font-size: 0.85rem; font-weight: 800; color: var(--content-secondary); }
    .d-lab { font-size: 0.6rem; color: var(--content-tertiary); text-transform: uppercase; }
    .dist-bar-bg { width: 100%; height: 6px; border-radius: 3px; background: rgba(0,0,0,0.05); overflow: hidden; }
    body.dark .dist-bar-bg { background: rgba(255,255,255,0.05); }
    .dist-bar-fill { height: 100%; border-radius: 3px; transition: width 1s cubic-bezier(0.16, 1, 0.3, 1); }
    
    .dist-pct { font-size: 1.2rem; font-weight: 900; color: var(--content-primary); width: 50px; text-align: right; }

    @keyframes slideDown { 0% { opacity: 0; transform: translateY(-20px); filter: var(--blur-subtle); } 100% { opacity: 1; transform: translateY(0); filter: blur(0); } }

    @media (max-width: 768px) {
      .analytics-header { flex-direction: column; }
      .quota-summary { width: 100%; justify-content: space-between; }
    }
    .neural-tabs { display: flex; gap: 12px; padding: 12px 24px; border-radius: 20px; border: 1px solid rgba(59, 130, 246, 0.2); }
    .n-tab { display: flex; align-items: center; gap: 10px; padding: 12px 24px; border-radius: 12px; font-weight: 800; font-size: 0.9rem; color: var(--content-secondary); cursor: pointer; transition: 0.3s; border: 1px solid transparent; }
    .n-tab mat-icon { font-size: 20px; width: 20px; height: 20px; opacity: 0.7; }
    .n-tab:hover { background: rgba(59, 130, 246, 0.05); color: var(--content-primary); border-color: rgba(59, 130, 246, 0.2); }
    .n-tab.active { background: var(--nexus-primary); color: white; border-color: rgba(255,255,255,0.2); box-shadow: 0 10px 20px rgba(59, 130, 246, 0.3); }
    .n-tab.active mat-icon { opacity: 1; filter: drop-shadow(0 0 5px white); }

    /* Chats Lattice */
    .chat-lattice { display: grid; grid-template-columns: repeat(auto-fill, minmax(350px, 1fr)); gap: 20px; padding-top: 24px; }
    .chat-card { display: flex; align-items: stretch; gap: 20px; padding: 24px; border-radius: 24px; border: 1px solid var(--border-adaptive); background: var(--bg-surface-alt); cursor: pointer; transition: 0.3s; position: relative; }
    .chat-card:hover { transform: translateY(-5px); border-color: var(--nexus-primary); box-shadow: 0 15px 40px rgba(59, 130, 246, 0.1); }
    .chat-avatars { width: 56px; display: flex; align-items: center; justify-content: center; background: rgba(59, 130, 246, 0.1); border-radius: 16px; border: 1px solid rgba(59, 130, 246, 0.3); color: var(--nexus-primary); }
    .chat-details { flex: 1; display: flex; flex-direction: column; gap: 8px; justify-content: center; }
    .chat-details h4 { margin: 0; font-size: 1.1rem; font-weight: 900; color: var(--content-primary); }
    .chat-preview { margin: 0; font-size: 0.85rem; color: var(--content-secondary); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .chat-meta { display: flex; align-items: center; gap: 12px; font-size: 0.75rem; font-weight: 800; color: var(--content-tertiary); margin-top: 5px; }
    .tag { background: rgba(139, 92, 246, 0.15); color: #8b5cf6; padding: 4px 8px; border-radius: 8px; border: 1px solid rgba(139, 92, 246, 0.3); }

    /* Memory Lattice */
    .memory-grid { display: flex; flex-direction: column; gap: 24px; padding-top: 24px; }
    .memory-header { display: flex; padding: 40px; border-radius: 24px; border: 1px solid var(--border-adaptive); align-items: center; gap: 24px; }
    .memory-header .pulse-icon { font-size: 64px; width: 64px; height: 64px; color: var(--nexus-primary); filter: drop-shadow(0 0 20px var(--nexus-primary)); }
    .mem-text h3 { margin: 0 0 10px 0; font-size: 1.5rem; font-weight: 900; color: var(--content-primary); }
    .mem-text p { margin: 0; font-size: 1rem; color: var(--content-secondary); line-height: 1.6; }
    .empty-memory-state { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 60px 20px; border: 1px dashed rgba(59, 130, 246, 0.4); border-radius: 20px; color: var(--content-tertiary); }
    .empty-memory-state mat-icon { font-size: 48px; width: 48px; height: 48px; margin-bottom: 20px; opacity: 0.3; }
    .empty-memory-state h4 { font-size: 1.2rem; margin: 0 0 10px 0; font-weight: 900; color: var(--content-secondary); }
    .empty-memory-state p { margin: 0; max-width: 500px; line-height: 1.6; }
  `]
})
export class HistoryListComponent implements OnInit {
  activeTab: 'analytics' | 'chats' | 'executions' | 'memory' = 'analytics';

  history: AgentHistory[] = [];
  filteredHistory: AgentHistory[] = [];
  chatSessions: ChatSession[] = [];
  
  categories: string[] = [];
  loading = true;
  loadingChats = true;

  searchTerm = '';
  sortBy = 'newest';
  filterCategory = 'all';

  stats = {
    totalInvocations: 0,
    activeAgents: 0
  };

  tokenUsage: { agents: any[], limit: number, totalUsed: number, nextReset: string, dashArray?: string, percentUsed?: number } | null = null;
  parseFloat = parseFloat;

  constructor(
    private historyService: HistoryService,
    private apiService: ApiService,
    private router: Router,
    public i18n: I18nService
  ) {}

  ngOnInit() {
    this.loadHistory();
    this.loadChats();
    this.loadTokenUsage();
  }

  loadChats() {
    this.historyService.getChats().subscribe({
      next: (sessions) => {
         this.chatSessions = sessions.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
         this.loadingChats = false;
      },
      error: () => this.loadingChats = false
    });
  }

  getChatPreview(session: ChatSession): string {
    if (!session.messages || session.messages.length === 0) return 'Empty Session';
    const lastMsg = session.messages[session.messages.length - 1];
    return lastMsg.text ? (lastMsg.text.length > 80 ? lastMsg.text.substring(0, 80) + '...' : lastMsg.text) : 'Conversation Tensor';
  }

  loadTokenUsage() {
    this.apiService.getMyTokenUsage().subscribe({
      next: (usage) => {
        this.tokenUsage = usage;
        if (!this.tokenUsage) return;
        if (this.tokenUsage.limit === 0) this.tokenUsage.limit = 100000;
        
        const totalUsed = this.tokenUsage.totalUsed || 0;
        const limit = this.tokenUsage.limit || 100000;
        const percent = Math.min(100, Math.max(0, (totalUsed / limit) * 100));
        this.tokenUsage.percentUsed = percent;
        this.tokenUsage.dashArray = `${(percent / 100) * 283} 283`;
      },
      error: (err) => console.error('Failed to load token usage on history:', err)
    });
  }

  getCategoryColor(category: string): string {
    switch (category?.toLowerCase()) {
      case 'autonomous':
      case 'research': return 'linear-gradient(90deg, #8b5cf6, #3b82f6)';
      case 'system':
      case 'assistant': return 'linear-gradient(90deg, #3b82f6, #06b6d4)';
      case 'social':
      case 'creative': return 'linear-gradient(90deg, #ec4899, #f59e0b)';
      case 'utility':
      case 'coding': return 'linear-gradient(90deg, #10b981, #3b82f6)';
      default: return 'linear-gradient(90deg, #64748b, #94a3b8)';
    }
  }

  loadHistory() {
    this.historyService.getHistory().subscribe({
      next: (data) => {
        this.history = data;
        this.categories = Array.from(new Set(data.map(h => h.agentCategory).filter(Boolean)));
        this.stats.totalInvocations = data.length;
        this.stats.activeAgents = new Set(data.map(h => h.agentId)).size;
        this.filterHistory();
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      },
    });
  }

  confirmClearAll = false;
  clearing = false;

  toggleClearConfirm() {
    this.confirmClearAll = !this.confirmClearAll;
  }

  clearAll() {
    this.clearing = true;
    this.historyService.clearAllHistory().subscribe({
      next: () => {
        this.history = [];
        this.filteredHistory = [];
        this.stats.totalInvocations = 0;
        this.stats.activeAgents = 0;
        this.confirmClearAll = false;
        this.clearing = false;
      },
      error: () => {
        this.clearing = false;
      }
    });
  }

  filterHistory() {
    let filtered = [...this.history];

    // Search filter
    if (this.searchTerm) {
      const term = this.searchTerm.toLowerCase();
      filtered = filtered.filter(h => 
        h.agentName?.toLowerCase().includes(term) || 
        h.output?.toLowerCase().includes(term) ||
        (typeof h.input === 'string' && h.input.toLowerCase().includes(term))
      );
    }

    // Category filter
    if (this.filterCategory !== 'all') {
      filtered = filtered.filter(h => h.agentCategory === this.filterCategory);
    }

    // Sorting
    filtered.sort((a, b) => {
      if (this.sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (this.sortBy === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (this.sortBy === 'agent') return (a.agentName || '').localeCompare(b.agentName || '');
      return 0;
    });

    this.filteredHistory = filtered;
  }

  getUniqueAgentsCount(): number {
    return new Set(this.history.map(h => h.agentId)).size;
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

  formatInputSummary(input: any): string {
    if (!input) return 'Neural Fragment';
    if (typeof input === 'string') return input.length > 50 ? input.slice(0, 50) + '...' : input;
    
    // Extract key labels from typical agent input objects
    const importantKeys = ['topic', 'tone', 'recipient', 'platform', 'content', 'subject', 'name'];
    const summaryParts: string[] = [];
    
    for (const key of importantKeys) {
      if (input[key] && (typeof input[key] === 'string' || typeof input[key] === 'number')) {
        summaryParts.push(`${key}: ${input[key]}`);
      }
    }
    
    if (summaryParts.length > 0) return summaryParts.join(' • ');
    
    // Fallback: list first two values
    const values = Object.values(input).filter(v => typeof v === 'string' || typeof v === 'number');
    return values.length > 0 ? values.slice(0, 2).join(' • ') : 'Pathway Parameters';
  }
}
