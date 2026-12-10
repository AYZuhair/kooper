import { Component, OnInit, OnDestroy, ViewChild, ElementRef, ViewContainerRef, ComponentFactoryResolver, Type, Renderer2, Inject } from '@angular/core';
import { CommonModule, DOCUMENT } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../services/auth.service';
import { HistoryService, ChatSession } from '../services/history.service';
import { ApiService } from '../services/api.service';
import { WebSocketService } from '../services/websocket.service';
import { Router } from '@angular/router';
import { marked } from 'marked';

@Component({
  selector: 'app-nexus-chamber',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatSnackBarModule],
  template: `
    <div class="nexus-chamber-container">
      <!-- Telemetry Overlay (Silent Tracker info just for dev visibility) -->
      <div class="telemetry-hud">
        <div class="hud-item"><mat-icon>keyboard</mat-icon> WPM: {{ currentWpm }}</div>
        <div class="hud-item"><mat-icon>warning</mat-icon> ERRORS: {{ errorRate | number:'1.1-1' }}%</div>
        <div class="hud-item status" [class.stress]="stressState === 'FRANTIC'" [class.calm]="stressState === 'CALM'">
          STATE: {{ stressState }}
        </div>
      </div>

      <header class="chamber-header">
        <div class="back-link">
          <button class="nexus-ghost-btn" (click)="showSidebar = !showSidebar">
             <mat-icon>menu_open</mat-icon>
          </button>
          <span (click)="router.navigate(['/'])" style="cursor: pointer; display: flex; align-items: center; gap: 8px;">
             <mat-icon>arrow_back</mat-icon> EXIT
          </span>
        </div>
        <div class="chamber-title">
          <mat-icon class="title-glow">blur_on</mat-icon>
          <h2>THE NEXUS CHAMBER</h2>
        </div>
        
        <div class="header-actions">
           <button class="nexus-ghost-btn" (click)="resetSandbox()">
              <mat-icon>refresh</mat-icon> Purge Node
           </button>
           <button class="nexus-ghost-btn arch" (click)="router.navigate(['/history'])">
              <mat-icon>history</mat-icon> Neural Archives
           </button>
        </div>
      </header>

      <div class="nexus-main-layout">
         <!-- NEURAL SIDEBAR -->
         <div class="nexus-sidebar" [class.open]="showSidebar">
            <div class="sidebar-header">
               <button class="new-swarm-btn" (click)="resetSandbox()">
                  <mat-icon>add</mat-icon> <span>New Swarm Sequence</span>
               </button>
            </div>
            <div class="history-scroll-area">
               <div *ngIf="loadingChats" class="sidebar-loader">
                  <mat-icon class="spin-icon">sync</mat-icon>
               </div>
               
               <div class="history-item" *ngFor="let chat of savedChats" 
                    [class.active]="activeSessionId === chat.id" 
                    (click)="loadChatSession(chat)">
                  <mat-icon>{{ chat.isGroup ? 'hub' : 'forum' }}</mat-icon>
                  <div class="hi-info">
                     <span class="hi-title">{{ getChatTitle(chat) }}</span>
                     <span class="hi-date">{{ chat.createdAt | date:'MMM d, HH:mm' }}</span>
                  </div>
               </div>
            </div>
         </div>

         <!-- PRIMARY CHAMBER (Messages + Input) -->
         <div class="chamber-content-wrapper">
             <div class="chamber-body">
               <div class="chat-lattice" #chatLattice>
                 <div *ngIf="messages.length === 0" class="empty-state">
                    <div class="tutorial-carousel">
                       <!-- Slide 1: Welcome -->
                       <div class="tutorial-slide" *ngIf="tutorialStep === 0">
                          <mat-icon class="tutorial-icon">blur_on</mat-icon>
                          <h3>WELCOME TO THE NEXUS</h3>
                          <p>This is a Founder-Level sandboxed environment containing next-generation Neural Mechanics. The core production systems are fully isolated.</p>
                       </div>
       
                       <!-- Slide 2: Swarm -->
                       <div class="tutorial-slide" *ngIf="tutorialStep === 1">
                          <mat-icon class="tutorial-icon">hub</mat-icon>
                          <h3>THE COLLECTIVE SWARM</h3>
                          <p>Do not just talk to one AI. Type <code>&#64;</code> to summon specific Nodes (e.g. <code>&#64;Designer</code> and <code>&#64;Coder</code>). They will dynamically collaborate to solve complex multi-disciplinary problems natively.</p>
                       </div>
       
                       <!-- Slide 3: Telemetry -->
                       <div class="tutorial-slide" *ngIf="tutorialStep === 2">
                          <mat-icon class="tutorial-icon" style="color: #ff3366;">favorite_border</mat-icon>
                          <h3>EMOTIONAL TELEMETRY</h3>
                          <p>Your typing kinematics (WPM and Errors) are silently monitored in the top right HUD. High-stress typing states will physically alter the AI's heuristic output, forcing it to provide brutally direct, actionable data.</p>
                       </div>
       
                       <!-- Slide 4: Generative UI -->
                       <div class="tutorial-slide" *ngIf="tutorialStep === 3">
                          <mat-icon class="tutorial-icon" style="color: #00ffcc;">view_in_ar</mat-icon>
                          <h3>THE EXECUTION NODE</h3>
                          <p>Kooper is no longer just a talker. Ask it to "Generate a modern button" to witness the Generative Sandbox compile functioning UI directly into the chat lattice.</p>
                       </div>
       
                       <!-- Navigation Controls -->
                       <div class="tutorial-controls">
                          <button class="nav-btn" (click)="tutorialStep = Math.max(0, tutorialStep - 1)" [style.opacity]="tutorialStep === 0 ? 0 : 1">PREV</button>
                          <div style="display: flex; gap: 8px; align-items: center; margin: 0 15px;">
                             <div class="dot" [class.active]="tutorialStep === 0" (click)="tutorialStep = 0"></div>
                             <div class="dot" [class.active]="tutorialStep === 1" (click)="tutorialStep = 1"></div>
                             <div class="dot" [class.active]="tutorialStep === 2" (click)="tutorialStep = 2"></div>
                             <div class="dot" [class.active]="tutorialStep === 3" (click)="tutorialStep = 3"></div>
                          </div>
                          <button class="nav-btn" (click)="tutorialStep = Math.min(3, tutorialStep + 1)" *ngIf="tutorialStep < 3">NEXT</button>
                          <button class="nav-btn" (click)="tutorialStep = 4; promptText = '&#64;Coder &#64;Designer Design a beautiful blue login button for me.'" *ngIf="tutorialStep === 3" style="background: var(--nexus-primary);">INITIALIZE</button>
                       </div>
                    </div>
                 </div>
       
                 <div class="message-node fade-in-up" *ngFor="let msg of messages" [class.user]="msg.role === 'user'">
                   <div class="msg-avatar">
                     <!-- User Profile Picture -->
                     <ng-container *ngIf="msg.role === 'user'">
                        <img *ngIf="auth.currentUser?.profilePicUrl" [src]="auth.currentUser?.profilePicUrl" alt="User PFP" class="user-avatar-img">
                        <mat-icon *ngIf="!auth.currentUser?.profilePicUrl">person</mat-icon>
                     </ng-container>
                     <!-- Bot Avatar -->
                     <ng-container *ngIf="msg.role !== 'user'">
                        <mat-icon class="bot-icon">smart_toy</mat-icon>
                     </ng-container>
                   </div>
                   <div class="msg-content">
                     <div class="msg-header">
                       <span class="sender">{{ msg.sender || (msg.role === 'user' ? 'YOU' : 'KOOPER NODE') }}</span>
                     </div>
                     
                     <!-- Parsed Markdown or Raw Text -->
                     <div class="msg-text markdown-body" [innerHTML]="msg.html || msg.text"></div>

                      <!-- Message Actions Bar (Only for actual intelligence output) -->
                      <div class="msg-actions" *ngIf="msg.role === 'assistant' && !msg.isSystemAlert">
                         <button class="msg-action-btn" (click)="copyToClipboard(msg.text)" title="Copy Intelligence">
                            <mat-icon>content_copy</mat-icon>
                            <span>COPY</span>
                         </button>
                         <button class="msg-action-btn" (click)="postToCircle(msg)" title="Post to Circle">
                            <mat-icon>auto_awesome</mat-icon>
                            <span>POST</span>
                         </button>
                         <button class="msg-action-btn" (click)="shareMessage(msg)" title="Network Share">
                            <mat-icon>ios_share</mat-icon>
                            <span>SHARE</span>
                         </button>
                      </div>

                     
                     <!-- Generative UI Sandbox injected here -->
                     <div class="execution-sandbox" *ngIf="msg.isExecutable">
                         <ng-template #dynamicUiHost></ng-template>
                         <div class="sandbox-overlay" *ngIf="!msg.executed">
                            <button class="execute-btn" (click)="executeUI(msg)">RENDER COMPONENT</button>
                         </div>
                     </div>
       
                     <!-- System Action Node injected here -->
                     <div class="system-action-node" *ngIf="msg.isSystemAction">
                        <div class="sys-header"><mat-icon>admin_panel_settings</mat-icon> <span>ROOT ACCESS REQUESTED</span></div>
                        <div class="sys-overlay" *ngIf="!msg.systemExecuted && !msg.systemAborted && !msg.systemLoading">
                           <div class="sys-code-preview">
                              <span *ngFor="let cmd of msg.systemPayload" class="cmd-pill" [class.tgt-pill]="cmd.action === 'TEXT_FRIEND'">
                                 
                                 <ng-container *ngIf="cmd.action !== 'TEXT_FRIEND'">
                                    {{cmd.action}} <mat-icon>arrow_right</mat-icon> {{cmd.value || cmd.friendName}}
                                 </ng-container>
                                 
                                 <ng-container *ngIf="cmd.action === 'TEXT_FRIEND'">
                                    <div class="sys-resolved-target" *ngIf="cmd.resolvedTarget">
                                        <div class="tgt-header-row">
                                           <img *ngIf="cmd.resolvedTarget.profilePicUrl" [src]="cmd.resolvedTarget.profilePicUrl" class="trg-pfp"/>
                                           <mat-icon *ngIf="!cmd.resolvedTarget.profilePicUrl" class="trg-pfp-alt">account_circle</mat-icon>
                                           <div class="trg-info">
                                              <span class="trg-label">SECURE DELIVERY TARGET</span>
                                              <strong class="trg-name">{{ cmd.resolvedTarget.fullName || cmd.resolvedTarget.name || cmd.resolvedTarget.username }}</strong>
                                           </div>
                                        </div>
                                        <div class="tgt-message-draft">
                                            <div class="draft-label">MESSAGE PAYLOAD:</div>
                                            <div class="draft-content">"{{ cmd.message }}"</div>
                                        </div>
                                    </div>
                                    <div class="sys-resolving" *ngIf="!cmd.resolvedTarget">
                                       <mat-icon class="spin-icon">sync</mat-icon> <span>LOCATING TARGET: <strong>{{cmd.friendName}}</strong></span>
                                    </div>
                                 </ng-container>

                              </span>
                           </div>
                           <div class="sys-actions">
                               <button class="sys-abort-btn" (click)="abortSystemAction(msg)">ABORT</button>
                               <button class="sys-execute-btn" (click)="executeSystemAction(msg)">APPROVE</button>
                           </div>
                        </div>
                        
                        <div class="sys-executed-stamp loading" *ngIf="msg.systemLoading">
                           <div class="cyber-spinner"></div> <span class="loading-text">ESTABLISHING SECURE SOCKET...</span>
                        </div>
                        
                        <div class="sys-executed-stamp success-pulse" *ngIf="msg.systemExecuted && !msg.systemError && !msg.systemAborted">
                           <mat-icon class="pulse-check">check_circle</mat-icon> <span>{{ msg.systemSuccessMessage || 'AUTOMATION PROTOCOL EXECUTED NATIVELY' }}</span>
                        </div>
                        <div class="sys-executed-stamp aborted" *ngIf="msg.systemAborted">
                           <mat-icon style="color: #ef4444;">cancel</mat-icon> AUTOMATION ABORTED BY USER
                        </div>
                        <div class="sys-executed-stamp error" *ngIf="msg.systemError">
                           <mat-icon style="color: #f97316;">warning</mat-icon> <span class="err-text">SYS_ERR: {{ msg.systemError }}</span>
                        </div>
                     </div>
       
                   </div>
                 </div>
                 
                 <div *ngIf="isGenerating" class="message-node fade-in-up generating">
                    <div class="msg-avatar"><mat-icon class="spin-icon">api</mat-icon></div>
                    <div class="msg-content">
                       <div class="msg-header"><span class="sender pulse-text">COMPUTING SWARM RESPONSE...</span></div>
                    </div>
                 </div>
                 
               </div>
             </div>
       
             <div class="chamber-input-area">
               <div class="input-glass">
                   
                   <div class="mention-menu" *ngIf="showMentionMenu">
                      <div class="mention-item" *ngFor="let node of filteredNodes; let i = index" 
                           [class.active]="i === activeNodeIndex"
                           (click)="insertMention(node)">
                         <mat-icon>{{ node.icon }}</mat-icon>
                         <span>&#64;{{ node.id }}</span>
                      </div>
                   </div>
       
                   <mat-icon class="input-icon">api</mat-icon>
                   <textarea 
                      placeholder="Initiate Swarm Sequence... (Use &#64; to tag specific nodes)"
                      [(ngModel)]="promptText"
                      (keydown)="onKeyDown($event)"
                      (keyup)="onKeyUp($event)"
                      rows="1"
                   ></textarea>
                   <button class="send-btn" (click)="sendPrompt()" [disabled]="!promptText.trim() || isGenerating">
                      <mat-icon>send</mat-icon>
                   </button>
               </div>
             </div>
         </div>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block !important; 
      position: fixed !important; 
      inset: 0 !important; 
      width: 100vw !important; 
      height: 100vh !important; 
      z-index: 10000 !important;
      background: #04070f !important;
    }
    .nexus-chamber-container {
      width: 100%; height: 100%;
      background: #04070f;
      display: flex; flex-direction: column;
      position: relative; overflow: hidden;
      font-family: var(--font-main);
    }
    
    .nexus-chamber-container::before {
      content: ''; position: absolute; inset: 0;
      background: radial-gradient(circle at 50% 50%, rgba(59, 130, 246, 0.08) 0%, transparent 60%);
      pointer-events: none; z-index: 0;
    }

    .telemetry-hud {
      position: absolute; top: 120px; right: 40px;
      background: rgba(0,0,0,0.6); backdrop-filter: blur(15px); -webkit-backdrop-filter: blur(15px);
      border: 1px solid rgba(59, 130, 246, 0.3); border-radius: 12px;
      padding: 15px 20px; display: flex; flex-direction: column; gap: 12px;
      font-family: monospace; font-size: 0.75rem; color: var(--content-secondary);
      z-index: 100; box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    }
    .hud-item { display: flex; align-items: center; gap: 8px; font-weight: bold; }
    .hud-item mat-icon { font-size: 16px; width: 16px; height: 16px; color: var(--nexus-primary); }
    .status.stress { color: #ff3366; font-weight: 900; text-shadow: 0 0 10px #ff3366; }
    .status.calm { color: #00ffcc; text-shadow: 0 0 10px #00ffcc;}

    .chamber-header {
      height: 80px; display: flex; justify-content: space-between; align-items: center;
      padding: 0 40px; border-bottom: 1px solid rgba(59, 130, 246, 0.2);
      background: rgba(0, 0, 0, 0.2); backdrop-filter: blur(10px); z-index: 10;
    }
    .back-link {
      display: flex; align-items: center; gap: 10px; cursor: pointer; flex: 1;
      font-size: 0.75rem; font-weight: 900; letter-spacing: 0.2em; color: var(--content-secondary);
      transition: 0.3s;
    }
    .back-link:hover { color: var(--nexus-primary); transform: translateX(-5px); text-shadow: 0 0 10px rgba(59,130,246,0.5); }

    .chamber-title {
      display: flex; align-items: center; gap: 12px; justify-content: center; flex: 1;
      color: var(--nexus-primary);
    }
    .title-glow { filter: drop-shadow(0 0 15px var(--nexus-primary)); animation: pulse 3s infinite alternate; }
    .chamber-title h2 { margin: 0; font-size: 1.2rem; font-weight: 900; letter-spacing: 0.3em; text-transform: uppercase; }

    .header-actions { display: flex; gap: 12px; justify-content: flex-end; flex: 1; }
    .nexus-ghost-btn {
       background: transparent; border: 1px solid rgba(59, 130, 246, 0.3); color: var(--content-secondary);
       padding: 8px 16px; border-radius: 8px; font-size: 0.75rem; font-weight: 800; cursor: pointer;
       display: flex; align-items: center; gap: 8px; transition: 0.2s; letter-spacing: 0.05em; text-transform: uppercase;
    }
    .nexus-ghost-btn mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .nexus-ghost-btn:hover { background: rgba(59, 130, 246, 0.1); border-color: rgba(59, 130, 246, 0.6); color: white; }
    .nexus-ghost-btn.arch:hover { background: rgba(139, 92, 246, 0.15); border-color: #8b5cf6; text-shadow: 0 0 10px rgba(139, 92, 246, 0.5); }

    /* LAYOUT: SIDEBAR + MAIN CONTENT */
    .nexus-main-layout {
      flex: 1; display: flex; overflow: hidden; width: 100%; position: relative;
    }
    
    .nexus-sidebar {
      width: 0px; background: rgba(10, 15, 30, 0.6); backdrop-filter: blur(20px);
      border-right: 1px solid rgba(59, 130, 246, 0.0); flex-shrink: 0;
      transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.3s;
      display: flex; flex-direction: column; overflow: hidden; opacity: 0;
    }
    .nexus-sidebar.open { width: min(350px, 30vw); border-color: rgba(59, 130, 246, 0.2); opacity: 1; }
    
    .sidebar-header { padding: 20px; border-bottom: 1px solid rgba(59, 130, 246, 0.1); }
    .new-swarm-btn {
       width: 100%; display: flex; align-items: center; gap: 10px; justify-content: center;
       background: rgba(59, 130, 246, 0.1); border: 1px dashed rgba(59, 130, 246, 0.4);
       color: #93c5fd; padding: 12px; border-radius: 12px; font-weight: 800; cursor: pointer; transition: 0.2s;
    }
    .new-swarm-btn:hover { background: rgba(59, 130, 246, 0.2); border-style: solid; color: white; box-shadow: 0 0 15px rgba(59, 130, 246, 0.3); }
    
    .history-scroll-area { flex: 1; overflow-y: auto; padding: 15px; display: flex; flex-direction: column; gap: 8px; }
    .history-scroll-area::-webkit-scrollbar { width: 4px; }
    .history-scroll-area::-webkit-scrollbar-thumb { background: rgba(59, 130, 246, 0.2); border-radius: 10px; }
    .sidebar-loader { display: flex; justify-content: center; padding: 20px; color: var(--nexus-primary); }
    
    .history-item {
       display: flex; align-items: center; gap: 12px; padding: 12px 15px;
       border-radius: 10px; cursor: pointer; transition: 0.2s;
       border: 1px solid transparent; color: var(--content-secondary);
    }
    .history-item mat-icon { font-size: 18px; width: 18px; height: 18px; color: #64748b; transition: 0.2s; }
    .hi-info { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
    .hi-title { font-weight: 800; font-size: 0.85rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #e2e8f0; }
    .hi-date { font-size: 0.7rem; color: #64748b; font-weight: 600; margin-top: 2px; }
    
    .history-item:hover { background: rgba(255, 255, 255, 0.05); }
    .history-item.active { 
       background: rgba(59, 130, 246, 0.1); border-color: rgba(59, 130, 246, 0.3); 
       box-shadow: inset 4px 0 0 var(--nexus-primary);
    }
    .history-item.active mat-icon { color: var(--nexus-primary); filter: drop-shadow(0 0 5px rgba(59,130,246,0.5)); }
    
    .chamber-content-wrapper {
       flex: 1; display: flex; flex-direction: column; min-width: 0; position: relative; transition: 0.3s;
    }

    .chamber-body {
      flex: 1; overflow-y: auto; padding: clamp(1rem, 4vw, 4rem); scroll-behavior: smooth;
      display: flex; justify-content: center; z-index: 2;
    }
    .chamber-body::-webkit-scrollbar { width: 6px; }
    .chamber-body::-webkit-scrollbar-thumb { background: rgba(59, 130, 246, 0.3); border-radius: 10px; }
    .chat-lattice { width: 98%; max-width: 1800px; display: flex; flex-direction: column; gap: 35px; padding-bottom: 50px; }

    .empty-state {
      height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center;
      color: var(--content-tertiary); text-align: center; gap: 20px; margin-top: 5vh;
    }
    .tutorial-carousel {
      background: rgba(10, 15, 30, 0.6); backdrop-filter: blur(20px);
      border: 1px solid rgba(59, 130, 246, 0.3); border-radius: 16px;
      padding: clamp(2rem, 5vw, 4rem); max-width: 900px; width: 95%; position: relative;
      box-shadow: 0 15px 40px rgba(0,0,0,0.3), inset 0 0 20px rgba(59, 130, 246, 0.05);
      animation: popUp 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }
    .tutorial-slide { display: flex; flex-direction: column; align-items: center; gap: 15px; animation: fadeInUp 0.4s ease-out; }
    .tutorial-icon { font-size: 64px; width: 64px; height: 64px; margin-bottom: 10px; color: var(--nexus-primary); filter: drop-shadow(0 0 15px rgba(59,130,246,0.5)); }
    .tutorial-slide h3 { font-size: 1.5rem; letter-spacing: 0.1em; font-weight: 900; margin: 0; color: #fff; }
    .tutorial-slide p { font-size: 1.05rem; line-height: 1.6; color: rgba(255,255,255,0.7); margin: 0; }
    .tutorial-controls { display: flex; justify-content: center; gap: 10px; margin-top: 30px; }
    .dot { width: 10px; height: 10px; border-radius: 50%; background: rgba(255,255,255,0.2); cursor: pointer; transition: 0.3s; }
    .dot.active { background: var(--nexus-primary); box-shadow: 0 0 10px var(--nexus-primary); transform: scale(1.3); }
    .nav-btn { background: rgba(59, 130, 246, 0.2); border: 1px solid rgba(59,130,246,0.4); color: #fff; border-radius: 8px; padding: 8px 16px; cursor: pointer; font-weight: bold; transition: 0.2s; }
    .nav-btn:hover { background: var(--nexus-primary); }

    .fade-in-up {
      animation: fadeInUp 0.4s ease-out forwards; opacity: 0; transform: translateY(20px);
    }
    @keyframes fadeInUp { to { opacity: 1; transform: translateY(0); } }

    .message-node {
      display: flex; gap: 24px; position: relative;
      background: rgba(10, 15, 30, 0.6); backdrop-filter: blur(20px);
      border: 1px solid rgba(59, 130, 246, 0.15);
      padding: 30px; border-radius: 16px; box-shadow: 0 10px 30px rgba(0,0,0,0.2);
      transition: 0.3s ease;
    }
    .message-node:hover { border-color: rgba(59, 130, 246, 0.4); box-shadow: 0 12px 40px rgba(59, 130, 246, 0.1); }
    
    .message-node.user { 
      background: transparent; border-color: transparent; box-shadow: none; 
      flex-direction: row-reverse; text-align: right; margin-left: 50px;
    }
    .message-node.user:hover { box-shadow: none; border-color: transparent; }
    .message-node.user .msg-content { align-items: flex-end; }
    .message-node.user .msg-text { font-size: 1.15rem; color: #ffffff; font-weight: 500; background: rgba(59, 130, 246, 0.2); padding: 15px 25px; border-radius: 16px 16px 0 16px; display: inline-block; border: 1px solid rgba(59, 130, 246, 0.3); }
    
    .msg-avatar {
      width: 48px; height: 48px; border-radius: 12px; background: rgba(59, 130, 246, 0.1);
      display: flex; align-items: center; justify-content: center; color: var(--nexus-primary);
      border: 1px solid rgba(59, 130, 246, 0.3); box-shadow: inset 0 0 15px rgba(59, 130, 246, 0.2);
      overflow: hidden; flex-shrink: 0;
    }
    .user-avatar-img { width: 100%; height: 100%; object-fit: cover; }
    .bot-icon { filter: drop-shadow(0 0 5px var(--nexus-primary)); }
    .spin-icon { animation: rotate 2s linear infinite; }
    @keyframes rotate { 100% { transform: rotate(360deg); } }

    .msg-content { flex: 1; display: flex; flex-direction: column; gap: 12px; }
    .msg-header { display: flex; align-items: center; gap: 10px; }
    .sender { font-family: monospace; font-size: 0.75rem; font-weight: 900; letter-spacing: 0.15em; color: var(--nexus-primary); text-shadow: 0 0 10px rgba(59, 130, 246, 0.4); }
    .pulse-text { animation: pulseOpacity 1.5s infinite; }
    @keyframes pulseOpacity { 0%, 100% { opacity: 0.5; } 50% { opacity: 1; } }

    .msg-text { line-height: 1.7; color: rgba(255, 255, 255, 0.85); font-size: 1.05rem; }
    
    /* Global Markdown Body Enhancements specific to Nexus */
    ::ng-deep .markdown-body p { margin-bottom: 1em; color: rgba(255, 255, 255, 0.85); }
    ::ng-deep .markdown-body pre { background: rgba(0,0,0,0.5); padding: 15px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); overflow-x: auto; color: #e2e8f0; }
    ::ng-deep .markdown-body code { font-family: monospace; background: rgba(59, 130, 246, 0.15); padding: 3px 6px; border-radius: 4px; color: #93c5fd; }
    ::ng-deep .markdown-body pre code { background: transparent; padding: 0; color: #a5b4fc; }
    ::ng-deep .markdown-body h1, ::ng-deep .markdown-body h2, ::ng-deep .markdown-body h3 { color: #ffffff; margin-top: 1.5em; margin-bottom: 0.5em; font-weight: 800; }
    ::ng-deep .markdown-body h3 { font-size: 1.2rem; }
    ::ng-deep .markdown-body a { color: var(--nexus-primary); text-decoration: none; border-bottom: 1px solid rgba(59, 130, 246, 0.5); transition: 0.2s; }
    ::ng-deep .markdown-body a:hover { color: #93c5fd; border-bottom-color: #93c5fd; }
    ::ng-deep .markdown-body ul, ::ng-deep .markdown-body ol { margin-left: 20px; margin-bottom: 1em; color: rgba(255, 255, 255, 0.85); }
    ::ng-deep .markdown-body li { margin-bottom: 0.5em; }

    .msg-actions { 
      display: flex; gap: 8px; margin-top: 15px; 
      opacity: 0; transform: translateY(10px);
      transition: 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .message-node:hover .msg-actions { opacity: 1; transform: translateY(0); }

    .msg-action-btn {
      background: rgba(255, 255, 255, 0.03); 
      border: 1px solid rgba(59, 130, 246, 0.2); 
      backdrop-filter: blur(10px);
      color: var(--content-secondary); 
      padding: 6px 14px; border-radius: 20px; 
      font-size: 0.65rem; font-weight: 900; 
      display: flex; align-items: center; gap: 6px; 
      cursor: pointer; transition: 0.3s;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }
    .msg-action-btn mat-icon { font-size: 14px; width: 14px; height: 14px; }
    
    .msg-action-btn:hover { 
      background: rgba(59, 130, 246, 0.15); 
      border-color: var(--nexus-primary);
      color: white; 
      box-shadow: 0 0 15px rgba(59, 130, 246, 0.2);
      transform: translateY(-2px);
    }
    
    .msg-action-btn:active { transform: scale(0.95); }

    .execution-sandbox {
      margin-top: 25px; padding: 30px; border: 1px dashed rgba(59, 130, 246, 0.5); border-radius: 12px;
      background: rgba(0,0,0,0.3); position: relative; min-height: 120px;
      display: flex; align-items: center; justify-content: center; box-shadow: inset 0 0 20px rgba(0,0,0,0.5);
    }
    .sandbox-overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(10, 15, 30, 0.7); backdrop-filter: blur(4px); z-index: 10; border-radius: 12px; }
    .execute-btn { background: linear-gradient(135deg, var(--nexus-primary), #1e40af); color: white; border: 1px solid rgba(255,255,255,0.2); padding: 14px 28px; border-radius: 8px; font-weight: 900; font-size: 0.85rem; letter-spacing: 0.15em; cursor: pointer; transition: 0.3s; box-shadow: 0 5px 15px rgba(59, 130, 246, 0.4); }
    .execute-btn:hover { transform: translateY(-3px) scale(1.02); box-shadow: 0 10px 30px rgba(59, 130, 246, 0.6); border-color: rgba(255,255,255,0.5); }

    .system-action-node {
      margin-top: 25px; border: 1px solid rgba(239, 68, 68, 0.4); border-radius: 12px;
      background: linear-gradient(to right, rgba(239, 68, 68, 0.05), rgba(59, 130, 246, 0.05));
      overflow: hidden; position: relative;
    }
    .sys-header { background: rgba(239, 68, 68, 0.15); padding: 12px 20px; display: flex; align-items: center; gap: 10px; color: #fca5a5; font-size: 0.8rem; font-weight: 900; letter-spacing: 0.15em; border-bottom: 1px solid rgba(239, 68, 68, 0.2); }
    .sys-header mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .sys-overlay { display: flex; flex-direction: column; align-items: center; padding: 30px; gap: 20px; }
    .sys-code-preview { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; width: 100%; }
    .cmd-pill { background: rgba(0,0,0,0.5); border: 1px solid #334155; padding: 6px 12px; border-radius: 8px; font-family: monospace; font-size: 0.8rem; color: #94a3b8; display: flex; align-items: center; gap: 4px; box-shadow: inset 0 0 10px rgba(0,0,0,0.5); max-width: 100%; }
    .cmd-pill mat-icon { font-size: 14px; width: 14px; height: 14px; color: var(--nexus-primary); }
    
    .tgt-pill { width: 100%; max-width: 450px; padding: 0; border: none; background: transparent; box-shadow: none; font-family: inherit; }
    .sys-resolved-target { display: flex; flex-direction: column; width: 100%; background: rgba(59, 130, 246, 0.05); border: 1px solid rgba(59, 130, 246, 0.2); border-radius: 12px; overflow: hidden; }
    .tgt-header-row { display: flex; align-items: center; gap: 15px; padding: 15px; background: rgba(0,0,0,0.2); }
    .tgt-message-draft { padding: 15px; background: rgba(59, 130, 246, 0.02); display: flex; flex-direction: column; gap: 8px; border-top: 1px solid rgba(59, 130, 246, 0.1); text-align: left;}
    .draft-label { font-size: 0.65rem; color: #94a3b8; font-weight: 800; letter-spacing: 0.1em; }
    .draft-content { font-family: monospace; font-size: 0.9rem; color: #e2e8f0; font-style: italic; white-space: pre-wrap; line-height: 1.4; border-left: 3px solid var(--nexus-primary); padding-left: 10px; }
    .trg-pfp { width: 44px; height: 44px; border-radius: 50%; object-fit: cover; border: 2px solid rgba(59, 130, 246, 0.5); }
    .trg-pfp-alt { width: 44px; height: 44px; font-size: 44px; color: #64748b; }
    .trg-info { display: flex; flex-direction: column; align-items: flex-start; overflow: hidden; }
    .trg-label { font-size: 0.65rem; color: var(--nexus-primary); font-weight: 900; letter-spacing: 0.1em; margin-bottom: 4px; }
    .trg-name { font-size: 1.1rem; color: white; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
    .sys-resolving { width: 100%; padding: 20px; display: flex; align-items: center; justify-content: center; gap: 10px; color: var(--nexus-primary); font-weight: 800; background: rgba(0,0,0,0.2); border-radius: 12px; }

    .sys-actions { display: flex; gap: 15px; width: 100%; justify-content: center; }
    .sys-abort-btn { background: transparent; border: 1px solid rgba(239, 68, 68, 0.4); border-radius: 8px; padding: 12px 24px; color: #fca5a5; font-weight: 900; font-size: 0.85rem; letter-spacing: 0.1em; cursor: pointer; transition: 0.3s; }
    .sys-abort-btn:hover { background: rgba(239, 68, 68, 0.1); border-color: #ef4444; }
    .sys-execute-btn { background: linear-gradient(135deg, #ef4444, #991b1b); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; padding: 12px 24px; color: white; font-weight: 900; font-size: 0.85rem; letter-spacing: 0.1em; cursor: pointer; transition: 0.3s; box-shadow: 0 5px 15px rgba(239, 68, 68, 0.3); }
    .sys-execute-btn:hover { transform: translateY(-3px) scale(1.02); box-shadow: 0 10px 25px rgba(239, 68, 68, 0.5); }
    .sys-executed-stamp { padding: 25px; display: flex; align-items: center; justify-content: center; gap: 12px; color: #10b981; font-weight: 900; letter-spacing: 0.1em; font-size: 0.85rem; background: rgba(16, 185, 129, 0.05); border-radius: 12px; }
    .sys-executed-stamp.aborted { color: #ef4444; background: rgba(239, 68, 68, 0.05); }
    .sys-executed-stamp.error { color: #f97316; background: rgba(249, 115, 22, 0.05); text-shadow: 0 0 10px rgba(249, 115, 22, 0.3); }
    
    .sys-executed-stamp.loading { color: #60a5fa; background: rgba(59, 130, 246, 0.05); border: 1px solid rgba(59, 130, 246, 0.2); }
    .loading-text { font-family: monospace; letter-spacing: 0.15em; font-weight: 700; color: #93c5fd; }
    .cyber-spinner { width: 20px; height: 20px; border: 2px solid transparent; border-top-color: #3b82f6; border-right-color: #3b82f6; border-radius: 50%; animation: spin 0.8s linear infinite; }
    
    .sys-executed-stamp.success-pulse { color: #10b981; background: rgba(16, 185, 129, 0.05); border: 1px solid rgba(16, 185, 129, 0.2); animation: successGlow 2s infinite; }
    .pulse-check { animation: pulseIcon 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275); font-size: 20px; width: 20px; height: 20px; }
    .err-text { text-transform: uppercase; letter-spacing: 0.1em; font-family: monospace; }
    
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes successGlow { 0% { box-shadow: inset 0 0 0px rgba(16, 185, 129, 0); } 50% { box-shadow: inset 0 0 15px rgba(16, 185, 129, 0.15); border-color: rgba(16, 185, 129, 0.4); } 100% { box-shadow: inset 0 0 0px rgba(16, 185, 129, 0); } }
    @keyframes pulseIcon { 0% { transform: scale(0); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }

    .chamber-input-area {
      padding: 30px 40px 100px 40px;
      background: linear-gradient(to top, var(--bg-main) 70%, transparent);
      position: relative;
      z-index: 10;
    }
    
    .mention-menu {
      position: absolute; bottom: 100%; left: 0; margin-bottom: 20px;
      background: rgba(10, 15, 30, 0.95); backdrop-filter: blur(25px);
      border: 1px solid rgba(59, 130, 246, 0.5); border-radius: 12px;
      padding: 10px; display: flex; flex-direction: column; gap: 5px;
      box-shadow: 0 10px 40px rgba(0,0,0,0.5), 0 0 20px rgba(59, 130, 246, 0.2);
      transform-origin: bottom left; animation: popUp 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      z-index: 50; min-width: 200px;
    }
    @keyframes popUp { from { opacity: 0; transform: scale(0.9) translateY(10px); } to { opacity: 1; transform: scale(1) translateY(0); } }
    
    .mention-item {
      padding: 12px 15px; border-radius: 8px; cursor: pointer; display: flex; align-items: center; gap: 12px;
      color: var(--content-primary); font-weight: bold; font-family: monospace; transition: 0.2s;
    }
    .mention-item mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--nexus-primary); }
    .mention-item:hover, .mention-item.active { background: rgba(59, 130, 246, 0.2); color: #fff; text-shadow: 0 0 10px rgba(255,255,255,0.5); }
    
    .input-glass {
      max-width: 1800px; width: 96%; margin: 0 auto; position: relative;
      background: rgba(10, 15, 30, 0.8); backdrop-filter: blur(25px); -webkit-backdrop-filter: blur(25px);
      border: 1px solid rgba(59, 130, 246, 0.4); border-radius: 20px;
      padding: 8px 8px 8px 24px; display: flex; align-items: center; gap: 18px;
      box-shadow: 0 15px 50px rgba(0,0,0,0.4), 0 0 20px rgba(59, 130, 246, 0.1) inset;
      transition: 0.3s;
    }
    .input-glass:focus-within { border-color: rgba(59, 130, 246, 0.8); box-shadow: 0 20px 60px rgba(0,0,0,0.5), 0 0 30px rgba(59, 130, 246, 0.2) inset; }
    
    .input-icon { color: var(--nexus-primary); font-size: 28px; width: 28px; height: 28px; filter: drop-shadow(0 0 8px var(--nexus-primary)); }
    textarea {
      flex: 1; background: transparent; border: none; color: var(--content-primary);
      font-size: 1.1rem; font-family: var(--font-main); resize: none; padding: 18px 0; outline: none; line-height: 1.5;
    }
    textarea::placeholder { color: rgba(255,255,255,0.3); font-weight: 300; }
    .send-btn {
      width: 56px; height: 56px; border-radius: 16px; background: linear-gradient(135deg, var(--nexus-primary), #1e40af); color: white;
      border: 1px solid rgba(255,255,255,0.2); display: flex; align-items: center; justify-content: center; cursor: pointer; transition: 0.3s; box-shadow: 0 5px 15px rgba(59, 130, 246, 0.3); flex-shrink: 0;
    }
    .send-btn mat-icon { font-size: 24px; width: 24px; height: 24px; margin-left: 4px; }
    .send-btn:disabled { opacity: 0.4; cursor: not-allowed; background: rgba(255,255,255,0.1); border-color: transparent; box-shadow: none; transform: none; }
    .send-btn:not(:disabled):hover { transform: translateY(-3px) scale(1.05); box-shadow: 0 15px 30px rgba(59, 130, 246, 0.5); }

    /* --- PERFORMANCE MODE UI OVERRIDES --- */
    :host-context(body.mode-performance) .nexus-chamber-container::before {
      display: none;
    }
    :host-context(body.mode-performance) .telemetry-hud {
      backdrop-filter: none; background: #0f172a; box-shadow: none; border-color: #334155;
    }
    :host-context(body.mode-performance) .chamber-header {
      backdrop-filter: none; background: #0f172a; border-bottom-color: #334155;
    }
    :host-context(body.mode-performance) .message-node {
      background: #0f172a; backdrop-filter: none; box-shadow: none; border: 1px solid #334155;
    }
    :host-context(body.mode-performance) .message-node:hover {
      box-shadow: none; border-color: #3b82f6;
    }
    :host-context(body.mode-performance) .tutorial-carousel {
      background: #0f172a; backdrop-filter: none; box-shadow: none; border: 1px solid #334155; animation: none;
    }
    :host-context(body.mode-performance) .tutorial-slide {
      animation: none;
    }
    :host-context(body.mode-performance) .fade-in-up {
      animation: none; opacity: 1; transform: none;
    }
    :host-context(body.mode-performance) .input-glass {
      background: #0f172a; backdrop-filter: none; box-shadow: none; border: 1px solid #334155;
    }
    :host-context(body.mode-performance) .input-glass:focus-within {
      box-shadow: none; border-color: #3b82f6;
    }
    :host-context(body.mode-performance) .mention-menu {
      background: #0f172a; backdrop-filter: none; box-shadow: 0 10px 25px rgba(0,0,0,0.8); border: 1px solid #334155; animation: none;
    }
    :host-context(body.mode-performance) .title-glow,
    :host-context(body.mode-performance) .pulse-text,
    :host-context(body.mode-performance) .spin-icon,
    :host-context(body.mode-performance) .tutorial-icon {
      animation: none !important; filter: none !important; text-shadow: none !important;
    }

    ::ng-deep .nexus-success-toast {
      background: rgba(10, 20, 40, 0.9) !important;
      backdrop-filter: blur(20px) !important;
      border: 1px solid var(--nexus-primary) !important;
      color: #93c5fd !important;
      font-weight: 800 !important;
      letter-spacing: 0.1em !important;
      border-radius: 12px !important;
      box-shadow: 0 10px 40px rgba(0,0,0,0.5), 0 0 20px rgba(59, 130, 246, 0.2) !important;
    }
  `]
})
export class NexusChamberComponent implements OnInit, OnDestroy {
  promptText = '';
  messages: any[] = [];
  isGenerating = false;
  
