import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';
import { I18nService } from '../services/i18n.service';
import { GlassButtonComponent } from '../components/glass-button.component';
import { LogoComponent } from '../components/logo.component';
import { AuthService } from '../services/auth.service';
import { HistoryService, ChatSession } from '../services/history.service';
import { ApiService } from '../services/api.service';
import { Agent } from 'shared-interfaces';
import { firstValueFrom, map, Observable, of, take, switchMap, BehaviorSubject, forkJoin, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { WebSocketService } from '../services/websocket.service';
import { LandingNexusComponent } from './landing-nexus.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatIconModule,
    GlassButtonComponent,
    LogoComponent,
    LandingNexusComponent,
  ],
  animations: [
    trigger('staggerEntry', [
      transition(':enter', [
        query('.bento-tile', [
          style({ opacity: 0, scale: 0.95, filter: 'var(--blur-subtle)' }),
          stagger(50, [
            animate('600ms cubic-bezier(0.23, 1, 0.32, 1)', style({ opacity: 1, scale: 1, filter: 'blur(0px)' }))
          ])
        ], { optional: true })
      ])
    ])
  ],
  template: `
    <div class="nexus-container" [@staggerEntry] [attr.dir]="i18n.dir" *ngIf="authService.isLoggedIn()">
      
      <div class="bento-grid">
        <!-- COMPACT HERO STRIP (4x1) -->
        <div class="bento-tile hero-strip nexus-glass">
          <div class="hero-strip-content">
            <div class="nexus-radar-mini">
               <div class="radar-scanner"></div>
               <app-logo variant="transparent" [height]="32"></app-logo>
            </div>
            <div class="hero-text">
               <h1>{{ greeting }}, <span class="accent-text">{{ userName }}</span></h1>
               <p>Kooper Intel. {{ stats.activeAgents }} active pathways detected.</p>
            </div>
            <div class="hero-actions-row">
               <app-glass-button variant="primary" routerLink="/agents">
                  <mat-icon>bolt</mat-icon> Ignite
               </app-glass-button>
            </div>
          </div>
        </div>

        <!-- REAL ANALYTICS (2x1) -->
         <div class="bento-tile analytics-tile nexus-glass">
            <!-- SKELETON OVERLAY -->
            <div class="skeleton-overlay" *ngIf="isAnalyticsLoading">
               <div class="sk-title skeleton-shimmer"></div>
               <div class="analytics-core" style="gap: 24px;">
                  <div class="sk-chart skeleton-shimmer"></div>
                  <div class="analytics-sidebar" style="border: none; padding: 0; min-width: 140px;">
                     <div class="sk-text skeleton-shimmer"></div>
                     <div class="sk-text short skeleton-shimmer"></div>
                     <div class="sk-text skeleton-shimmer"></div>
                     <div class="sk-text short skeleton-shimmer"></div>
                  </div>
               </div>
            </div>

            <div class="tile-header">
               <mat-icon class="blue">insights</mat-icon>
              <span>Operational Pulse (7D)</span>
              <div *ngIf="weeklyTrend !== 0" class="trend-badge" [class.positive]="weeklyTrend > 0" [class.negative]="weeklyTrend < 0">
                 <mat-icon>{{ weeklyTrend > 0 ? 'trending_up' : 'trending_down' }}</mat-icon>
                 {{ Math.abs(weeklyTrend) | number:'1.0-1' }}%
              </div>
           </div>
           
           <div class="analytics-core">
              <div class="analytics-viz">
                 <svg viewBox="0 0 400 200" preserveAspectRatio="none">
                    <defs>
                       <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.5"></stop>
                          <stop offset="100%" stop-color="#3b82f6" stop-opacity="0"></stop>
                       </linearGradient>
                       <filter id="nodeGlow" x="-20%" y="-20%" width="140%" height="140%">
                          <feGaussianBlur stdDeviation="3" result="blur" />
                          <feComposite in="SourceGraphic" in2="blur" operator="over" />
                       </filter>
                    </defs>
                    
                    <path [attr.d]="chartData.areaD" fill="url(#chartGrad)"></path>
                    <path [attr.d]="chartData.lineD" fill="none" stroke="#3b82f6" stroke-width="4" stroke-linecap="round"></path>
                    
                    <!-- Data Points for contrast -->
                    <g class="chart-nodes">
                       <circle *ngFor="let point of chartData.lineD.substring(1).split(' L'); let i = index"
                          [attr.cx]="point.split(',')[0]" 
                          [attr.cy]="point.split(',')[1]" 
                          r="6" fill="#3b82f6" filter="url(#nodeGlow)">
                       </circle>
                    </g>

                    <!-- X-Axis Labels -->
                    <g class="axis-labels">
                       <text *ngFor="let label of dayLabels; let i = index" 
                             [attr.x]="(i / 6) * 400" y="195" text-anchor="middle">
                          {{ label }}
                       </text>
                    </g>
                 </svg>
              </div>

               <div class="analytics-sidebar">
                  <div class="stat-group pro-label">
                     <span class="stat-label">Total Activity</span>
                     <span class="stat-value">{{ totalNeuralOps | number }} Interactions</span>
                  </div>
                  <div class="stat-group highlight">
                     <span class="stat-label">Primary Agent</span>
                     <span class="stat-value agent-name-cut">{{ topAgentName }}</span>
                  </div>
                  <div class="stat-group">
                     <span class="stat-label">Agent Discovery</span>
                     <span class="stat-value">{{ intelligenceBreadth | number:'1.0-1' }}%</span>
                  </div>
                  <div class="stat-group">
                     <span class="stat-label">Peak Usage Time</span>
                     <span class="stat-value">{{ primeHour }}</span>
                  </div>
               </div>
           </div>
        </div>

        <!-- COGNITIVE OVERVIEW (1x1) -->
        <div class="bento-tile stats-tile-compact nexus-glass">
          <!-- SKELETON OVERLAY -->
          <div class="skeleton-overlay" *ngIf="isAnalyticsLoading">
             <div class="sk-title skeleton-shimmer"></div>
             <div class="sk-chart skeleton-shimmer" style="height: 40px; margin-top: 10px;"></div>
             <div class="sk-text skeleton-shimmer" style="margin-top: 8px;"></div>
          </div>
          <div class="tile-header">
            <mat-icon class="purple">psychology</mat-icon>
            <span>Engagement Score</span>
          </div>
          <div class="compact-value">{{ neuralQuotient }}<span class="unit-label">NQ</span></div>
          <div class="mini-bar-stack">
            <div class="m-metric">
              <span class="m-lab">Session Depth</span>
              <span class="m-val">{{ sessionDepth | number:'1.0-1' }}</span>
            </div>
            <div class="m-bar-track"><div class="m-bar" [style.width.%]="Math.min(100, (sessionDepth/10)*100)"></div></div>
          </div>
        </div>

        <!-- REAL INTELLIGENCE PULSE (1x1) -->
        <div class="bento-tile pulse-tile nexus-glass">
           <!-- SKELETON OVERLAY -->
           <div class="skeleton-overlay" *ngIf="isLoading">
              <div class="sk-title skeleton-shimmer"></div>
              <div class="sk-text skeleton-shimmer" style="margin-top: 15px;"></div>
              <div class="sk-text short skeleton-shimmer"></div>
           </div>
           <div class="tile-header">
               <mat-icon class="orange">tips_and_updates</mat-icon>
               <span>Intelligence Brief</span>
            </div>
            <div class="news-ticker">
               <div class="news-item">
                  <span class="news-tag">Status</span>
                  <p>{{ dynamicBrief }}</p>
               </div>
            </div>
        </div>

        <!-- REAL SOCIAL PANEL (1x3) -->
        <div class="bento-tile social-tile nexus-glass">
          <!-- SKELETON OVERLAY -->
          <div class="skeleton-overlay" *ngIf="isLoading">
             <div class="sk-title skeleton-shimmer" style="width: 60%"></div>
             <div style="display: flex; gap: 12px; margin-top: 10px;">
                <div class="sk-circle skeleton-shimmer"></div>
                <div style="flex: 1; display: flex; flex-direction: column; gap: 8px; justify-content: center;">
                   <div class="sk-text skeleton-shimmer"></div>
                   <div class="sk-text short skeleton-shimmer"></div>
                </div>
             </div>
             <div style="display: flex; gap: 12px; margin-top: 10px;">
                <div class="sk-circle skeleton-shimmer"></div>
                <div style="flex: 1; display: flex; flex-direction: column; gap: 8px; justify-content: center;">
                   <div class="sk-text skeleton-shimmer"></div>
                   <div class="sk-text short skeleton-shimmer"></div>
                </div>
             </div>
          </div>
          <div class="tile-header">
            <mat-icon class="blue">diversity_3</mat-icon>
            <span>Circle</span>
          </div>
          <div class="social-core">
            <div class="friend-requests" *ngIf="(friendRequests$ | async)?.length">
              <div *ngFor="let req of friendRequests$ | async" class="nexus-req-pill">
                <img *ngIf="req.fromUser?.profilePicUrl" [src]="req.fromUser.profilePicUrl" class="p-avatar-img" />
                <div *ngIf="!req.fromUser?.profilePicUrl" class="p-avatar">{{ (req.fromUser?.name || 'U')[0] }}</div>
                <span class="p-name">{{ req.fromUser?.name || req.fromUser?.username }}</span>
                <div class="p-actions">
                  <button class="req-btn accept" (click)="authService.respondToFriendRequest(req.id, true)"><mat-icon>check</mat-icon></button>
                </div>
              </div>
            </div>
            <div class="activity-timeline">
              <div *ngFor="let friend of activeFriends$ | async" 
                   class="timeline-step clickable-step" 
                   (click)="openChatWithFriend(friend.id)">
                <div class="p-presence-wrapper">
                  <img *ngIf="friend.profilePicUrl" [src]="friend.profilePicUrl" class="step-avatar" />
                  <div *ngIf="!friend.profilePicUrl" class="step-avatar-placeholder">{{ friend.name[0] }}</div>
                  <div class="presence-dot" [class.online]="friend.online"></div>
                </div>
                <div class="step-content">
                  <span class="step-user">{{ friend.name }}</span>
                  <span class="step-status">{{ friend.online ? 'Active' : 'Offline' }}</span>
                </div>
              </div>
            </div>
          </div>
          <div class="system-status nexus-glass-subtle">
            <div class="status-pulse"></div>
            <span>System Stability: Peak</span>
          </div>
        </div>

        <!-- REAL RECORDS TOWER (1x3) -->
        <div class="bento-tile status-tower-tile nexus-glass">
           <!-- SKELETON OVERLAY -->
           <div class="skeleton-overlay" *ngIf="isAnalyticsLoading">
              <div class="sk-title skeleton-shimmer"></div>
              <div class="sk-chart skeleton-shimmer" style="height: 100px; margin-top: 15px;"></div>
           </div>
           <div class="tile-header">
              <mat-icon class="green">history</mat-icon>
              <span>Recent Activity</span>
           </div>
           <div class="compact-flow">
               <div *ngFor="let chat of recentChats" class="flow-mini-item" (click)="navigateToChat(chat.id)">
                  <div class="flow-avatar-box">
                     <img *ngIf="chat._computedAvatar" [src]="chat._computedAvatar" class="f-avatar" />
                     <mat-icon *ngIf="!chat._computedAvatar">forum</mat-icon>
                  </div>
                  <div class="f-info">
                     <div class="f-top">
                        <span class="f-name">{{ chat._computedName }}</span>
                        <div style="display: flex; gap: 6px; align-items: center;">
                          <div class="f-new-indicator" *ngIf="chat._hasNew"></div>
                          <span class="f-time">{{ chat.updatedAt | date:'shortTime' }}</span>
                        </div>
                     </div>
                     <div class="f-snippet-row" [class.f-new-msg]="chat._hasNew">
                        <img *ngIf="chat._computedSnippet?.avatar" [src]="chat._computedSnippet?.avatar" class="f-snippet-avatar" />
                        <span class="f-snippet-sender" *ngIf="chat._computedSnippet?.name">{{ chat._computedSnippet?.name }}:</span>
                        <span class="f-snippet-text">{{ chat._computedSnippet?.text }}</span>
                     </div>
                  </div>
               </div>
           </div>
        </div>

        <!-- REAL DYNAMIC INSIGHTS (2x2) -->
        <div class="bento-tile insight-tile nexus-glass">
           <!-- SKELETON OVERLAY -->
           <div class="skeleton-overlay" *ngIf="isAnalyticsLoading">
              <div class="sk-title skeleton-shimmer" style="width: 50%"></div>
              <div class="sk-text skeleton-shimmer" style="margin-top: 20px;"></div>
              <div class="sk-text skeleton-shimmer"></div>
           </div>
           <div class="tile-header">
              <mat-icon class="purple">psychology_alt</mat-icon>
              <span>Kooper Insights</span>
           </div>
           <div class="pro-tip-box">
              <div class="tip-icon"><mat-icon>auto_awesome</mat-icon></div>
              <h4>System Optimization</h4>
              <p>{{ dynamicInsight }}</p>
           </div>
        </div>

        <!-- REAL TOKEN QUOTA (2x2) -->
        <div class="bento-tile token-tile nexus-glass" [attr.dir]="'ltr'">
          <!-- SKELETON OVERLAY -->
           <div class="skeleton-overlay" *ngIf="isLoading">
              <div class="sk-title skeleton-shimmer" style="width: 50%"></div>
              <div class="sk-chart skeleton-shimmer" style="margin-top: 20px; border-radius: 20px;"></div>
           </div>
          <div class="tile-header">
              <mat-icon class="green">data_usage</mat-icon>
              <span>Neural Quota (Weekly)</span>
           </div>
           
           <div class="token-content" *ngIf="tokenUsage">
             <div class="gauge-container">
               <svg class="circular-gauge" viewBox="0 0 100 100">
                 <!-- Background Circle -->
                 <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="8"></circle>
                 <!-- Progress Arc -->
                 <circle cx="50" cy="50" r="45" fill="none" 
                         stroke="url(#blueGrad)" 
                         stroke-width="8" stroke-linecap="round" 
                         stroke-dasharray="283" 
                         [attr.stroke-dashoffset]="283 - (parseFloat($any(tokenUsage).dashArray.split(' ')[0]) || 0)">
                 </circle>
                 <defs>
                   <linearGradient id="blueGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                     <stop offset="0%" stop-color="var(--nexus-primary)" />
                     <stop offset="100%" stop-color="var(--nexus-secondary)" />
                   </linearGradient>
                 </defs>
               </svg>
               <div class="gauge-center">
                 <span class="pct">{{ tokenUsage.percentUsed | number:'1.0-0' }}%</span>
                 <span class="used-label">Consumed</span>
               </div>
             </div>
             
             <div class="token-details">
               <div class="metrics-row">
                 <div class="m-metric">
                   <div class="m-val">{{ (tokenUsage.totalUsed / 1000) | number:'1.0-1' }}k</div>
                   <div class="m-lab">Tokens Sent</div>
                 </div>
                 <div class="m-metric">
                   <div class="m-val">{{ (tokenUsage.limit / 1000) | number:'1.0-0' }}k</div>
                   <div class="m-lab">Limit</div>
                 </div>
                 <div class="m-metric">
                   <div class="m-val">{{ daysToReset }}d</div>
                   <div class="m-lab">Reset</div>
                 </div>
               </div>
               
               <div class="agent-bars">
                 <div class="small-label">Top Agent Consumption</div>
                 <div class="a-bar-wrap" *ngFor="let a of tokenUsage.agents | slice:0:3">
                   <div class="a-bar-info">
                     <span class="a-name">{{ a.name }}</span>
                     <span class="a-pct">{{ (a.tokens / 1000) | number:'1.0-1' }}k</span>
                   </div>
                   <div class="a-bar-track">
                     <div class="a-bar-fill" [style.width.%]="a.percentage"></div>
                   </div>
                 </div>
               </div>
             </div>
           </div>
           
           <div class="loading-state" *ngIf="!tokenUsage">
             <mat-icon class="spinner">sync</mat-icon>
           </div>
        </div>


        <!-- AGENT NEXUS (4x1) -->
        <div class="bento-tile agents-tile nexus-glass">
          <div class="tile-header">
            <mat-icon class="blue">auto_fix_high</mat-icon>
            <span>Synchronized Agents</span>
            <a routerLink="/agents" class="nexus-link">Manifest All <mat-icon>east</mat-icon></a>
          </div>
          <div class="agent-compact-list">
            <div class="agent-puck" *ngFor="let agent of featuredAgents$ | async" [routerLink]="['/agents', agent.id]">
              <div class="a-icon"><mat-icon>{{ agent.icon || 'star' }}</mat-icon></div>
              <span class="a-label">{{ agent.name }}</span>
            </div>
          </div>
        </div>

      </div>
    </div>

    <!-- IMMERSIVE LANDING ENGINE (For Guests) -->
    <app-landing-nexus *ngIf="!authService.isLoggedIn()"></app-landing-nexus>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; overflow-x: hidden; padding-bottom: 80px; }
    .nexus-container { max-width: 1400px; margin: 0 auto; padding: 40px 24px; }
    .bento-grid { display: grid; grid-template-columns: repeat(4, 1fr); grid-template-rows: repeat(6, 160px); gap: 16px; }
    .bento-tile { padding: 24px; display: flex; flex-direction: column; position: relative; min-width: 0; min-height: 0; overflow: hidden; }
    
    /* Layout Spanning */
    .hero-strip { grid-column: span 4; grid-row: span 1; }
    .analytics-tile { grid-column: span 2; grid-row: span 2; }
    .social-tile { grid-column: span 1; grid-row: span 4; }
    .status-tower-tile { grid-column: span 1; grid-row: span 4; }
    .insight-tile { grid-column: span 2; grid-row: span 2; }
    .token-tile { grid-column: span 2; grid-row: span 2; }
    .agents-tile { grid-column: span 4; grid-row: span 1; overflow: visible !important; }
    .agents-tile .tile-header { margin-bottom: 12px; }
    .stats-tile-compact { grid-column: span 1; grid-row: span 1; }
    .pulse-tile { grid-column: span 1; grid-row: span 1; }

    /* Token Quota Details */
    .token-content { display: flex; gap: 24px; height: 100%; align-items: center; min-width: 0; }
    .gauge-container { width: 140px; height: 140px; position: relative; flex-shrink: 0; }
    .circular-gauge { width: 100%; height: 100%; transform: rotate(-90deg); filter: drop-shadow(0 0 10px rgba(59,130,246,0.3)); }
    .circular-gauge circle { transition: stroke-dashoffset 1.5s cubic-bezier(0.16, 1, 0.3, 1); }
    .gauge-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
    .gauge-center .pct { font-size: 1.8rem; font-weight: 900; color: var(--content-primary); line-height: 1; }
    .gauge-center .used-label { font-size: 0.6rem; font-weight: 800; color: var(--content-tertiary); text-transform: uppercase; margin-top: 4px; letter-spacing: 0.05em; }
    
    .token-details { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 16px; min-width: 0; }
    .metrics-row { display: flex; gap: 16px; justify-content: space-between; }
    .m-metric .m-val { font-size: 1.2rem; font-weight: 900; color: var(--content-primary); }
    .m-metric .m-lab { font-size: 0.65rem; color: var(--content-tertiary); font-weight: 700; text-transform: uppercase; }
    
    .agent-bars { display: flex; flex-direction: column; gap: 8px; border-top: 1px solid var(--border-adaptive); padding-top: 12px; }
    .small-label { font-size: 0.65rem; font-weight: 800; color: var(--content-tertiary); text-transform: uppercase; margin-bottom: 2px; }
    .a-bar-wrap { display: flex; flex-direction: column; gap: 4px; }
    .a-bar-info { display: flex; justify-content: space-between; font-size: 0.75rem; font-weight: 700; color: var(--content-secondary); }
    .a-pct { color: var(--nexus-primary); }
    .a-bar-track { width: 100%; height: 6px; background: rgba(0,0,0,0.05); border-radius: 4px; overflow: hidden; }
    body.dark .a-bar-track { background: rgba(255,255,255,0.05); }
    .a-bar-fill { height: 100%; background: linear-gradient(90deg, var(--nexus-primary), var(--nexus-secondary)); border-radius: 4px; }
    .loading-state { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; color: var(--nexus-primary); }

    .tile-header { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; font-weight: 800; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--content-tertiary); }
    .tile-header mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .tile-header mat-icon.purple { color: var(--nexus-secondary); }
    .tile-header mat-icon.blue { color: var(--nexus-primary); }
    .tile-header mat-icon.orange { color: #f59e0b; }
    .tile-header mat-icon.green { color: var(--nexus-accent); }

    @media (max-width: 1150px) {
      .bento-grid { grid-template-columns: repeat(2, 1fr); grid-template-rows: auto; }
      .hero-strip { grid-column: span 2; }
      .agents-tile { grid-column: span 2; }
      .social-tile, .status-tower-tile { grid-row: span 2; }
      .compact-value { font-size: 2.2rem; font-weight: 900; letter-spacing: -0.04em; color: var(--content-primary); }
      .mini-bar-stack { display: flex; flex-direction: column; gap: 4px; margin-top: auto; }
      .m-bar { height: 4px; border-radius: 2px; background: var(--nexus-secondary); opacity: 0.8; }
      .m-bar.secondary { background: var(--border-adaptive); }
    }

    .nexus-link { margin-left: auto; text-decoration: none; color: var(--nexus-primary); font-size: 0.7rem; display: flex; align-items: center; gap: 4px; }

    /* Hero Strip */
    .hero-strip-content { display: flex; align-items: center; gap: 24px; height: 100%; }
    .nexus-radar-mini { width: 48px; height: 48px; position: relative; display: flex; align-items: center; justify-content: center; background: rgba(59,130,246,0.1); border-radius: 12px; color: var(--nexus-primary); }
    .radar-scanner { position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: 2px solid var(--nexus-primary); border-radius: 12px; opacity: 0.3; animation: miniRadar 2s infinite; }
    @keyframes miniRadar { 0% { scale: 1; opacity: 0.5; } 100% { scale: 1.4; opacity: 0; } }
    .hero-text h1 { font-size: 1.8rem; font-weight: 900; margin: 0; letter-spacing: -0.03em; line-height: 1; color: var(--content-primary); }
    .hero-text p { font-size: 0.9rem; color: var(--content-secondary); margin: 4px 0 0 0; }
    .hero-actions-row { margin-left: auto; }
    .accent-text { color: var(--nexus-primary); }

    .skeleton-overlay { position: absolute; inset: 0; z-index: 100; background: var(--bg-surface); padding: 24px; display: flex; flex-direction: column; gap: 16px; border-radius: inherit; }
    .sk-title { width: 40%; height: 20px; border-radius: 6px; }
    .sk-chart { width: 100%; flex: 1; border-radius: 12px; margin-top: 10px; }
    .sk-text { width: 100%; height: 12px; border-radius: 4px; }
    .sk-text.short { width: 60%; }
    .sk-circle { width: 48px; height: 48px; border-radius: 50%; }

    .analytics-core { display: flex; gap: 32px; align-items: stretch; flex: 1; min-height: 200px; padding: 12px 0; }
    .analytics-viz { flex: 2; position: relative; display: flex; align-items: center; justify-content: center; }
    .analytics-viz svg { width: 100%; height: 200px; overflow: visible; }
    .axis-labels text { font-size: 9px; font-weight: 800; fill: var(--content-tertiary); text-transform: uppercase; letter-spacing: 0.1em; }
    .chart-nodes circle { transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1); cursor: pointer; }
    .chart-nodes circle:hover { r: 6; fill: var(--nexus-secondary); }

    .analytics-sidebar { flex: 1; display: flex; flex-direction: column; gap: 14px; padding: 20px; border-left: 1px solid var(--border-adaptive); min-width: 180px; justify-content: center; background: rgba(255, 255, 255, 0.01); border-radius: 0 16px 16px 0; }
    .stat-group { display: flex; flex-direction: column; gap: 4px; }
    .stat-group.mini { scale: 0.85; transform-origin: left; opacity: 0.7; }
    .stat-label { font-size: 0.55rem; font-weight: 800; color: var(--content-tertiary); text-transform: uppercase; letter-spacing: 0.05em; }
    .stat-value { font-size: 1.1rem; font-weight: 900; color: var(--content-primary); line-height: 1.2; }
    .agent-name-cut { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 150px; display: block; }
    .stat-group.highlight .stat-value { color: #3b82f6; text-shadow: 0 0 15px rgba(59, 130, 246, 0.2); }

    .trend-badge { margin-left: auto; display: flex; align-items: center; gap: 4px; padding: 4px 10px; border-radius: 8px; font-size: 0.7rem; font-weight: 900; background: rgba(255, 255, 255, 0.03); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border: 1px solid rgba(255, 255, 255, 0.05); }
    .trend-badge.positive { background: rgba(16, 185, 129, 0.1); color: #10b981; }
    .trend-badge.negative { background: rgba(239, 68, 68, 0.1); color: #ef4444; }
    .trend-badge mat-icon { font-size: 14px; width: 14px; height: 14px; }

    /* Cognitive Metrics Style */
    .compact-value { font-size: 2.8rem; font-weight: 900; letter-spacing: -0.05em; color: var(--content-primary); line-height: 0.9; margin-bottom: 12px; display: flex; align-items: baseline; gap: 4px; }
    .unit-label { font-size: 0.8rem; font-weight: 800; color: var(--nexus-primary); text-transform: uppercase; letter-spacing: 0.05em; }

    .mini-bar-stack { display: flex; flex-direction: column; gap: 8px; margin-top: auto; }
    .m-metric { display: flex; justify-content: space-between; align-items: baseline; }
    .m-metric .m-lab { font-size: 0.6rem; font-weight: 800; color: var(--content-tertiary); text-transform: uppercase; }
    .m-metric .m-val { font-size: 0.85rem; font-weight: 900; color: var(--nexus-primary); }
    .m-bar-track { width: 100%; height: 4px; background: rgba(255,255,255,0.03); border-radius: 2px; overflow: hidden; }
    .m-bar { height: 100%; background: linear-gradient(90deg, var(--nexus-primary), var(--nexus-secondary)); border-radius: 2px; position: relative; }
    .m-bar::after { content: ''; position: absolute; top: 0; right: 0; bottom: 0; width: 20px; background: white; filter: blur(5px); opacity: 0.4; animation: scanGlow 2s infinite linear; }
    @keyframes scanGlow { 0% { transform: translateX(-100px); } 100% { transform: translateX(400px); } }


    /* Pulse */
    .news-ticker { flex: 1; display: flex; align-items: center; }
    .news-item { display: flex; flex-direction: column; gap: 4px; }
    .news-tag { font-size: 0.6rem; font-weight: 800; color: var(--nexus-primary); text-transform: uppercase; }
    .news-item p { font-size: 0.85rem; font-weight: 600; margin: 0; line-height: 1.3; color: var(--content-primary); }

    /* Social */
    .social-core { flex: 1; overflow-y: auto; padding-right: 4px; }
    .nexus-req-pill { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; background: var(--bg-surface-alt); padding: 10px 14px; border-radius: 16px; font-size: 0.8rem; font-weight: 700; border: 1px solid var(--border-adaptive); color: var(--content-primary); }
    .p-avatar { width: 28px; height: 28px; border-radius: 10px; background: var(--nexus-primary); color: white; display: flex; align-items: center; justify-content: center; font-size: 0.7rem; font-weight: 800; }
    .p-avatar-img { width: 28px; height: 28px; border-radius: 10px; object-fit: cover; }
    .p-actions { margin-left: auto; }
    .req-btn { background: #10b981; color: white; border: none; border-radius: 6px; width: 26px; height: 26px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
    
    .timeline-step { display: flex; align-items: center; gap: 14px; margin-bottom: 16px; }
    .p-presence-wrapper { position: relative; }
    .step-avatar { width: 36px; height: 36px; border-radius: 12px; object-fit: cover; border: 1px solid var(--border-adaptive); }
    .step-avatar-placeholder { width: 36px; height: 36px; border-radius: 12px; background: var(--bg-surface-alt); color: var(--content-secondary); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 0.8rem; }
    .presence-dot { position: absolute; bottom: -2px; right: -2px; width: 10px; height: 10px; border-radius: 50%; background: var(--content-tertiary); border: 2px solid var(--bg-surface); }
    .presence-dot.online { background: #10b981; box-shadow: 0 0 8px rgba(16,185,129,0.4); }
    .step-user { font-size: 0.9rem; font-weight: 800; display: block; color: var(--content-primary); }
    .step-status { font-size: 0.7rem; color: var(--content-secondary); font-weight: 600; }
    
    .timeline-step.clickable-step { cursor: pointer; transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1); padding: 4px; border-radius: 14px; }
    .timeline-step.clickable-step:hover { background: var(--bg-surface-alt); transform: translateX(4px); }
    .timeline-step.clickable-step:hover .step-avatar { border-color: var(--nexus-primary); box-shadow: 0 0 15px rgba(59,130,246,0.2); }

    .system-status { padding: 12px; border-radius: 16px; display: flex; align-items: center; gap: 10px; font-size: 0.7rem; font-weight: 800; background: var(--bg-surface-alt); color: var(--content-primary); }
    .status-pulse { width: 8px; height: 8px; border-radius: 50%; background: #10b981; animation: corePulse 2s infinite; }
    @keyframes corePulse { 0% { scale: 1; opacity: 1; } 50% { scale: 1.5; opacity: 0.5; } 100% { scale: 1; opacity: 1; } }

    /* Records */
    .compact-flow { display: flex; flex-direction: column; gap: 12px; height: 100%; overflow-y: auto; padding-right: 4px; }
    .flow-mini-item { display: flex; align-items: center; gap: 14px; padding: 14px; border-radius: 20px; background: var(--bg-surface); cursor: pointer; transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1); border: 1px solid var(--border-adaptive); }
    .flow-mini-item:hover { background: var(--bg-surface-alt); border-color: var(--nexus-primary); transform: translateX(4px); box-shadow: 0 10px 30px rgba(0,0,0,0.04); }
    .flow-avatar-box { width: 40px; height: 40px; border-radius: 14px; background: rgba(59,130,246,0.1); color: var(--nexus-primary); display: flex; align-items: center; justify-content: center; }
    .flow-avatar-box mat-icon { font-size: 20px; width: 20px; height: 20px; opacity: 0.7; }
    .f-avatar { width: 100%; height: 100%; border-radius: 14px; object-fit: cover; }
    .f-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .f-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 2px; }
    .f-name { font-weight: 800; font-size: 0.95rem; color: var(--content-primary); flex: 1; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; letter-spacing: -0.01em; }
    .f-time { font-size: 0.65rem; color: #10b981; font-weight: 800; text-align: right; background: rgba(16,185,129,0.05); padding: 2px 8px; border-radius: 6px; white-space: nowrap; margin-top: 2px; }
    
    .f-snippet-row { display: flex; align-items: center; gap: 8px; margin-top: 4px; min-width: 0; background: var(--bg-surface-alt); padding: 6px 10px; border-radius: 10px; }
    .f-snippet-avatar { width: 16px; height: 16px; border-radius: 50%; object-fit: cover; border: 1px solid var(--bg-surface); box-shadow: 0 2px 4px rgba(0,0,0,0.05); }
    .f-snippet-sender { font-size: 0.75rem; font-weight: 800; color: var(--content-primary); opacity: 0.9; white-space: nowrap; }
    .f-snippet-text { font-size: 0.75rem; color: var(--content-secondary); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }

    .f-new-indicator { width: 8px; height: 8px; border-radius: 50%; background: #3b82f6; animation: corePulse 2s infinite; }
    .f-new-msg { border-color: rgba(59, 130, 246, 0.4) !important; background: rgba(59, 130, 246, 0.05) !important; }
    .f-new-msg .f-snippet-text { color: var(--content-primary); font-weight: 700; }

    /* Insights */
    .pro-tip-box { flex: 1; background: var(--bg-surface-alt); border-radius: 20px; padding: 20px; display: flex; flex-direction: column; gap: 12px; }
    .tip-icon { width: 36px; height: 36px; border-radius: 12px; background: var(--bg-surface); color: var(--nexus-primary); display: flex; align-items: center; justify-content: center; }
    .pro-tip-box h4 { font-size: 1rem; font-weight: 900; margin: 0; color: var(--content-primary); }
    .pro-tip-box p { font-size: 0.85rem; margin: 0; line-height: 1.4; color: var(--content-secondary); }
    .insight-meta { display: flex; gap: 12px; margin-top: 16px; }
    .meta-tag { font-size: 0.65rem; font-weight: 800; background: var(--bg-surface); color: var(--content-primary); padding: 4px 10px; border-radius: 10px; }

    /* Agents */
    .agent-compact-list { display: flex; gap: 16px; overflow-x: auto; padding: 12px 2px; margin-top: -4px; scrollbar-width: none; }
    .agent-compact-list::-webkit-scrollbar { display: none; }
    .agent-puck { flex: 0 0 auto; display: flex; align-items: center; gap: 12px; background: var(--bg-surface); padding: 12px 20px; border-radius: 20px; cursor: pointer; transition: all 0.2s; border: 1px solid var(--border-adaptive); }
    .agent-puck:hover { background: var(--bg-surface-alt); transform: scale(1.05); border-color: var(--nexus-primary); }
    .agent-puck .a-icon { width: 32px; height: 32px; border-radius: 10px; background: rgba(59,130,246,0.1); color: var(--nexus-primary); display: flex; align-items: center; justify-content: center; }
    .agent-puck .a-label { font-size: 0.8rem; font-weight: 800; color: var(--content-primary); }

    /* Guest Overlay */
    .guest-overlay { 
       position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
       background: rgba(0,0,0,0.4); backdrop-filter: var(--blur-medium);
       -webkit-backdrop-filter: var(--blur-medium);
       display: flex; align-items: center; justify-content: center; z-index: 2000;
       animation: fadeInOverlay 0.6s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes fadeInOverlay { from { opacity: 0; backdrop-filter: blur(0); } to { opacity: 1; backdrop-filter: var(--blur-medium); } }

    .landing-card { background: var(--bg-surface); padding: 80px 40px; border-radius: 48px; text-align: center; max-width: 500px; display: flex; flex-direction: column; align-items: center; gap: 32px; box-shadow: 0 40px 100px rgba(0,0,0,0.1); border: 1px solid var(--border-adaptive); }
    .landing-title { font-size: 3rem; font-weight: 900; letter-spacing: -0.04em; margin: 0; line-height: 1; color: var(--content-primary); }
    .landing-title .accent { color: #3b82f6; }
    .landing-subtitle { font-size: 1.1rem; color: var(--content-secondary); font-weight: 600; line-height: 1.6; margin: 0; }
    .landing-actions { display: flex; flex-direction: column; gap: 12px; width: 100%; }
    
    .guest-toggle {
       background: none; border: none; color: var(--content-tertiary); font-size: 0.8rem; font-weight: 900;
       letter-spacing: 0.1em; cursor: pointer; margin-top: 12px; transition: 0.3s;
    }
    .guest-toggle:hover { color: #3b82f6; }

    .nexus-hero-btn { 
       background: var(--content-primary); color: var(--bg-main); border: none; padding: 20px 40px; border-radius: 20px; 
       font-weight: 900; font-size: 1rem; cursor: pointer; display: flex; align-items: center; gap: 12px;
       justify-content: center; transition: 0.3s;
    }
    .nexus-hero-btn:hover { transform: translateY(-4px); box-shadow: 0 20px 40px rgba(0,0,0,0.15); }

    .nexus-btn-ghost-alt {
       background: var(--bg-surface-alt); color: var(--content-primary); border: 1px solid var(--border-adaptive);
       padding: 20px 40px; border-radius: 20px; font-weight: 900; font-size: 1rem; cursor: pointer;
       display: flex; align-items: center; gap: 12px; justify-content: center; transition: 0.3s;
    }
    .nexus-btn-ghost-alt:hover { background: rgba(59,130,246,0.08); color: #3b82f6; border-color: #3b82f6; }

    .radar-scan-large { position: relative; width: 100px; height: 100px; display: flex; align-items: center; justify-content: center; color: #3b82f6; background: rgba(59,130,246,0.1); border-radius: 32px; margin-bottom: 8px; }
    .radar-scan-large mat-icon { font-size: 48px; width: 48px; height: 48px; }
    .pulse-ring { position: absolute; border: 2px solid #3b82f6; border-radius: 32px; opacity: 0; }
    .ring-1 { width: 100%; height: 100%; animation: pulseL 3s infinite; }
    .ring-2 { width: 100%; height: 100%; animation: pulseL 3s infinite 1.5s; }
    @keyframes pulseL { 0% { scale: 1; opacity: 0.5; } 100% { scale: 1.8; opacity: 0; } }

    @media (max-width: 1024px) {
      .bento-grid { grid-template-columns: repeat(2, 1fr); grid-template-rows: auto; }
      .hero-strip { grid-column: span 2; }
      .agents-tile { grid-column: span 2; }
    }

    @media (max-width: 600px) {
      .nexus-container { padding: calc(16px + env(safe-area-inset-top, 0px)) 16px calc(120px + env(safe-area-inset-bottom, 0px)); }
      .bento-grid { grid-template-columns: 1fr; gap: 12px; }
      .bento-tile { grid-column: span 1 !important; grid-row: auto !important; padding: 20px; min-height: 160px; }
      
      .hero-strip-content { flex-direction: column; text-align: center; gap: 16px; padding: 12px 0; }
      .hero-actions-row { margin: 0; width: 100%; }
      .hero-text h1 { font-size: 1.5rem; }
      
      .compact-value { font-size: 1.8rem; }
      .analytics-viz svg { height: 90px; }
      
      .token-content { flex-direction: column; gap: 20px; align-items: center; }
      .token-details { width: 100%; border-top: 1px solid var(--border-adaptive); padding-top: 16px; }
      
      .landing-card { padding: 40px 24px; border-radius: 32px; width: 90vw; gap: 24px; }
      .landing-title { font-size: 2.2rem; }
    }
  `]
})
export class HomeComponent implements OnInit {
  private destroy$ = new Subject<void>();
  userName = 'User';
  greeting = 'Welcome';
  showAuthOverlay = true;
  recentChats: (ChatSession & {
    _computedName?: string;
    _computedAvatar?: string;
    _computedSnippet?: { text: string; name?: string; avatar?: string; };
    _hasNew?: boolean;
  })[] = [];
  stats = {
    totalSessions: 0,
    activeAgents: 0,
    totalMessages: 0
  };

