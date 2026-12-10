import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatSliderModule } from '@angular/material/slider';
import { PersonalAssistantService, AssistantMessage, AssistantSettings, AssistantSession } from '../services/personal-assistant.service';
import { trigger, transition, style, animate } from '@angular/animations';
import { Subscription } from 'rxjs';
import { ParseContentPipe, RenderMarkdownPipe, SafeStylePipe } from './assistant.pipes';

import { DragDropModule, CdkDragEnd } from '@angular/cdk/drag-drop';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-personal-assistant',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, DragDropModule, MatButtonModule, MatSliderModule, ParseContentPipe, RenderMarkdownPipe, SafeStylePipe],
  template: `
    <!-- Trigger Button (Draggable & Persistent) -->
    <div 
      class="assistant-trigger-wrapper" 
      cdkDrag 
      [cdkDragFreeDragPosition]="nodePosition" (cdkDragEnded)="savePosition($event)"
      [class.open]="isOpen"
    >
      <button class="assistant-trigger liquid-glass-heavy" (click)="toggleAssistant()">
        <div class="inner-icon-rotator" [class.rotated]="isOpen">
          <mat-icon *ngIf="!isOpen">smart_toy</mat-icon>
          <mat-icon *ngIf="isOpen">close</mat-icon>
        </div>
      </button>
    </div>

    <!-- Assistant Window & Overlay -->
    <div 
      class="assistant-overlay" 
      *ngIf="isOpen" 
      (click)="toggleAssistant()"
      [@fade]
    ></div>

    <div class="assistant-sidebar-container" *ngIf="isOpen" [@sidebarSlide]>
      <div 
        class="assistant-panel" 
        [class.solid-bg]="!settings.clearMode"
        [style.--accent]="settings.themeColor"
      >
        <div class="assistant-bg-layer" 
             [style.background]="settings.background | safeStyle" 
             [style.opacity]="settings.bgOpacity"></div>
        
        <!-- Premium Header -->
        <div class="panel-header">
          <button class="icon-btn history-toggle" (click)="toggleHistory()" title="History">
            <mat-icon>{{ isHistoryOpen ? 'chat' : 'menu' }}</mat-icon>
          </button>
          
          <div class="header-info">
             <div class="assistant-pfp-mini">
                <img [src]="settings.pfp" alt="Assistant">
             </div>
             <div class="title-stack">
                <span class="assistant-brand">{{ settings.name || 'Assistant' }}</span>
                <span class="assistant-status">Co-pilot</span>
             </div>
          </div>

          <div class="header-actions">
            <button class="icon-btn new-chat-btn" (click)="createNewSession()" title="New Chat">
              <mat-icon>add_comment</mat-icon>
            </button>
            <button class="icon-btn" (click)="toggleSettings()" title="Customize">
              <mat-icon>palette</mat-icon>
            </button>
            <button class="icon-btn close-main-btn" (click)="toggleAssistant()" title="Close">
              <mat-icon>close</mat-icon>
            </button>
          </div>
        </div>

        <!-- Chat Area -->
        <div class="chat-messages custom-scrollbar" #scrollContainer *ngIf="!isHistoryOpen && !showSettings">
          <div 
            *ngFor="let msg of messages; let i = index" 
            class="message-wrapper"
            [class.user-wrapper]="msg.role === 'user'"
            [class.assistant-wrapper]="msg.role === 'assistant'"
          >
            <div 
              class="message-bubble" 
              [class.user]="msg.role === 'user'" 
              [class.assistant]="msg.role === 'assistant'"
              [@messagePop]
            >
              <!-- Planning Node Sync Loader -->
              <div *ngIf="msg.isPlanning" class="neural-typing-wave">
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
              </div>

              <!-- Autonomous Working Loader -->
              <div *ngIf="msg.isWorking" class="neural-cooking-loader">
                <div class="loader-ring"></div>
                <div class="loader-text">{{ msg.content }}</div>
              </div>

              <div class="bubble-content" *ngIf="!msg.isPlanning && !msg.isWorking">
                <ng-container *ngFor="let part of msg.content | parseContent">
                  <div *ngIf="part.type === 'text'" [innerHTML]="part.value | renderMarkdown"></div>
                  <div *ngIf="part.type === 'generated'" class="neural-content-highlight liquid-glass-heavy">
                    <div class="highlight-label">
                      <mat-icon>auto_awesome</mat-icon>
                      <span>Neural Output</span>
                    </div>
                    <div class="highlight-body" [innerHTML]="part.value | renderMarkdown"></div>
                  </div>
                </ng-container>
              </div>
              
              <!-- Task Plan Overview -->
              <div *ngIf="msg.plan" class="plan-overview-card liquid-glass-heavy" [@panelSlide]>
                <div class="plan-header-title">
                  <mat-icon>terminal</mat-icon>
                  <span>Execution Strategy</span>
                </div>
                
                <p class="plan-desc">{{ msg.plan.actionDescription }}</p>
                
                <ul class="plan-steps">
                  <li *ngFor="let step of msg.plan.steps">
                    <mat-icon>sync_alt</mat-icon>
                    {{ step }}
                  </li>
                </ul>

                <div class="plan-entities">
                  <div *ngIf="msg.plan.agentName" class="entity-tag">
                    <mat-icon>smart_toy</mat-icon>
                    {{ msg.plan.agentName }}
                  </div>
                  <div *ngIf="msg.plan.friendName" class="entity-tag">
                    <div class="entity-avatar-mini" *ngIf="msg.plan.friendPic">
                      <img [src]="msg.plan.friendPic" [alt]="msg.plan.friendName">
                    </div>
                    <mat-icon *ngIf="!msg.plan.friendPic">account_circle</mat-icon>
                    {{ msg.plan.friendName }}
                  </div>
                </div>

                <div class="plan-actions">
                  <button class="confirm-btn liquid-glass-heavy shining-btn" (click)="confirmPlan(msg)">
                     Execute Sequence
                  </button>
                  <button class="cancel-btn" (click)="dismissPlan(msg)">Abort</button>
                </div>
              </div>

              <!-- Action Confirmation (Unified) -->
              <div *ngIf="msg.action && !msg.plan" class="plan-overview-card liquid-glass-heavy" [@panelSlide]>
                <div class="plan-header-title">
                  <mat-icon>{{ getActionIcon(msg.action.type) }}</mat-icon>
                  <span>Automated Suggestion</span>
                </div>
                <p class="plan-desc">{{ msg.content }}</p>
                <div class="plan-actions">
                  <button class="confirm-btn liquid-glass-heavy shining-btn" (click)="confirmAction(msg.action)">
                     Confirm
                  </button>
                  <button class="cancel-btn" (click)="dismissPlan(msg)">Abort</button>
                </div>
              </div>
            </div>
            <span class="timestamp" *ngIf="msg.role === 'assistant'">{{ msg.timestamp | date:'shortTime' }}</span>
          </div>
        </div>

        <!-- History Panel -->
        <div class="history-panel" *ngIf="isHistoryOpen" [@panelSlide] (click)="toggleHistory()">
          <div class="history-header" (click)="$event.stopPropagation()">
            <div class="history-title-row">
              <h3>History</h3>
              <button class="icon-btn" (click)="toggleHistory()">
                <mat-icon>close</mat-icon>
              </button>
            </div>
            <button class="new-chat-banner liquid-glass-heavy" (click)="createNewSession()">
               <mat-icon>add</mat-icon> Start New Conversation
            </button>
          </div>
          <div class="sessions-list custom-scrollbar" (click)="$event.stopPropagation()">
            <div 
              *ngFor="let session of sessions" 
              class="session-item"
              [class.active]="session.id === currentSessionId"
              (click)="switchSession(session.id)"
            >
              <div class="session-info">
                <span class="session-title">{{ session.title }}</span>
                <span class="session-date">{{ session.lastUpdated | date:'mediumDate' }}</span>
              </div>
              <button class="delete-session-btn" (click)="deleteSession($event, session.id)">
                <mat-icon>delete_outline</mat-icon>
              </button>
            </div>
          </div>
        </div>

        <!-- Premium Input Area -->
        <div class="panel-input-area" *ngIf="!showSettings && !isHistoryOpen">
          <div class="input-container liquid-glass-heavy">
            <textarea 
              #assistantTextArea
              rows="1"
              [(ngModel)]="userInput" 
              (input)="onInput()"
              (keydown.enter)="$event.preventDefault(); sendMessage()" 
              placeholder="Message Assistant..."
              class="assistant-input-textarea"
            ></textarea>
            <button class="send-btn" (click)="sendMessage()" [disabled]="!userInput.trim()">
              <mat-icon>arrow_upward</mat-icon>
            </button>
          </div>
        </div>

        <!-- Settings Overlay (Elite Frosted Glass) -->
      <div class="settings-overlay-panel" *ngIf="showSettings">
        <div class="settings-header">
          <h4>Assistant Protocol</h4>
          <button class="icon-btn" (click)="showSettings = false">
            <mat-icon>close</mat-icon>
          </button>
        </div>

        <div class="settings-content custom-scrollbar">
          <!-- Neural Identity -->
          <div class="setting-item modern-setting-item">
            <div class="item-header">
               <mat-icon>badge</mat-icon>
               <label>Neural Identity</label>
            </div>
            <input type="text" class="premium-input" [(ngModel)]="settings.name" (ngModelChange)="updateSettings({name: settings.name})" placeholder="Designate assistant name...">
          </div>

          <!-- Avatar / PFP -->
          <div class="setting-item modern-setting-item">
            <div class="item-header">
               <mat-icon>face</mat-icon>
               <label>Visual Manifestation</label>
            </div>
            <div class="media-upload-area">
              <div class="media-preview pfp-preview" *ngIf="settings.pfp">
                 <img [src]="settings.pfp" alt="PFP">
              </div>
              <div class="media-input-stack">
                 <input type="text" class="premium-input" [(ngModel)]="settings.pfp" (ngModelChange)="updateSettings({pfp: settings.pfp})" placeholder="Image URL or Base64">
                 <div class="media-btn-row">
                   <button class="nexus-hero-btn compact" (click)="pfpInput.click()">
                     <mat-icon>cloud_upload</mat-icon> Upload Asset
                   </button>
                   <button class="remove-asset-btn" (click)="removeAsset('pfp')" title="Reset to Default">
                     <mat-icon>delete_sweep</mat-icon>
                   </button>
                 </div>
                 <input #pfpInput type="file" hidden (change)="onFileSelected($event, 'pfp')" accept="image/*">
              </div>
            </div>
          </div>

          <!-- Glass Tint -->
          <div class="setting-item modern-setting-item">
            <div class="item-header">
               <mat-icon>wallpaper</mat-icon>
               <label>Atmospheric Backdrop</label>
            </div>
            <div class="media-upload-area">
              <div class="media-preview bg-preview" *ngIf="settings.background" [style.background]="settings.background | safeStyle" style="background-size: cover; background-position: center;"></div>
              <div class="media-input-stack">
                 <input type="text" class="premium-input" [(ngModel)]="settings.background" (ngModelChange)="updateSettings({background: settings.background})" placeholder="CSS color / gradient / url(...)">
                 <div class="media-btn-row">
                   <button class="nexus-btn-ghost-alt compact" (click)="bgInput.click()">
                     <mat-icon>wallpaper</mat-icon> Browse Local
                   </button>
                   <button class="remove-asset-btn" (click)="removeAsset('background')" title="Reset to Default">
                     <mat-icon>delete_sweep</mat-icon>
                   </button>
                 </div>
                 <input #bgInput type="file" hidden (change)="onFileSelected($event, 'background')" accept="image/*">
              </div>
            </div>
          </div>

          <!-- Background Intensity -->
          <div class="setting-item modern-setting-item">
            <div class="item-header">
               <mat-icon>blur_on</mat-icon>
               <label>Neural Density (Backdrop Opacity)</label>
            </div>
            <div class="slider-wrapper">
               <mat-slider min="0" max="100" class="premium-slider">
                 <input matSliderThumb [(ngModel)]="bgIntensity" (ngModelChange)="updateSettings({bgOpacity: bgIntensity/100})">
               </mat-slider>
               <span class="slider-value">{{ bgIntensity }}%</span>
            </div>
          </div>

          <!-- Accent Color -->
          <div class="setting-item modern-setting-item">
            <div class="item-header">
               <mat-icon>palette</mat-icon>
               <label>Bioluminescent Accent</label>
            </div>
            <div class="color-presets">
               <div *ngFor="let color of colors" 
                    class="color-dot premium-dot" 
                    [style.background]="color"
                    [class.active]="settings.themeColor === color"
                    (click)="updateSettings({themeColor: color})">
               </div>
            </div>
          </div>

          <!-- Clear Mode Toggle -->
          <div class="setting-item modern-setting-item">
            <div class="item-header">
               <mat-icon>opacity</mat-icon>
               <label>Transparency Protocol (Clear Mode)</label>
            </div>
            <div class="toggle-wrapper">
               <button class="toggle-btn" [class.active]="settings.clearMode" (click)="updateSettings({clearMode: true})">Enabled</button>
               <button class="toggle-btn" [class.active]="!settings.clearMode" (click)="updateSettings({clearMode: false})">Disabled</button>
            </div>
            <p class="setting-hint">When disabled, the co-pilot window will use a solid, high-contrast background.</p>
          </div>

          <!-- Core Actions -->
          <div class="setting-item">
            <label>Neural Brain Maintenance</label>
            <button class="purge-btn" (click)="confirmPurge()">
              <mat-icon>terminal</mat-icon>
              Purge Neural Memory
            </button>
          </div>

          <!-- Sync Status -->
          <div class="synced-indicator">
            <div class="sync-pulse"></div>
            Neural Vault Sync Active
          </div>
        </div>
      </div>
      </div>
    </div>
  `,
  styles: [`
    :host {
      --accent: #3b82f6;
    }

    .assistant-trigger-wrapper {
      position: fixed;
      bottom: 32px;
      left: 32px;
      z-index: 2001;
    }

    @media (max-width: 600px) {
      .assistant-trigger-wrapper {
        bottom: 112px;
        left: 20px;
      }
      .assistant-sidebar-container {
        width: 100vw !important;
      }
    }

    .inner-icon-rotator {
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.5s cubic-bezier(0.68, -0.6, 0.32, 1.6);
    }

    .inner-icon-rotator.rotated {
      transform: rotate(90deg);
    }

    .assistant-trigger {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      background: var(--glass-heavy);
      backdrop-filter: var(--blur-medium);
      -webkit-backdrop-filter: var(--blur-medium);
      border: 1px solid rgba(255, 255, 255, 0.4);
      color: var(--accent);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: grab;
      box-shadow: 0 12px 30px rgba(0,0,0,0.15);
      transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      animation: triggerPulse 3s infinite;
      user-select: none;
    }
    .assistant-trigger:active { cursor: grabbing; }

    @keyframes triggerPulse {
      0% { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.4); }
      70% { box-shadow: 0 0 0 15px rgba(59, 130, 246, 0); }
      100% { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0); }
    }

    .assistant-trigger:hover {
      transform: scale(1.1) translateY(-4px);
      box-shadow: 0 16px 40px rgba(0,0,0,0.2);
    }

    .assistant-trigger mat-icon {
      font-size: 32px;
      width: 32px;
      height: 32px;
    }

    .assistant-sidebar-container {
      position: fixed;
      top: 0;
      left: 0;
      width: 440px;
      height: 100%;
      z-index: 2200;
      pointer-events: auto;
    }

    .assistant-overlay {
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0, 0, 0, 0.4);
      backdrop-filter: var(--blur-subtle);
      -webkit-backdrop-filter: var(--blur-subtle);
      z-index: 2199;
    }

    .assistant-panel {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      position: relative;
      background: rgba(255, 255, 255, 0.4);
      backdrop-filter: var(--blur-ultra) saturate(2.5);
      -webkit-backdrop-filter: var(--blur-ultra) saturate(2.5);
      border-right: 1px solid rgba(255, 255, 255, 0.1);
      transition: background 0.3s, backdrop-filter 0.3s;
    }

    .assistant-panel.solid-bg {
      background: var(--bg-surface) !important;
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }

    body.dark .assistant-panel.solid-bg {
       background: #080f1e !important;
    }

    .assistant-bg-layer {
      position: absolute;
      top: 0; left: 0; right: 0; bottom: 0;
      background-size: cover !important;
      background-position: center !important;
      z-index: 0;
      pointer-events: none;
    }

    .panel-header {
      padding: 32px 24px 20px;
      display: flex;
      align-items: center;
      gap: 16px;
      background: transparent;
      border-bottom: none;
      z-index: 10;
      position: relative;
    }

    .assistant-pfp-mini img {
      width: 44px;
      height: 44px;
      border-radius: 14px;
      object-fit: cover;
      box-shadow: 0 4px 15px rgba(0,0,0,0.4);
    }

    .header-info { display: flex; align-items: center; gap: 12px; flex: 1; opacity: 1; }
    .title-stack { display: flex; flex-direction: column; }
    
    /* Universal Readability via Core Contrast */
    .assistant-brand { 
      font-weight: 900; font-size: 1.15rem; color: #ffffff; letter-spacing: -0.02em; 
      text-shadow: 0 2px 8px rgba(0,0,0,0.7), 0 1px 3px rgba(0,0,0,1);
    }
    .assistant-status { 
      font-size: 0.75rem; color: rgba(255,255,255,0.9); font-weight: 700; text-transform: uppercase; 
      letter-spacing: 0.1em; text-shadow: 0 2px 6px rgba(0,0,0,0.9); margin-top: 2px; 
    }

    .header-actions { display: flex; gap: 8px; }
    .icon-btn {
      width: 40px; height: 40px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1);
      background: rgba(0, 0, 0, 0.4); color: #ffffff;
      backdrop-filter: var(--blur-medium); -webkit-backdrop-filter: var(--blur-medium);
      display: flex; align-items: center; justify-content: center;
      cursor: pointer; transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
      box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    }
    .icon-btn:hover { background: rgba(0,0,0,0.7); transform: translateY(-4px); box-shadow: 0 8px 24px rgba(0,0,0,0.3); border-color: rgba(255,255,255,0.3); }
    .close-main-btn:hover { background: #fee2e2; color: #ef4444; }

    .chat-messages {
      flex: 1;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 20px;
      overflow-y: auto;
      scrollbar-width: none;
    }
    .chat-messages::-webkit-scrollbar { display: none; }

    .message-wrapper { display: flex; flex-direction: column; gap: 4px; }
    .assistant-wrapper { align-items: flex-start; }
    .user-wrapper { align-items: flex-end; }

    .message-bubble {
      max-width: 85%;
      padding: 16px 20px;
      border-radius: 24px;
      font-size: 1rem;
      position: relative;
      line-height: 1.5;
      box-shadow: 0 4px 15px rgba(0,0,0,0.03);
    }

    .message-bubble.assistant {
      background: white; color: #1a1a1a;
      border-bottom-left-radius: 4px;
    }
    .message-bubble.assistant::after {
      content: ''; position: absolute; bottom: 0; left: -8px;
      width: 20px; height: 20px; background: white;
      clip-path: polygon(100% 0, 100% 100%, 0 100%); z-index: -1;
    }

    .message-bubble.user {
      background: var(--accent); color: white;
      border-bottom-right-radius: 4px;
      box-shadow: 0 10px 25px rgba(0,0,0,0.1);
    }
    .message-bubble.user::after {
      content: ''; position: absolute; bottom: 0; right: -8px;
      width: 20px; height: 20px; background: var(--accent);
      clip-path: polygon(0 0, 0 100%, 100% 100%); z-index: -1;
    }

    .timestamp { font-size: 0.75rem; color: #888; font-weight: 500; margin: 0 12px; opacity: 0.8; }

    .action-confirmation {
      margin-top: 12px; display: flex; gap: 8px;
    }
    .confirm-btn {
      padding: 8px 16px; border-radius: 12px; color: white; font-weight: 700; font-size: 0.85rem;
    }
    .cancel-btn {
      padding: 8px 16px; border-radius: 12px; background: rgba(0,0,0,0.05); color: #666; font-size: 0.85rem; font-weight: 600;
      border: 1px solid rgba(0,0,0,0.05); cursor: pointer;
    }

    /* Plan Card */
    .plan-overview-card {
      margin-top: 16px;
      padding: 20px;
      border-radius: 20px;
      background: rgba(255, 255, 255, 0.5);
      backdrop-filter: var(--blur-medium);
      -webkit-backdrop-filter: var(--blur-medium);
      border: 1px solid rgba(59, 130, 246, 0.3);
      display: flex;
      flex-direction: column;
      gap: 12px;
      box-shadow: 0 12px 30px rgba(59, 130, 246, 0.1);
    }
    .plan-header-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      color: var(--accent);
      letter-spacing: 1px;
    }
    .plan-desc {
      font-size: 14px;
      font-weight: 700;
      margin: 0;
      color: #333;
      line-height: 1.4;
    }
    .plan-steps {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .plan-steps li {
      font-size: 12px;
      font-weight: 600;
      color: #666;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .plan-steps mat-icon { font-size: 14px; width: 14px; height: 14px; opacity: 0.6; }
    
    .plan-entities {
      display: flex;
      gap: 8px;
      margin-top: 4px;
    }
    .entity-tag {
      background: white;
      padding: 4px 10px;
      border-radius: 8px;
      font-size: 11px;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 6px;
      border: 1px solid rgba(0,0,0,0.05);
    }
    .entity-tag mat-icon { font-size: 14px; width: 14px; height: 14px; }
    .plan-actions {
      display: flex;
      gap: 10px;
      margin-top: 8px;
    }

    /* History Panel - Full Frost Overlay */
    .history-panel {
      position: absolute;
      top: 0; left: 0; right: 0; bottom: 0;
      padding: 32px 24px;
      display: flex;
      flex-direction: column;
      background: rgba(15, 23, 42, 0.85);
      backdrop-filter: var(--blur-heavy) saturate(2.5);
      -webkit-backdrop-filter: var(--blur-heavy) saturate(2.5);
      z-index: 100;
      animation: neuralFadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .history-header { display: flex; flex-direction: column; gap: 20px; margin-bottom: 32px; }
    .history-title-row { display: flex; justify-content: space-between; align-items: center; }
    .history-header h3 { 
      font-size: 1.25rem; font-weight: 900; margin: 0; 
      color: #ffffff; letter-spacing: 0.1em; 
      text-transform: uppercase;
      opacity: 0.9;
    }
    
    .new-chat-banner {
      width: 100%; padding: 18px; border-radius: 20px; border: 1px solid rgba(255,255,255,0.1);
      background: var(--accent); color: white; display: flex; align-items: center; justify-content: center;
      gap: 12px; font-weight: 800; cursor: pointer; transition: all 0.3s;
      box-shadow: 0 10px 30px rgba(0,0,0,0.3); text-transform: uppercase; letter-spacing: 0.1em;
    }
    .new-chat-banner:hover { transform: translateY(-4px); box-shadow: 0 15px 40px rgba(0,0,0,0.4); filter: brightness(1.1); }

    .sessions-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; padding-right: 8px; }
    
    .session-item {
      padding: 20px; border-radius: 22px; 
      background: rgba(255, 255, 255, 0.05);
      display: flex; align-items: center; gap: 16px; cursor: pointer; transition: all 0.3s;
      border: 1px solid rgba(255, 255, 255, 0.08);
      position: relative; overflow: hidden;
    }
    
    .session-item:hover { background: rgba(255, 255, 255, 0.12); border-color: rgba(255, 255, 255, 0.2); transform: translateX(8px); }
    .session-item.active { 
       background: rgba(255, 255, 255, 0.15); 
       border-color: var(--accent);
       box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
    }
    
    .session-info { flex: 1; display: flex; flex-direction: column; gap: 4px; }
    .session-title { font-weight: 800; color: #ffffff; font-size: 1rem; letter-spacing: -0.01em; }
    .session-date { font-size: 0.7rem; color: rgba(255, 255, 255, 0.5); font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; }
    
    .delete-session-btn {
      width: 32px; height: 32px; border-radius: 50%; border: none; background: transparent;
      color: var(--content-tertiary); cursor: pointer; display: flex; align-items: center; justify-content: center;
      transition: all 0.2s;
    }
    .delete-session-btn:hover { background: #fee2e2; color: #ef4444; }

    .panel-input-area {
      padding: 24px; z-index: 10;
    }
    .input-container {
      display: flex; align-items: center; gap: 12px; padding: 8px 12px 8px 20px;
      border-radius: 28px; background: rgba(255,255,255,0.7);
      border: 1px solid rgba(255,255,255,0.4);
      box-shadow: 0 10px 30px rgba(0,0,0,0.05);
    }
    .assistant-input-textarea {
      flex: 1; border: none; background: transparent; outline: none;
      font-size: 1rem; color: #1a1a1a; font-weight: 500;
      resize: none;
      padding: 8px 0;
      max-height: 200px;
      line-height: 1.5;
      font-family: inherit;
    }
    .send-btn {
      width: 40px; height: 40px; border-radius: 50%; border: none;
      background: var(--accent); color: white; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: transform 0.2s; box-shadow: 0 4px 10px rgba(0,0,0,0.1);
      align-self: flex-end;
      margin-bottom: 4px;
    }
    .send-btn:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 8px 15px rgba(0,0,0,0.15); }
    .send-btn:disabled { opacity: 0.4; }

    .entity-avatar-mini {
      width: 18px;
      height: 18px;
      border-radius: 6px;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 1px solid rgba(0,0,0,0.05);
    }
    .entity-avatar-mini img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .settings-overlay-panel {
      position: absolute; top: 0; left: 0; right: 0; bottom: 0;
      background: #f8fafc; /* Solid Background */
      z-index: 100; padding: 40px 32px;
      display: flex; flex-direction: column;
      border-radius: 28px;
      box-shadow: 0 20px 50px rgba(0,0,0,0.1);
      animation: neuralFadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    }
    body.dark .settings-overlay-panel {
      background: #04070f; /* Solid Dark Background */
      box-shadow: none;
    }
    
    @keyframes neuralFadeIn {
      from { opacity: 0; transform: scale(0.95); }
      to { opacity: 1; transform: scale(1); }
    }
    
    .settings-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 32px; border-bottom: 1px solid rgba(0,0,0,0.1); padding-bottom: 24px; }
    body.dark .settings-header { border-color: rgba(255,255,255,0.1); }
    .settings-header h4 { margin: 0; font-size: 1.4rem; font-weight: 900; color: var(--content-primary); letter-spacing: -0.04em; text-transform: uppercase; }
    
    .settings-content { display: flex; flex-direction: column; gap: 24px; flex: 1; overflow-y: auto; padding-right: 12px; }
    
    .modern-setting-item { 
      display: flex; flex-direction: column; gap: 12px;
      padding: 16px; background: rgba(255,255,255,0.5);
      border-radius: 20px; border: 1px solid rgba(0,0,0,0.05);
    }
    body.dark .modern-setting-item { background: rgba(0,0,0,0.2); border-color: rgba(255,255,255,0.05); }

    .item-header { display: flex; align-items: center; gap: 8px; color: var(--content-secondary); }
    .item-header mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--accent); }
    .modern-setting-item label { font-size: 0.75rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; }
    
    .premium-input {
      width: 100%; padding: 12px 16px; border-radius: 12px; border: 1px solid rgba(0,0,0,0.1);
      background: rgba(255,255,255,0.8); color: var(--content-primary); font-weight: 600; font-size: 0.9rem;
      transition: all 0.3s; outline: none;
    }
    body.dark .premium-input { background: rgba(0,0,0,0.2); border-color: rgba(255,255,255,0.1); }
    .premium-input:focus { border-color: var(--accent); box-shadow: 0 4px 15px rgba(59, 130, 246, 0.15); background: var(--bg-surface); }
    
    .media-upload-area { display: flex; gap: 16px; align-items: center; }
    .media-preview {
       width: 60px; height: 60px; border-radius: 16px; border: 2px solid var(--accent); flex-shrink: 0;
       overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.1);
    }
    .pfp-preview img { width: 100%; height: 100%; object-fit: cover; }
    .media-input-stack { display: flex; flex-direction: column; gap: 8px; flex: 1; }
    
    .compact { padding: 8px 16px; font-size: 0.8rem; border-radius: 10px; }

    .media-btn-row { display: flex; gap: 8px; }
    .remove-asset-btn {
      width: 40px; height: 36px; border-radius: 10px; border: 1px solid rgba(239, 68, 68, 0.2);
      background: rgba(239, 68, 68, 0.1); color: #ef4444; cursor: pointer; transition: 0.3s;
      display: flex; align-items: center; justify-content: center;
    }
    .remove-asset-btn:hover { background: #ef4444; color: white; border-color: transparent; }

    .slider-wrapper { display: flex; align-items: center; gap: 16px; }
    .premium-slider { flex: 1; }
    .slider-value { font-weight: 900; font-size: 0.85rem; color: var(--accent); width: 40px; text-align: right; }

    .color-presets { display: flex; gap: 12px; flex-wrap: wrap; }
    .premium-dot { 
      width: 36px; height: 36px; border-radius: 50%; cursor: pointer; transition: 0.3s;
      box-shadow: 0 4px 10px rgba(0,0,0,0.1); border: 2px solid transparent;
    }
    .premium-dot:hover { transform: scale(1.1); }
    .premium-dot.active { transform: scale(1.15); border-color: white; box-shadow: 0 0 0 3px var(--accent); }

    .purge-btn {
      padding: 16px; border-radius: 16px;
      background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.2);
      color: #ef4444; font-weight: 800; font-size: 0.85rem; letter-spacing: 0.5px;
      text-transform: uppercase; cursor: pointer; transition: all 0.3s;
      display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%;
    }
    .purge-btn:hover { background: #ef4444; color: white; border-color: transparent; transform: translateY(-2px); box-shadow: 0 8px 20px rgba(239, 68, 68, 0.3); }
    
    .toggle-wrapper {
      display: flex;
      background: rgba(0,0,0,0.05);
      padding: 4px;
      border-radius: 12px;
      gap: 4px;
    }
    body.dark .toggle-wrapper { background: rgba(255,255,255,0.05); }
    
    .toggle-btn {
      flex: 1;
      border: none;
      background: transparent;
      padding: 8px;
      border-radius: 8px;
      font-size: 0.75rem;
      font-weight: 800;
      color: var(--content-secondary);
      cursor: pointer;
      transition: all 0.3s;
    }
    .toggle-btn.active {
      background: white;
      color: var(--accent);
      box-shadow: 0 4px 12px rgba(0,0,0,0.05);
    }
    body.dark .toggle-btn.active { background: var(--bg-surface-alt); }
    
    .setting-hint { font-size: 0.7rem; color: var(--content-tertiary); margin: 4px 0 0; line-height: 1.4; font-weight: 500; }

    .synced-indicator {
      display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 0.7rem; font-weight: 800; color: #10b981;
      text-transform: uppercase; letter-spacing: 1px; opacity: 0.8; margin-top: auto; padding-top: 16px;
    }
    .sync-pulse { width: 8px; height: 8px; border-radius: 50%; background: #10b981; animation: syncPulse 2s infinite; }
    @keyframes syncPulse { 0% { transform: scale(1); opacity: 1; box-shadow: 0 0 10px #10b981; } 50% { transform: scale(1.5); opacity: 0.5; box-shadow: 0 0 20px #10b981; } 100% { transform: scale(1); opacity: 1; box-shadow: 0 0 10px #10b981; } }

    /* Neural Highlight Card */
    .neural-content-highlight {
      background: white;
      border-radius: 16px;
      margin-top: 12px;
      padding: 16px;
      border: 1px solid rgba(59, 130, 246, 0.4);
      box-shadow: 0 8px 32px rgba(59, 130, 246, 0.1);
      position: relative;
      overflow: hidden;
    }
    .highlight-label {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      color: var(--accent);
      margin-bottom: 8px;
    }
    .highlight-label mat-icon { font-size: 14px; width: 14px; height: 14px; }
    .highlight-body {
      font-size: 0.9rem;
      color: #333;
      font-weight: 500;
      line-height: 1.4;
      white-space: pre-wrap;
    }

    /* Shining Button Animation */
    .shining-btn {
      position: relative;
      overflow: hidden;
      background: var(--accent) !important;
      transition: all 0.4s ease;
    }
    .shining-btn::before {
      content: '';
      position: absolute;
      top: -50%;
      left: -50%;
      width: 200%;
      height: 200%;
      background: linear-gradient(
        45deg,
        transparent,
        rgba(255, 255, 255, 0.1),
        rgba(255, 255, 255, 0.4),
        rgba(255, 255, 255, 0.1),
        transparent
      );
      transform: rotate(45deg);
      animation: shineLoop 3s infinite;
      z-index: 1;
    }
    @keyframes shineLoop {
      0% { transform: translateX(-150%) rotate(45deg); }
      100% { transform: translateX(150%) rotate(45deg); }
    }
    .shining-btn:hover {
      filter: brightness(1.1);
      transform: scale(1.05) translateY(-2px);
      box-shadow: 0 10px 20px rgba(59, 130, 246, 0.3);
    }
  `],
  animations: [
    trigger('sidebarSlide', [
      transition(':enter', [
        style({ transform: 'translateX(-100%)', opacity: 0 }),
        animate('450ms cubic-bezier(0.16, 1, 0.3, 1)', style({ transform: 'translateX(0)', opacity: 1 }))
      ]),
      transition(':leave', [
        animate('300ms cubic-bezier(0.16, 1, 0.3, 1)', style({ transform: 'translateX(-100%)', opacity: 0 }))
      ])
    ]),
    trigger('fade', [
      transition(':enter', [
        style({ opacity: 0 }),
        animate('300ms ease', style({ opacity: 1 }))
      ]),
      transition(':leave', [
        animate('200ms ease', style({ opacity: 0 }))
      ])
    ]),
    trigger('panelSlide', [
      transition(':enter', [
        style({ transform: 'translateY(100%)' }),
        animate('300ms ease-out', style({ transform: 'translateY(0)' }))
      ]),
      transition(':leave', [
        animate('250ms ease-in', style({ transform: 'translateY(100%)' }))
      ])
    ]),
    trigger('messagePop', [
      transition(':enter', [
        style({ transform: 'scale(0.8) translateY(10px)', opacity: 0 }),
        animate('400ms cubic-bezier(0.175, 0.885, 0.32, 1.275)', style({ transform: 'scale(1) translateY(0)', opacity: 1 }))
      ])
    ])
  ]
})
export class PersonalAssistantComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('scrollContainer') private scrollContainer!: ElementRef;
  @ViewChild('assistantTextArea') private assistantTextArea!: ElementRef<HTMLTextAreaElement>;

  isOpen = false;
  isHistoryOpen = false;
  showSettings = false;
  
  nodePosition = { x: 0, y: 0 };
  
  messages: AssistantMessage[] = [];
  sessions: AssistantSession[] = [];
  currentSessionId: string | null = null;
  
  userInput = '';
  settings!: AssistantSettings;
  bgIntensity = 40;
  
  colors = ['#3b82f6', '#8b5cf6', '#ef4444', '#10b981', '#f59e0b', '#000000'];
  
  private sub = new Subscription();

  constructor(
    private assistantService: PersonalAssistantService,
    private authService: AuthService
  ) {}

  ngOnInit() {
    this.sub.add(this.assistantService.isOpen$.subscribe(open => this.isOpen = open));
    this.sub.add(this.assistantService.isHistoryOpen$.subscribe(open => this.isHistoryOpen = open));
    this.sub.add(this.assistantService.currentMessages$.subscribe(msgs => this.messages = msgs));
    this.sub.add(this.assistantService.sessions$.subscribe(sessions => {
      this.sessions = sessions;
      this.checkAndInitializeSession();
    }));
    this.sub.add(this.assistantService.currentSessionId$.subscribe(id => this.currentSessionId = id));
    this.sub.add(this.assistantService.settings$.subscribe(settings => {
      if (settings) {
        this.settings = settings;
        this.bgIntensity = Math.round((settings.bgOpacity || 0.4) * 100);
      }
    }));
    this.loadPosition();
  }

  loadPosition() {
    const saved = localStorage.getItem('kooper_node_pos');
    if (saved) {
      try {
        this.nodePosition = JSON.parse(saved);
      } catch(e) { console.error('Failed to load node position', e); }
    }
  }

  savePosition(event: CdkDragEnd) {
    this.nodePosition = { ...event.source.getFreeDragPosition() };
    localStorage.setItem('kooper_node_pos', JSON.stringify(this.nodePosition));
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
  }

  ngAfterViewChecked() {
    this.scrollToBottom();
  }

  toggleAssistant() {
    this.assistantService.toggle();
    if (this.isOpen) {
      setTimeout(() => this.scrollToBottom(), 100);
    }
  }

  toggleHistory() {
    this.assistantService.toggleHistory();
  }

  createNewSession() {
    this.assistantService.createNewSession();
  }

  private checkAndInitializeSession() {
    if (this.sessions.length === 0 && !this.authService.isLoggedIn()) {
      this.assistantService.createNewSession();
    }
  }

  switchSession(id: string) {
    this.assistantService.switchSession(id);
    setTimeout(() => this.scrollToBottom(), 100);
  }

  deleteSession(event: Event, id: string) {
    event.stopPropagation();
    this.assistantService.deleteSession(id);
  }

  sendMessage() {
    if (!this.userInput.trim()) return;
    this.assistantService.sendMessage(this.userInput);
    this.userInput = '';
    setTimeout(() => this.adjustTextAreaHeight(), 0);
  }

  onInput() {
    this.adjustTextAreaHeight();
  }

  private adjustTextAreaHeight() {
    if (this.assistantTextArea) {
      const textarea = this.assistantTextArea.nativeElement;
      textarea.style.height = 'auto';
      textarea.style.height = textarea.scrollHeight + 'px';
    }
  }

  confirmAction(action: AssistantMessage['action']) {
    this.assistantService.confirmAction(action);
  }

  confirmPlan(msg: AssistantMessage) {
    if (msg.plan) {
      this.assistantService.executePlan(msg.plan);
      msg.plan = undefined;
    }
  }

  dismissPlan(msg: AssistantMessage) {
    msg.plan = undefined;
    msg.action = undefined;
  }

  toggleSettings() {
    this.showSettings = !this.showSettings;
  }

  updateSettings(data: Partial<AssistantSettings>) {
    this.assistantService.updateSettings(data);
  }

  confirmPurge() {
    if (confirm('Are you sure you want to PURGE all neural memory? This will permanently delete your chat history from the Cloud Vault.')) {
      this.assistantService.clearMemory();
      this.showSettings = false;
    }
  }

  onFileSelected(event: any, type: 'background' | 'pfp') {
    const file = event.target.files[0];
    if (file) {
      if (file.size > 1024 * 1024) {
        alert('File is too large (Limit: 1MB)');
        return;
      }
      const reader = new FileReader();
      reader.onload = (e: any) => {
        if (type === 'pfp') {
          this.updateSettings({ pfp: e.target.result });
        } else {
          this.updateSettings({ background: `url(${e.target.result})` });
        }
      };
      reader.readAsDataURL(file);
    }
  }

  removeAsset(type: 'pfp' | 'background') {
    if (type === 'pfp') {
      this.updateSettings({ pfp: 'https://cdn-icons-png.flaticon.com/512/8649/8649595.png' });
    } else {
      this.updateSettings({ background: 'rgba(255, 255, 255, 0.4)' });
    }
  }

  private scrollToBottom(): void {
    try {
      if (this.scrollContainer && !this.isHistoryOpen && !this.showSettings) {
        this.scrollContainer.nativeElement.scrollTop = this.scrollContainer.nativeElement.scrollHeight;
      }
    } catch(err) {}
  }

  getActionIcon(type: string): string {
    switch (type) {
      case 'use_agent': return 'smart_toy';
      case 'message_friend': return 'forum';
      case 'navigate': return 'near_me';
      case 'set_theme': return 'palette';
      case 'logout': return 'logout';
      default: return 'bolt';
    }
  }

  parseContent(content: string): { type: 'text' | 'generated'; value: string }[] {
    const parts: { type: 'text' | 'generated'; value: string }[] = [];
    const openTag = '[GEN_CONTENT]';
    const closeTag = '[/GEN_CONTENT]';
    
    let lastIndex = 0;
    let index = content.indexOf(openTag);
    
    while (index !== -1) {
      if (index > lastIndex) {
        parts.push({ type: 'text', value: content.substring(lastIndex, index) });
      }
      const closeIndex = content.indexOf(closeTag, index);
      if (closeIndex !== -1) {
        parts.push({ 
          type: 'generated', 
          value: content.substring(index + openTag.length, closeIndex) 
        });
        lastIndex = closeIndex + closeTag.length;
      } else {
        break;
      }
      index = content.indexOf(openTag, lastIndex);
    }
    if (lastIndex < content.length) {
      parts.push({ type: 'text', value: content.substring(lastIndex) });
    }
    return parts;
  }
}