  tutorialStep = 0;
  Math = Math;
  
  // History Sidebar Variables
  savedChats: ChatSession[] = [];
  activeSessionId: string | null = null;
  showSidebar = false;
  loadingChats = true;

  // Swarm Mention Variables
  showMentionMenu = false;
  availableNodes = [
    { id: 'Designer', icon: 'palette' },
    { id: 'Coder', icon: 'code' },
    { id: 'Architect', icon: 'architecture' },
    { id: 'Security', icon: 'security' },
    { id: 'SEO_Agent', icon: 'search' }
  ];
  filteredNodes: any[] = [];
  activeNodeIndex = 0;
  
  // Telemetry Variables
  currentWpm = 0;
  errorRate = 0;
  stressState: 'CALM' | 'FOCUSED' | 'FRANTIC' = 'CALM';
  
  private keyStrokes = 0;
  private backspaces = 0;
  private startTime = 0;

  @ViewChild('dynamicUiHost', { read: ViewContainerRef }) dynamicUiHost!: ViewContainerRef;
  @ViewChild('chatLattice') chatLattice!: ElementRef;

  constructor(
     public auth: AuthService, 
     public router: Router, 
     private historyService: HistoryService,
     private api: ApiService,
     private ws: WebSocketService,
     private snackBar: MatSnackBar,
     private renderer: Renderer2,
     @Inject(DOCUMENT) private document: Document
  ) {
     this.ws.connect();
  }