  chartData = {
    lineD: 'M0,120 L400,120',
    areaD: 'M0,120 L400,120 Z',
    labels: [] as string[]
  };

  dynamicInsight = 'Scanning your neural activity for real-time insights...';
  dynamicBrief = 'Calibrating Intelligence Brief...';
  currentUserId: string | null = null;
  tokenUsage: { agents: any[], limit: number, totalUsed: number, nextReset: string, dashArray?: string, percentUsed?: number } | null = null;
  daysToReset: number = 7;
  protected readonly Math = Math;
  
  // Perceived Performance State
  isLoading = true;
  isAnalyticsLoading = true;
  
  // Hero State
  parseFloat = parseFloat;

  // Analytics State
  weeklyTrend = 0;
  peakDayLabel = 'N/A';
  peakDayValue = 0;
  dayLabels: string[] = [];
  totalNeuralOps = 0;
  topAgentName = 'N/A';
  topAgentOps = 0;
  
  // Advanced Analytics
  intelligenceBreadth = 0; // % of agents used
  sessionDepth = 0;        // avg msgs/session
  primeHour = 'N/A';       // peak activity hour
  neuralQuotient = 0;      // 0-100 engagement score
  totalAvailableAgents = 1;

  user$: Observable<any>;
  featuredAgents$: Observable<Agent[]> = of([]);
  friendRequests$: Observable<any[]> = of([]);

  private activeFriendsSubject = new BehaviorSubject<any[]>([]);
  activeFriends$ = this.activeFriendsSubject.asObservable();

  constructor(
    public authService: AuthService,
    private historyService: HistoryService,
    private apiService: ApiService,
    private webSocketService: WebSocketService,
    public i18n: I18nService,
    private router: Router
  ) {
    this.user$ = this.authService.user$;
  }

  ngOnInit() {
    this.setGreeting();
    
    // Harden Initialization: Wait for authorized user before attaching listeners
    this.authService.user$.pipe(takeUntil(this.destroy$)).subscribe(user => {
      if (user?.id) {
        this.currentUserId = user.id;
        this.userName = user.name || 'User';
        this.loadRealDashboardData();
        this.setupPresenceListener();
        this.setupSocketListeners();
      } else {
        this.loadGuestDashboardData();
      }
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadGuestDashboardData() {
    // 1. Social Data defaults
    this.friendRequests$ = of([]);
    this.activeFriendsSubject.next([]);

    // 2. Clear analytics payload safely
    this.isAnalyticsLoading = false;
    this.isLoading = false;
    this.apiService.getAgents().subscribe({
      next: agents => this.totalAvailableAgents = agents.length,
      error: () => this.totalAvailableAgents = 3
    });
    this.processCombinedAnalytics([], []);
    
    // 3. Fallback Agent View
    this.featuredAgents$ = this.apiService.getAgents().pipe(map(agents => agents.slice(0, 8)));

    // 4. Guest Usage Limit Mock
    this.tokenUsage = {
      totalUsed: 0,
      limit: 1000,
      agents: [],
      nextReset: new Date(new Date().getTime() + 24*60*60*1000).toISOString(),
      percentUsed: 0,
      dashArray: '0 283'
    };
    this.daysToReset = 1;
  }

  private setupPresenceListener() {
    this.webSocketService.onUserStatusChanged().pipe(takeUntil(this.destroy$)).subscribe({
      next: (update) => {
        const current = this.activeFriendsSubject.value;
        const updated = current.map(f => {
          if (f.id === update.userId) {
            return { ...f, online: update.online };
          }
          return f;
        });
        this.activeFriendsSubject.next(updated);
      }
    });
  }

  private setupSocketListeners() {
    this.webSocketService.onNewMessage().pipe(takeUntil(this.destroy$)).subscribe((event) => {
      const chatIndex = this.recentChats.findIndex(c => c.id === event.chatId);
      
      if (chatIndex !== -1) {
        // 1. Update existing chat
        const chat = this.recentChats[chatIndex];
        
        // Push new message to session for snippet calculation
        if (!chat.messages) chat.messages = [];
        chat.messages.push(event.message);
        
        chat.updatedAt = event.message.createdAt;
        chat._computedSnippet = this.getChatSnippet(chat);
        chat._hasNew = true;
        
        // 2. Re-sort: Move to top and create new array reference for Angular CD
        const updatedChats = [...this.recentChats];
        const [movedChat] = updatedChats.splice(chatIndex, 1);
        this.recentChats = [movedChat, ...updatedChats];
      } else {
        // 3. Optional: If it's a new chat, we could refresh top 10
        this.loadChatSessionsSilently();
      }
    });
  }

  private loadChatSessionsSilently() {
    this.historyService.getChats().pipe(take(1)).subscribe(chats => {
      this.processCombinedAnalytics(chats, []); // Partial re-process for recent chats
    });
  }

  private setGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) this.greeting = 'Good Morning';
    else if (hour < 18) this.greeting = 'Good Afternoon';
    else this.greeting = 'Good Evening';
  }

  private loadUserData() {
    this.authService.user$.subscribe((user: any) => {
      if (user?.id) {
        this.currentUserId = user.id;
      }
      if (user?.name) {
        this.userName = user.name;
      }
    });
  }

  private loadRealDashboardData() {
    // 1. Social Data
    this.friendRequests$ = this.authService.listIncomingFriendRequests();
    this.authService.listFriends().pipe(take(1)).subscribe(friends => {
      this.activeFriendsSubject.next(friends);
    });

    // 2. Multi-Source Analytics (Chats + Agent History + Global Base)
    this.isAnalyticsLoading = true;
    forkJoin({
      chats: this.historyService.getChats().pipe(take(1)),
      history: this.historyService.getHistory().pipe(take(1)),
      allAgents: this.apiService.getAgents().pipe(take(1))
    }).subscribe({
      next: (data: { chats: ChatSession[], history: any[], allAgents: Agent[] }) => {
        this.totalAvailableAgents = Math.max(1, data.allAgents.length);
        this.processCombinedAnalytics(data.chats, data.history);
        this.generateAIAnalyticsInsight(data.chats);
        this.isAnalyticsLoading = false;
        this.isLoading = false;
      },
      error: () => {
        console.error('Failed to load combined diagnostics');
        this.isAnalyticsLoading = false;
        this.isLoading = false;
      }
    });

    // 3. Trending Agents
    this.featuredAgents$ = this.apiService.getAgents().pipe(map(agents => agents.slice(0, 8)));

    // 4. Token Usage
    this.apiService.getMyTokenUsage().pipe(take(1)).subscribe({
      next: (usage) => {
        this.tokenUsage = usage;
        if (!this.tokenUsage) return;
        const resetDate = new Date(usage.nextReset);
        const diffHours = (resetDate.getTime() - new Date().getTime()) / (1000 * 60 * 60);
        this.daysToReset = Math.max(0, Math.ceil(diffHours / 24));

        // Ensure UI stays stable if limit is 0
        if (this.tokenUsage.limit === 0) this.tokenUsage.limit = 100000;

        // Calculate the SVG circle properties for the dashboard
        const totalUsed = this.tokenUsage.totalUsed || 0;
        const limit = this.tokenUsage.limit || 100000;
        const percent = Math.min(100, Math.max(0, (totalUsed / limit) * 100));
        this.tokenUsage.percentUsed = percent;
        this.tokenUsage.dashArray = `${(percent / 100) * 283} 283`;
      },
      error: (err) => console.error('Failed to load token usage:', err)
    });
  }

  private processCombinedAnalytics(chats: ChatSession[], history: any[]) {
    // 1. Process Recent Chats for UI
    this.recentChats = [...chats]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 10)
      .map(chat => ({
        ...chat,
        _computedName: this.getChatName(chat),
        _computedAvatar: this.getChatAvatar(chat),
        _computedSnippet: this.getChatSnippet(chat)
      }));

    // 2. Global Totals
    this.stats.totalSessions = chats.length;
    this.stats.activeAgents = new Set(chats.flatMap(c => c.agentIds)).size;

    const chatMsgCount = chats.reduce((acc, c) => acc + (c.messages?.length || 0), 0);
    const agentOpsCount = history.length;
    this.stats.totalMessages = chatMsgCount + agentOpsCount;
    this.totalNeuralOps = this.stats.totalMessages;

    // 3. Generate 7D & 14D Windows
    const today = new Date();
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(today.getDate() - (6 - i));
      return d.toISOString().split('T')[0];
    });

    const prev7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(today.getDate() - (13 - i));
      return d.toISOString().split('T')[0];
    });

    const dayNames = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    this.dayLabels = last7Days.map(date => dayNames[new Date(date).getDay()]);

    // 4. Calculate Activity Volume
    const getVolumeForDate = (date: string) => {
      const chatVol = chats.filter(c => c.updatedAt?.startsWith(date))
        .reduce((acc, c) => acc + (c.messages?.length || 0), 0);
      const histVol = history.filter(h => h.createdAt?.startsWith(date)).length;
      return chatVol + histVol;
    };

    const currentPeriodVol = last7Days.map(d => getVolumeForDate(d));
    const previousPeriodVol = prev7Days.map(d => getVolumeForDate(d));

    const currentTotal = currentPeriodVol.reduce((a, b) => a + b, 0);
    const previousTotal = previousPeriodVol.reduce((a, b) => a + b, 0);

    // 5. Trend & Peak Analysis
    if (previousTotal > 0) {
      this.weeklyTrend = ((currentTotal - previousTotal) / previousTotal) * 100;
    } else {
      this.weeklyTrend = currentTotal > 0 ? 100 : 0;
    }

    const maxVal = Math.max(...currentPeriodVol, 1);
    const peakIdx = currentPeriodVol.indexOf(Math.max(...currentPeriodVol));
    this.peakDayLabel = this.dayLabels[peakIdx];
    this.peakDayValue = currentPeriodVol[peakIdx];

    // 5.5 Advanced Intelligence Suite
    // A. Agent Discovery (Breadth)
    const uniqueAgentIds = new Set(chats.flatMap(c => c.agentIds).filter(id => !!id));
    let discoveryCount = uniqueAgentIds.size;
    if (discoveryCount === 0 && chats.length > 0) discoveryCount = 1; // Count general intelligence as 1
    this.intelligenceBreadth = (discoveryCount / this.totalAvailableAgents) * 100;

    // B. Session Complexity (Avg messages per session)
    this.sessionDepth = chats.length > 0 ? (chatMsgCount / chats.length) : 0;

    // C. Prime Hour (Peak temporal activity)
    const hourMap: Record<number, number> = {};
    chats.forEach(c => {
      const hour = new Date(c.updatedAt).getHours();
      hourMap[hour] = (hourMap[hour] || 0) + (c.messages?.length || 0);
    });
    const sortedHours = Object.entries(hourMap).sort((a, b) => b[1] - a[1]);
    if (sortedHours.length > 0) {
      const bestHour = parseInt(sortedHours[0][0]);
      this.primeHour = bestHour === 0 ? '12 AM' : bestHour > 12 ? `${bestHour - 12} PM` : `${bestHour} AM`;
    }

    // D. Neural Quotient (NQ) - Engagement Score
    // Score based on Volume (40%), Discovery (30%), and Consistency (30%)
    const volumeScore = Math.min(40, (currentTotal / 100) * 40);
    const discoveryScore = Math.min(30, (this.intelligenceBreadth / 10) * 30);
    const consistencyScore = currentPeriodVol.filter(v => v > 0).length * (30/7);
    const baseScore = currentTotal > 0 ? 10 : 0; // Baseline for any activity
    this.neuralQuotient = Math.round(baseScore + volumeScore + discoveryScore + consistencyScore);
    if (this.neuralQuotient > 100) this.neuralQuotient = 100;

    // 5.7 Top Agent Pulse (7D)
    const agentActivityMap: Record<string, number> = {};
    chats.forEach(c => {
      if (c.agentNames?.[0]) {
        agentActivityMap[c.agentNames[0]] = (agentActivityMap[c.agentNames[0]] || 0) + (c.messages?.length || 0);
      }
    });
    history.forEach(h => {
      if (h.agentName) {
        agentActivityMap[h.agentName] = (agentActivityMap[h.agentName] || 0) + 1;
      }
    });

    const sortedAgents = Object.entries(agentActivityMap).sort((a, b) => b[1] - a[1]);
    if (sortedAgents.length > 0) {
      this.topAgentName = sortedAgents[0][0];
      this.topAgentOps = sortedAgents[0][1];
    } else if (chats.length > 0) {
      this.topAgentName = this.getChatName(chats[0]);
      this.topAgentOps = chats[0].messages?.length || 0;
    } else {
      this.topAgentName = 'None Detected';
      this.topAgentOps = 0;
    }

    // 6. SVG Visualization (High Contrast & Expansive Flow)
    const points = currentPeriodVol.map((val, i) => {
      const x = (i / 6) * 400;
      // Use 20-180 range in a 200-height viewBox
      const y = 180 - (val / maxVal) * 150; 
      return `${x},${y}`;
    });

    this.chartData.lineD = `M${points.join(' L')}`;
    this.chartData.areaD = `${this.chartData.lineD} L400,200 L0,200 Z`;

    this.dynamicBrief = currentTotal > 0 
      ? `System engagement at ${currentTotal} operations this week. Efficiency ${this.weeklyTrend >= 0 ? 'increasing' : 'stabilizing'} by ${Math.abs(this.weeklyTrend).toFixed(1)}%.`
      : 'Calm waters. Start a new session to populate your intelligence metrics.';
  }

  private generateAIAnalyticsInsight(chats: ChatSession[]) {
    if (chats.length === 0) {
      this.dynamicInsight = "I'm standing by. Once we've had a few more sessions, I'll be able to provide deep neural insights into your workflow.";
      return;
    }

    const recentTitles = chats.slice(0, 5).map(c => c.groupName || c.agentNames[0]).join(', ');
    const prompt = `Based on these recent AI chat session topics: [${recentTitles}], provide one very short, professional 'Command Center Insight' (max 20 words). Act as an advanced AI assistant.`;

    this.apiService.generateContentViaGateway(prompt).subscribe({
      next: (res) => this.dynamicInsight = res.content,
      error: () => this.dynamicInsight = "Collaborative synchronicity is high. Continue focusing on your most active agents for peak efficiency."
    });
  }

  navigateToChat(chatId: string) {
    this.router.navigate(['/chat', chatId]);
  }

  openChatWithFriend(friendId: string) {
    // 1. Search for existing 1-on-1 chat
    this.historyService.getChats().pipe(take(1)).subscribe(chats => {
      const existing = chats.find(c => !c.isGroup && c.participants.some(p => p.id === friendId));
      if (existing) {
        this.navigateToChat(existing.id);
      } else {
        // 2. Navigate to chat with query param for new conv
        this.router.navigate(['/chat'], { queryParams: { friendId } });
      }
    });
  }

  getChatSnippet(chat: ChatSession): { text: string; name?: string; avatar?: string } {
    if (!chat.messages || chat.messages.length === 0) return { text: 'Initializing transmission...' };
    const last = chat.messages[chat.messages.length - 1];

    return {
      text: last.text || last.content || 'Transmission metadata...',
      name: last.sender === this.currentUserId ? 'You' : last.senderName,
      avatar: last.senderAvatar
    };
  }

  getChatName(chat: ChatSession): string {
    if (chat.groupName) return chat.groupName;
    if (chat.agentNames && chat.agentNames.length > 0) return chat.agentNames[0];

    // Fallback for 1-on-1 chat
    if (!chat.isGroup && chat.participants.length > 0) {
      const other = chat.participants.find(p => p.id !== this.currentUserId);
      if (other) return other.name || other.username;
    }

    return 'Synchronized Session';
  }

  getChatAvatar(chat: ChatSession): string | undefined {
    if (chat.groupAvatar) return chat.groupAvatar;

    // Fallback for 1-on-1 chat
    if (!chat.isGroup && chat.participants.length > 0) {
      const other = chat.participants.find(p => p.id !== this.currentUserId);
      if (other) return other.profilePicUrl;
    }

    return undefined;
  }
}