  ngOnInit() {
    // Universal Breakout: Force global layout neutralization
    this.renderer.addClass(this.document.body, 'nexus-immersion-mode');
    
    this.startTime = Date.now();
    this.historyService.getChats().subscribe(chats => {
       this.savedChats = chats;
       this.loadingChats = false;
    });
  }

  ngOnDestroy() {
    this.renderer.removeClass(this.document.body, 'nexus-immersion-mode');
  }

  // --- Sidebar & Header Operations ---
  resetSandbox() {
     this.messages = [];
     this.promptText = '';
     this.tutorialStep = 0;
     this.keyStrokes = 0;
     this.backspaces = 0;
     this.startTime = Date.now();
     this.activeSessionId = null;
     this.updateTelemetry();
     if (window.innerWidth <= 768) this.showSidebar = false; // Auto close on mobile
  }
  
  getChatTitle(chat: ChatSession): string {
     return chat.groupName || (chat.agentNames ? chat.agentNames.join(', ') : 'Direct Query');
  }

  loadChatSession(chat: ChatSession) {
     this.activeSessionId = chat.id;
     this.messages = chat.messages || [];
     this.tutorialStep = 4; // Clear splash screen
     this.isGenerating = false; // Reset lock
     
     if (window.innerWidth <= 768) this.showSidebar = false;
     
     // Force scroll to latest intelligence
     setTimeout(() => this.scrollToBottom(), 50);
  }

  private scrollToBottom() {
     try {
        this.chatLattice.nativeElement.scrollTop = this.chatLattice.nativeElement.scrollHeight;
     } catch(err) {}
  }

  // --- 4. Emotional Telemetry & Swarm AutoComplete Engine ---
  onKeyDown(event: KeyboardEvent) {
    if (this.showMentionMenu) {
       if (event.key === 'ArrowDown') {
         event.preventDefault();
         this.activeNodeIndex = (this.activeNodeIndex + 1) % this.filteredNodes.length;
         return;
       } else if (event.key === 'ArrowUp') {
         event.preventDefault();
         this.activeNodeIndex = (this.activeNodeIndex - 1 + this.filteredNodes.length) % this.filteredNodes.length;
         return;
       } else if (event.key === 'Enter' || event.key === 'Tab') {
         event.preventDefault();
         this.insertMention(this.filteredNodes[this.activeNodeIndex]);
         return;
       } else if (event.key === 'Escape') {
         this.showMentionMenu = false;
         return;
       }
    }

    if (event.key === 'Backspace') {
      this.backspaces++;
    } else if (event.key.length === 1) {
      this.keyStrokes++;
    }
    this.updateTelemetry();
    
    if (event.key === 'Enter' && !event.shiftKey && !this.showMentionMenu) {
      event.preventDefault();
      this.sendPrompt();
    }
  }

  onKeyUp(event: KeyboardEvent) {
    this.updateTelemetry();
    this.checkMentionTrigger();
  }

  private checkMentionTrigger() {
     const text = this.promptText;
     const match = text.match(/@(\w*)$/);
     if (match) {
        const query = match[1].toLowerCase();
        this.filteredNodes = this.availableNodes.filter(n => n.id.toLowerCase().includes(query));
        if (this.filteredNodes.length > 0) {
           this.showMentionMenu = true;
           this.activeNodeIndex = 0;
        } else {
           this.showMentionMenu = false;
        }
     } else {
        this.showMentionMenu = false;
     }
  }

  insertMention(node: any) {
    if (!node) return;
    this.promptText = this.promptText.replace(/@\w*$/, `@${node.id} `);
    this.showMentionMenu = false;
  }

  private updateTelemetry() {
    const elapsedMinutes = (Date.now() - this.startTime) / 60000;
    if (elapsedMinutes > 0) {
       this.currentWpm = Math.floor((this.keyStrokes / 5) / elapsedMinutes);
       this.errorRate = this.keyStrokes > 0 ? (this.backspaces / this.keyStrokes) * 100 : 0;
    }

    if (this.currentWpm > 80 || this.errorRate > 15) {
      this.stressState = 'FRANTIC';
    } else if (this.currentWpm > 40) {
      this.stressState = 'FOCUSED';
    } else {
      this.stressState = 'CALM';
    }
  }

  private scrubMetaText(text: string): string {
      let result = text;

      // 1. Intelligence Extraction: If the AI wrapped its draft in a JSON structure, extract it
      const jsonRegex = /\[\s*\{[\s\S]*?\}\s*\]/g;
      const matches = text.match(jsonRegex);
      if (matches) {
          for (const match of matches) {
              try {
                  const cleanedMatch = match.trim();
                  const parsed = JSON.parse(cleanedMatch);
                  if (Array.isArray(parsed) && parsed.length > 0) {
                      const first = parsed[0];
                      // Extract the high-value content field if it looks like a draft
                      const content = first.content || first.text || first.draft || first.post;
                      if (content && typeof content === 'string') {
                          // Replace the whole JSON block with just its content
                          result = result.replace(match, content);
                      }
                  }
              } catch (e) { /* Not valid JSON, ignore */ }
          }
      }

      // 2. Metadata Erasure: Strip action commands and system instructions
      result = result
         .replace(/\[\s*\{\s*\"action\"[\s\S]*?\}\s*\]/g, '') 
         .replace(/\[ROOT SYSTEM[\s\S]*?\]/g, '')          
         .replace(/\[SYSTEM AUTOMATION[\s\S]*?\]/g, '')    
         .replace(/\`\`\`system_execution[\s\S]*?\`\`\`/g, '')
         .replace(/CHANGE_THEME:?\s*\w+/gi, ''); // Strip leaked plain-text commands

      // 3. Surgical Lead-in Removal: Only at the very start, limited to first 120 chars
      const roboticLeadin = /^(As requested|I've (drafted|created)|Here is the|Sure, I can help)[\s\S]{0,120}?\./i;
      result = result.replace(roboticLeadin, '');

      // 4. Intelligence Guard: If we accidentally scrubbed everything, return the original minus raw JSON
      if (!result.trim() && text.trim().length > 30) {
         return text.replace(jsonRegex, '').trim() || text.trim();
      }

      return result.replace(/\n{3,}/g, '\n\n').trim();
   }

  // --- Main Dispatch & Swarm Engine ---
  async sendPrompt() {
    if (!this.promptText.trim() || this.isGenerating) return;
    
    const text = this.promptText;
    this.promptText = '';
    
    this.messages.push({ role: 'user', text, html: marked.parse(text) });

    // 1. Swarm Simulation Logic & True Generation
    const isSwarm = text.includes('@');
    
    if (isSwarm) {
       this.messages.push({ 
         role: 'assistant', sender: 'SWARM_SYSTEM', 
         text: `Analyzing multi-node request... Executing Swarm sequence.`,
         isSystemAlert: true
       });
    }

    this.isGenerating = true;

    try {
      const serverIp = process.env['NG_APP_SERVER_IP'] || 'localhost';
      const isProd = serverIp.includes('onrender.com') || serverIp.includes('netlify.app') || (typeof window !== 'undefined' && window.location.hostname.includes('netlify.app'));
      const baseUrl = isProd ? `https://${serverIp.replace('https://', '').replace(/:[0-9]+$/, '')}` : `http://${serverIp}:3000`;
      
      let systemOverride = `[STRESS STATE: ${this.stressState}] You are Kooper AI. The user is requesting: ${text}.`;
      
      if (isSwarm) {
         const agents = text.match(/@(\w+)/g)?.join(' and ') || 'specialized agents';
         systemOverride += `\n[SWARM SEQUENCE]: You MUST simultaneously adopt the personas of ${agents}. Structure your response as a direct collaboration resolving the issue.`;
      }
      if (text.toLowerCase().includes('button') || text.toLowerCase().includes('generate') || text.toLowerCase().includes('component')) {
         systemOverride += `\n[EXECUTION NODE]: You MUST output ONLY raw, functional HTML code inside a single \`\`\`html block representing this UI element. Use deeply modern glassmorphism inline CSS. Do not explain the code.`;
      }

      systemOverride += `\n[FOUNDER-LEVEL PERSONA]: You are a multi-node collective intelligence. 
      - SILENT EXECUTION: NEVER talk about "Root Access" or system commands.
      - CONTENT FIRST: If a user asks to write content (job app, LinkedIn, etc.), focus 100% on the text output.
      - NO THEME CHANGES: Do NOT change the theme unless the user specifically uses the word 'theme'.
      - ULTRA-CONCISE: No robotic apologies. No "As an AI...". Provide ONLY the requested intelligence.`;

      systemOverride += `\n[SYSTEM AUTOMATION ENGINE]: Output EXACTLY one JSON block inside \`\`\`system_execution tags ONLY if a system change is explicitly required. 
      Valid Actions: 'CHANGE_THEME' (only if asked), 'NAVIGATE', 'CLEAR_HISTORY', 'TEXT_FRIEND'. 
      DO NOT describe these actions in your text output.`;

      systemOverride += `\n[MEMORY LATTICE]: Zero boilerplate. Zero robotic intro/outro.`;

      const response = await fetch(`${baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.auth.getToken()}`
        },
        body: JSON.stringify({ prompt: systemOverride })
      });
      const data = await response.json();
      
      let aiText = data.content || data.message || "Nexus Node synchronized.";
      let isExecutable = false;
      let componentCode = '';
      
      let isSystemAction = false;
      let systemPayload: any[] = [];

      // Generative UI extraction
      if (aiText.includes('```html') || text.toLowerCase().includes('button') || (text.toLowerCase().includes('generate') && !aiText.includes('system_execution'))) {
         isExecutable = true;
         const codeMatch = aiText.match(/\`\`\`html([\s\S]*?)\`\`\`/);
         componentCode = codeMatch ? codeMatch[1] : '<button style="padding: 15px 30px; background: #3b82f6; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; display: block; width: 100%;">DYNAMIC INJECTED UI</button>';
         aiText = aiText.replace(/\`\`\`html[\s\S]*?\`\`\`/, ''); // Silent removal
      }

      // System Operations extraction
      const sysMatch = aiText.match(/\`\`\`system_execution([\s\S]*?)\`\`\`/);
      if (sysMatch) {
         isSystemAction = true;
         try {
            systemPayload = JSON.parse(sysMatch[1].trim());
            
            // Asynchronous Deep Target Pre-Resolution
            const textCmd = systemPayload.find((cmd: any) => cmd.action === 'TEXT_FRIEND');
            if (textCmd) {
               this.api.getFriends().subscribe({
                  next: (friends: any[]) => {
                     const parts = textCmd.friendName.toLowerCase().split(/[\s\_]+/);
                     let closest = friends.find((f: any) => {
                         const uName = (f.username || '').toLowerCase();
                         const fName = (f.fullName || f.name || '').toLowerCase();
                         // Fuzzy matrix: true if any strict word >= 3 chars matches part of the real name
                         return parts.some((p: string) => p.length >= 3 && (uName.includes(p) || fName.includes(p)));
                     });
                     
                     if (closest) {
                         textCmd.resolvedTarget = closest;
                     } else {
                         // Fallback global matrix check using the primary anchor name
                         this.api.searchUsers(textCmd.friendName).subscribe(users => {
                             if (users && users.length) textCmd.resolvedTarget = users[0];
                         });
                     }
                  }
               });
            }
         } catch(e) { console.warn('JSON override error inside node logic.'); }
         aiText = aiText.replace(/\`\`\`system_execution[\s\S]*?\`\`\`/, ''); 
      }

      // Final Neuro-Scrub for all JSON leaks and Meta-Tags
      const scrubbedText = this.scrubMetaText(aiText);

      this.messages.push({
         role: 'assistant', sender: isSwarm ? 'COLLECTIVE_SWARM' : 'KOOPER_NODE',
         text: scrubbedText,
         html: marked.parse(scrubbedText),
         isExecutable, executed: false, componentCode,
         isSystemAction, systemExecuted: false, systemAborted: false, systemPayload
      });
    } catch (error) {
       this.messages.push({ 
         role: 'assistant', 
         text: `Neural connection interrupted. Running in localized fallback mode. [Stress: ${this.stressState}]`,
         html: marked.parse(`**Neural connection interrupted.**\n\nFallback mode initiated due to connection timeout.`),
         isSystemAlert: true
       });
    } finally {
      this.isGenerating = false;
      this.syncChatToHistory();
      setTimeout(() => {
         if (this.chatLattice?.nativeElement) {
            this.chatLattice.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'end' });
         }
      }, 100);
    }
  }

  // --- 3. Execution Nodes ---
  executeUI(msg: any) {
    msg.executed = true;
    msg.html += `<div style="margin-top: 25px; padding: 30px; background: rgba(59, 130, 246, 0.05); border: 1px solid var(--nexus-primary); border-radius: 12px; box-shadow: 0 0 30px rgba(59, 130, 246, 0.15);">${msg.componentCode}</div>`;
  }
  
  abortSystemAction(msg: any) {
     msg.systemAborted = true;
  }
  
  executeSystemAction(msg: any) {
     msg.systemExecuted = true;
     if (!msg.systemPayload || !Array.isArray(msg.systemPayload)) return;
     
     msg.systemPayload.forEach((cmd: any) => {
        if (cmd.action === 'CHANGE_THEME') {
            const root = document.body;
            root.classList.remove('light', 'dark', 'midnight', 'cream', 'terminal', 'synthwave');
            root.classList.add(cmd.value);
            // Non-blocking passive state save
            this.auth.updateProfile({ theme: cmd.value }).subscribe();
        } 
        else if (cmd.action === 'NAVIGATE') {
            this.router.navigate([cmd.value]);
        }
        else if (cmd.action === 'CLEAR_HISTORY') {
            this.historyService.clearAllChats().subscribe();
            this.historyService.clearAllHistory().subscribe();
        }
        else if (cmd.action === 'TEXT_FRIEND') {
           const targetUser = cmd.resolvedTarget;
           
           if (!targetUser) {
               msg.systemError = `Automation Error: User "${cmd.friendName}" could not be resolved on the network.`;
               msg.systemExecuted = false;
               return;
           }
           
           msg.systemLoading = true;
           
           const establishComms = () => {
               this.api.getChatSessions().subscribe({
                  next: (chats: any[]) => {
                     const activeChat = chats.find((c:any) => !c.isGroup && c.participantIds && c.participantIds.includes(targetUser.id));
                     
                     const firePacket = (chatId: string) => {
                        this.ws.sendMessage(chatId, { text: cmd.message } as any);
                        
                        setTimeout(() => {
                           msg.systemLoading = false;
                           msg.systemExecuted = true;
                           msg.systemSuccessMessage = `PACKET DELIVERED TO ${targetUser.username.toUpperCase()}`;
                        }, 1500); // Artificial visual polishing delay
                     };

                     if (activeChat) firePacket(activeChat.id);
                     else {
                        this.api.createDirectChat(targetUser.id).subscribe({
                           next: (newChat: any) => firePacket(newChat.id),
                           error: () => { 
                               msg.systemLoading = false; 
                               msg.systemError = `Socket creation failed for ${targetUser.username}.`; 
                           }
                        });
                     }
                  },
                  error: () => { 
                      msg.systemLoading = false; 
                      msg.systemError = 'Core Node offline: Cannot verify chat architecture.'; 
                  }
               });
           };

           establishComms();
           
           // Defer execution stamp until async finishes
           msg.systemExecuted = false; 
        }
     });
     
     if (!msg.systemPayload.some((cmd: any) => cmd.action === 'TEXT_FRIEND')) {
         msg.systemExecuted = true;
     }
     this.syncChatToHistory();
  }

  // --- 4. Message Actions & Persistence ---
  async syncChatToHistory() {
     if (this.messages.length === 0) return;
     
     const sessionData: any = {
        messages: this.messages,
        agentIds: ['nexus'],
        agentNames: ['Nexus Node'],
        isGroup: true,
        groupName: this.messages[0].text.substring(0, 30) + (this.messages[0].text.length > 30 ? '...' : '')
     };

     if (this.activeSessionId) {
        this.historyService.updateChat(this.activeSessionId, sessionData).subscribe();
     } else {
        this.historyService.createChat(sessionData).subscribe(session => {
           this.activeSessionId = session.id;
           this.historyService.getChats().subscribe(chats => this.savedChats = chats);
        });
     }
  }

  copyToClipboard(text: string) {
     navigator.clipboard.writeText(text).then(() => {
        this.snackBar.open('Intelligence copied to clipboard.', 'SECURE', { duration: 2000, panelClass: 'nexus-success-toast' });
     });
  }

  postToCircle(msg: any) {
     // Save as a featured record in Agent History
     this.historyService.createHistory({
        agentId: 'nexus-post',
        agentName: 'Nexus Social Node',
        agentCategory: 'social',
        output: msg.text,
        input: { context: 'User requested a social post' }
     }).subscribe(() => {
        this.snackBar.open('Intelligence published to your Neural Archives.', 'SHARED', { duration: 3000, panelClass: 'nexus-success-toast' });
     });
  }

  shareMessage(msg: any) {
     if (navigator.share) {
        navigator.share({
           title: 'Kooper AI Nexus Intelligence',
           text: msg.text,
           url: window.location.href
        }).catch(() => {});
     } else {
        this.copyToClipboard(msg.text);
        this.snackBar.open('Web Share API not detected. Intelligence copied instead.', 'BACKUP', { duration: 3000 });
     }
  }
}
