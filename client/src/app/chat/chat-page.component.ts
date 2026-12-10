import {
  Component,
  OnInit,
  ViewChild,
  ElementRef,
  AfterViewInit,
  OnDestroy,
  HostListener
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Agent } from 'shared-interfaces';
import { ApiService } from '../services/api.service';
import { AuthService, UserProfile } from '../services/auth.service';
import { HistoryService } from '../services/history.service';
import { WebSocketService, ChatMessage as WSChatMessage } from '../services/websocket.service';
import { NotificationService } from '../services/notification.service';
import { ActivatedRoute, Router } from '@angular/router';
import {
  trigger,
  transition,
  style,
  animate,
  query,
  stagger,
} from '@angular/animations';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { I18nService } from '../services/i18n.service';
import { debounceTime, distinctUntilChanged, switchMap, Subject, of, interval, Subscription, Observable, take, takeUntil } from 'rxjs';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MemoizePipe } from '../shared/memoize.pipe';

interface ChatMessage {
  id: string;
  agentId?: string;
  agentName?: string;
  sender: string;
  senderName?: string;
  senderAvatar?: string;
  text: string;
  createdAt: string;
  mediaUrl?: string;
  replyToMessageId?: string;
  mentions?: string[];
  reactions?: { [emoji: string]: string[] };
  readBy?: string[];
  isPinned?: boolean;
  isEdited?: boolean;
  editHistory?: { content: string; editedAt: Date }[];
  isDeleted?: boolean;
  deletedAt?: Date;
  systemEvent?: { type: string; data: any };
  metadata?: { [key: string]: any };
  status?: 'pending' | 'sent' | 'read';
}

interface Participant {
  id: string;
  username: string;
  name: string;
  profilePicUrl?: string;
  isAdmin?: boolean;
  online?: boolean;
  lastSeen?: string;
}

interface ChatSession {
  id: string;
  agentIds: string[];
  agentNames: string[];
  messages: ChatMessage[];
  participants: Participant[];
  isGroup: boolean;
  groupName?: string;
  groupAvatar?: string;
  createdAt: string;
  updatedAt: string;
  groupInviteLink?: string;
  groupDescription?: string;
  isPinned?: boolean;
  isMuted?: boolean;
  isArchived?: boolean;
  notificationPref?: 'all' | 'mentions' | 'none';
}

@Component({
  selector: 'app-chat-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatProgressSpinnerModule,
    ReactiveFormsModule,
    MatSnackBarModule,
    MemoizePipe
  ],
  animations: [
    trigger('fadeSlide', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(12px) scale(0.98)' }),
        animate('280ms cubic-bezier(.4,0,.2,1)', style({ opacity: 1, transform: 'none' }))
      ]),
      transition(':leave', [
        animate('180ms cubic-bezier(.4,0,.2,1)', style({ opacity: 0, transform: 'translateY(8px) scale(0.98)' }))
      ])
    ]),
    trigger('bubblePop', [
      transition(':enter', [
        style({ scale: 0.85, opacity: 0, transform: 'translateY(12px)' }),
        animate('400ms cubic-bezier(.17, .67, .83, .67)', style({ scale: 1, opacity: 1, transform: 'none' }))
      ])
    ]),
    trigger('staggerList', [
      transition('* => *', [
        query(':enter', [
          style({ opacity: 0, transform: 'translateY(16px)' }),
          stagger('30ms', [
            animate('350ms cubic-bezier(.4, 0, .2, 1)', style({ opacity: 1, transform: 'none' }))
          ])
        ], { optional: true })
      ])
    ])
  ],
  template: `
    <div class="neural-chat-root" 
         [class.wallpaper-neural]="activeWallpaper === 'neural'" 
         [class.wallpaper-core]="activeWallpaper === 'core'"
         [class.wallpaper-midnight]="activeWallpaper === 'midnight'"
         [class.wallpaper-cyber]="activeWallpaper === 'cyber'"
         [class.wallpaper-emerald]="activeWallpaper === 'emerald'">
      <div class="neural-layout liquid-glass-heavy" [class.active-mobile-session]="activeChatId && isMobile">
        <!-- Neural Sidebar -->
        <aside class="neural-sidebar">
          <header class="neural-sidebar-header">
            <div class="neural-brand" (click)="activeChatId = null;">
              <div class="neural-logo-orb">
                <img src="/images/transparent-logo.png" alt="Kooper Logo" />
              </div>
              <div class="neural-brand-text">Neural Hub</div>
            </div>
            <div class="neural-action-pill-container">
              <button class="neural-action-pill" (click)="$event.stopPropagation(); openGroupModal()">
                <mat-icon>add</mat-icon>
                <span>New Session</span>
              </button>

              <!-- New Session Popover -->
              <div class="neural-new-session-popover liquid-glass-heavy" 
                   *ngIf="showNewSessionMenu" 
                   (click)="$event.stopPropagation()"
                   [@fadeSlide]>
                <div class="popover-header">
                  <h3>Resonance Cluster</h3>
                  <p>Initialize a new multi-node connection</p>
                </div>

                <div class="neural-input-group secondary">
                  <mat-icon>label</mat-icon>
                  <input [(ngModel)]="groupName" placeholder="Cluster Designation" />
                </div>

                <div class="popover-label">Nodes to Sync</div>
                <div class="neural-participant-selector custom-scrollbar">
                  <div *ngFor="let f of friends" class="neural-participant-pill" 
                       [class.selected]="selectedFriendIds.includes(f.id)"
                       (click)="toggleFriendSelection(f.id)">
                    <div class="pill-info">
                      <span class="pill-name">{{ f.name }}</span>
                      <span class="pill-status">{{ f.online ? 'Active' : 'Dormant' }}</span>
                    </div>
                    <mat-icon>{{ selectedFriendIds.includes(f.id) ? 'check_circle' : 'add_circle_outline' }}</mat-icon>
                  </div>
                </div>

                <div class="neural-modal-actions">
                  <button class="neural-btn secondary" (click)="closeGroupModal()">Abort</button>
                  <button class="neural-btn primary" 
                          [disabled]="!groupName.trim() || selectedFriendIds.length === 0"
                          (click)="createGroupChat()">
                    Initialize
                  </button>
                </div>
              </div>
            </div>
          </header>
          
          <div class="neural-search-bar">
            <mat-icon>search</mat-icon>
            <input type="text" placeholder="Scan resonances..." [(ngModel)]="searchQuery" />
          </div>

          <div class="neural-session-list custom-scrollbar" *ngIf="loadingSessions">
            <div *ngFor="let i of [1,2,3,4,5,6]" class="sk-list-item" style="border: none; background: transparent; padding: 12px 16px; display: flex; align-items: center; gap: 12px;">
              <div class="sk-avatar" style="width: 48px; height: 48px; flex-shrink: 0;"></div>
              <div style="flex: 1; display: flex; flex-direction: column; gap: 6px;">
                 <div class="sk-line med"></div>
                 <div class="sk-line short"></div>
              </div>
            </div>
          </div>

          <div class="neural-session-list custom-scrollbar" *ngIf="!loadingSessions" [@staggerList]>
            <div *ngFor="let chat of filteredChatSessions(); trackBy: trackByChatId"
                 class="neural-session-item"
                 [class.active]="chat.id === activeChatId"
                 (click)="selectChat(chat.id)">
              <div class="neural-avatar-wrapper">
                <img *ngIf="getParticipantPicFromChat(chat)" [src]="getParticipantPicFromChat(chat)" class="neural-avatar" alt="" />
                <div *ngIf="!getParticipantPicFromChat(chat)" class="neural-avatar-initials" [style.background]="getSenderColor(chat.id)">
                  {{ getChatInitials(chat) }}
                </div>
                <div class="neural-online-dot" *ngIf="isUserOnline(chat)"></div>
              </div>
              <div class="neural-session-meta">
                <div class="neural-session-name">{{ chat.isGroup ? chat.groupName : getParticipantNameFromChat(chat) }}</div>
                <div class="neural-session-preview">{{ summarizeChat(chat) }}</div>
              </div>
              <div class="neural-session-details">
                <span class="neural-time">{{ getChatTime(chat) }}</span>
                <span *ngIf="unreadCounts[chat.id]" class="neural-unread-badge">{{ unreadCounts[chat.id] }}</span>
              </div>
            </div>
          </div>
        </aside>

        <!-- Main Neural Terminal -->
        <main class="neural-terminal" 
              *ngIf="activeChat" 
              [@fadeSlide]
              [class.theme-glass]="chatPreferences.terminalTheme === 'glass'"
              [class.theme-void]="chatPreferences.terminalTheme === 'void'"
              [class.theme-emerald]="chatPreferences.terminalTheme === 'emerald'"
              [class.theme-neon]="chatPreferences.terminalTheme === 'neon'">
          <header class="neural-terminal-header">
            <div class="neural-terminal-info">
              <button class="neural-icon-btn mobile-only" (click)="backToChatList()" style="margin-right: 12px;">
                <mat-icon>arrow_back</mat-icon>
              </button>
              <div class="neural-avatar-wrapper small">
                <img *ngIf="getParticipantPicFromChat(activeChat)" [src]="getParticipantPicFromChat(activeChat)" class="neural-avatar" alt="" />
                <div *ngIf="!getParticipantPicFromChat(activeChat)" class="neural-avatar-initials" [style.background]="getSenderColor(activeChat.id)">
                  {{ getChatInitials(activeChat) }}
                </div>
              </div>
              <div class="neural-header-text">
                <h3>{{ activeChat.isGroup ? activeChat.groupName : getParticipantNameFromChat(activeChat) }}</h3>
                <p>
                  <span *ngIf="activeChat.isGroup">{{ activeChat.participants.length }} connected nodes</span>
                  <span *ngIf="!activeChat.isGroup" [class.online]="isUserOnline(activeChat)">
                    {{ isUserOnline(activeChat) ? 'Active Resonance' : 'Dormant' }}
                  </span>
                </p>
              </div>
            </div>
            <div class="neural-header-actions">
              <div class="neural-link-status" [class.connected]="isSocketConnected">
                <mat-icon>{{ isSocketConnected ? 'hub' : 'cloud_off' }}</mat-icon>
                <span>{{ isSocketConnected ? 'Live' : 'Offline' }}</span>
              </div>
                <div class="neural-action-cluster">
                  
                  <button class="neural-icon-btn danger" (click)="deleteActiveChat()" matTooltip="Purge Dialogue">
                    <mat-icon>delete_sweep</mat-icon>
                  </button>
                  
                  <div class="neural-settings-trigger">
                  <button #settingsTrigger 
                          class="neural-icon-btn" 
                          [class.active]="showSettingsModal" 
                          (click)="toggleSettingsPane($event)">
                    <mat-icon>more_horiz</mat-icon>
                  </button>
                  
                  <!-- Floating Neural Calibration Pane -->
                   <div #settingsPane
                        class="neural-settings-pane liquid-glass-heavy custom-scrollbar" 
                        *ngIf="showSettingsModal" 
                        [@bubblePop]>
                     <div class="pane-header">
                       <h3>Neural Calibration</h3>
                       <button (click)="closeSettingsModal()"><mat-icon>close</mat-icon></button>
                     </div>

                     <div class="settings-content">
                        <div class="settings-section">
                          <label>Terminal Theme</label>
                          <div class="atmosphere-grid">
                            <div class="wallpaper-option" [class.active]="chatPreferences.terminalTheme === 'glass'" (click)="updateChatPreference('terminalTheme', 'glass')">
                              <div class="wp-preview core"></div>
                              <span>Glass</span>
                            </div>
                            <div class="wallpaper-option" [class.active]="chatPreferences.terminalTheme === 'void'" (click)="updateChatPreference('terminalTheme', 'void')">
                              <div class="wp-preview midnight"></div>
                              <span>Void</span>
                            </div>
                            <div class="wallpaper-option" [class.active]="chatPreferences.terminalTheme === 'emerald'" (click)="updateChatPreference('terminalTheme', 'emerald')">
                              <div class="wp-preview emerald"></div>
                              <span>Emerald</span>
                            </div>
                            <div class="wallpaper-option" [class.active]="chatPreferences.terminalTheme === 'neon'" (click)="updateChatPreference('terminalTheme', 'neon')">
                              <div class="wp-preview neural"></div>
                              <span>Neon</span>
                            </div>
                          </div>
                        </div>

                        <div class="settings-section">
                          <label>Atmosphere Resonance</label>
                         <div class="atmosphere-grid">
                           <div class="wallpaper-option" [class.active]="activeWallpaper === 'neural'" (click)="setWallpaper('neural')">
                             <div class="wp-preview neural"></div>
                             <span>Neural</span>
                           </div>
                           <div class="wallpaper-option" [class.active]="activeWallpaper === 'core'" (click)="setWallpaper('core')">
                             <div class="wp-preview core"></div>
                             <span>Core</span>
                           </div>
                           <div class="wallpaper-option" [class.active]="activeWallpaper === 'midnight'" (click)="setWallpaper('midnight')">
                             <div class="wp-preview midnight"></div>
                             <span>Midnight</span>
                           </div>
                           <div class="wallpaper-option" [class.active]="activeWallpaper === 'cyber'" (click)="setWallpaper('cyber')">
                             <div class="wp-preview cyber"></div>
                             <span>Cyber</span>
                           </div>
                           <div class="wallpaper-option" [class.active]="activeWallpaper === 'emerald'" (click)="setWallpaper('emerald')">
                             <div class="wp-preview emerald"></div>
                             <span>Emerald</span>
                           </div>
                         </div>
                       </div>

                       <div class="settings-row side-by-side">
                         <div class="settings-section half">
                           <label>User Motif</label>
                           <div class="mini-style-bar">
                             <button (click)="updateChatPreference('bubbleStyle', 'solid')" [class.active]="chatPreferences.bubbleStyle === 'solid'"><mat-icon>rectangle</mat-icon></button>
                             <button (click)="updateChatPreference('bubbleStyle', 'gradient')" [class.active]="chatPreferences.bubbleStyle === 'gradient'"><mat-icon>gradient</mat-icon></button>
                             <button (click)="updateChatPreference('bubbleStyle', 'clear')" [class.active]="chatPreferences.bubbleStyle === 'clear'"><mat-icon>blur_on</mat-icon></button>
                           </div>
                         </div>
                         <div class="settings-section half">
                           <label>Friend Motif</label>
                           <div class="mini-style-bar">
                             <button (click)="updateChatPreference('friendBubbleStyle', 'solid')" [class.active]="chatPreferences.friendBubbleStyle === 'solid'"><mat-icon>rectangle</mat-icon></button>
                             <button (click)="updateChatPreference('friendBubbleStyle', 'gradient')" [class.active]="chatPreferences.friendBubbleStyle === 'gradient'"><mat-icon>gradient</mat-icon></button>
                             <button (click)="updateChatPreference('friendBubbleStyle', 'clear')" [class.active]="chatPreferences.friendBubbleStyle === 'clear'"><mat-icon>blur_on</mat-icon></button>
                           </div>
                         </div>
                       </div>

                       <div class="settings-row side-by-side">
                         <div class="settings-section half">
                           <label>User Color</label>
                           <div class="mini-color-grid">
                             <div class="mini-swatch blue" [class.active]="chatPreferences.bubbleColor === '#3b82f6'" (click)="updateChatPreference('bubbleColor', '#3b82f6')"></div>
                             <div class="mini-swatch emerald" [class.active]="chatPreferences.bubbleColor === '#10b981'" (click)="updateChatPreference('bubbleColor', '#10b981')"></div>
                             <div class="mini-swatch rose" [class.active]="chatPreferences.bubbleColor === '#f43f5e'" (click)="updateChatPreference('bubbleColor', '#f43f5e')"></div>
                             <div class="mini-swatch amber" [class.active]="chatPreferences.bubbleColor === '#f59e0b'" (click)="updateChatPreference('bubbleColor', '#f59e0b')"></div>
                             <div class="mini-swatch indigo" [class.active]="chatPreferences.bubbleColor === '#6366f1'" (click)="updateChatPreference('bubbleColor', '#6366f1')"></div>
                             <div class="mini-swatch teal" [class.active]="chatPreferences.bubbleColor === '#14b8a6'" (click)="updateChatPreference('bubbleColor', '#14b8a6')"></div>
                             <div class="mini-swatch sky" [class.active]="chatPreferences.bubbleColor === '#0ea5e9'" (click)="updateChatPreference('bubbleColor', '#0ea5e9')"></div>
                             <div class="mini-swatch violet" [class.active]="chatPreferences.bubbleColor === '#8b5cf6'" (click)="updateChatPreference('bubbleColor', '#8b5cf6')"></div>
                           </div>
                         </div>
                         <div class="settings-section half">
                           <label>Friend Color</label>
                           <div class="mini-color-grid">
                             <div class="mini-swatch blue" [class.active]="chatPreferences.friendBubbleColor === '#3b82f6'" (click)="updateChatPreference('friendBubbleColor', '#3b82f6')"></div>
                             <div class="mini-swatch emerald" [class.active]="chatPreferences.friendBubbleColor === '#10b981'" (click)="updateChatPreference('friendBubbleColor', '#10b981')"></div>
                             <div class="mini-swatch rose" [class.active]="chatPreferences.friendBubbleColor === '#f43f5e'" (click)="updateChatPreference('friendBubbleColor', '#f43f5e')"></div>
                             <div class="mini-swatch amber" [class.active]="chatPreferences.friendBubbleColor === '#f59e0b'" (click)="updateChatPreference('friendBubbleColor', '#f59e0b')"></div>
                             <div class="mini-swatch gray-sh" [class.active]="chatPreferences.friendBubbleColor === '#e2e8f0'" (click)="updateChatPreference('friendBubbleColor', '#e2e8f0')"></div>
                             <div class="mini-swatch orange" [class.active]="chatPreferences.friendBubbleColor === '#fb923c'" (click)="updateChatPreference('friendBubbleColor', '#fb923c')"></div>
                             <div class="mini-swatch fuchsia" [class.active]="chatPreferences.friendBubbleColor === '#d946ef'" (click)="updateChatPreference('friendBubbleColor', '#d946ef')"></div>
                             <div class="mini-swatch slate" [class.active]="chatPreferences.friendBubbleColor === '#64748b'" (click)="updateChatPreference('friendBubbleColor', '#64748b')"></div>
                           </div>
                         </div>
                       </div>

                       <div class="settings-row side-by-side">
                        <div class="settings-section half">
                          <label>Text Flux (User)</label>
                          <div class="mini-color-grid binary">
                            <div class="mini-swatch white" [class.active]="chatPreferences.bubbleTextColor === '#ffffff'" (click)="updateChatPreference('bubbleTextColor', '#ffffff')"></div>
                            <div class="mini-swatch dark" [class.active]="chatPreferences.bubbleTextColor === '#1a1a1a'" (click)="updateChatPreference('bubbleTextColor', '#1a1a1a')"></div>
                          </div>
                        </div>
                        <div class="settings-section half">
                           <label>Text Flux (Friend)</label>
                           <div class="mini-color-grid binary friend-text" style="grid-template-columns: repeat(5, 1fr);">
                             <div class="mini-swatch gray" [class.active]="chatPreferences.friendTextColor === '#888888'" (click)="updateChatPreference('friendTextColor', '#888888')"></div>
                             <div class="mini-swatch blue-tint" [class.active]="chatPreferences.friendTextColor === '#3b82f6'" (click)="updateChatPreference('friendTextColor', '#3b82f6')"></div>
                             <div class="mini-swatch emerald-tint" [class.active]="chatPreferences.friendTextColor === '#10b981'" (click)="updateChatPreference('friendTextColor', '#10b981')"></div>
                             <div class="mini-swatch rose-tint" [class.active]="chatPreferences.friendTextColor === '#f43f5e'" (click)="updateChatPreference('friendTextColor', '#f43f5e')"></div>
                             <div class="mini-swatch amber-tint" [class.active]="chatPreferences.friendTextColor === '#f59e0b'" (click)="updateChatPreference('friendTextColor', '#f59e0b')"></div>
                             <div class="mini-swatch indigo-tint" [class.active]="chatPreferences.friendTextColor === '#6366f1'" (click)="updateChatPreference('friendTextColor', '#6366f1')"></div>
                             <div class="mini-swatch sky-tint" [class.active]="chatPreferences.friendTextColor === '#0ea5e9'" (click)="updateChatPreference('friendTextColor', '#0ea5e9')"></div>
                             <div class="mini-swatch violet-tint" [class.active]="chatPreferences.friendTextColor === '#8b5cf6'" (click)="updateChatPreference('friendTextColor', '#8b5cf6')"></div>
                             <div class="mini-swatch white" [class.active]="chatPreferences.friendTextColor === '#ffffff'" (click)="updateChatPreference('friendTextColor', '#ffffff')"></div>
                             <div class="mini-swatch dark" [class.active]="chatPreferences.friendTextColor === '#1a1a1a'" (click)="updateChatPreference('friendTextColor', '#1a1a1a')"></div>
                           </div>
                         </div>
                       </div>

                       <div class="settings-section">
                         <label>Universal Typography</label>
                         <div class="typo-master-block">
                           <div class="font-selector-row">
                             <button [class.active]="chatPreferences.fontFamily === 'Outfit'" (click)="updateChatPreference('fontFamily', 'Outfit')">Outfit</button>
                             <button [class.active]="chatPreferences.fontFamily === 'Inter'" (click)="updateChatPreference('fontFamily', 'Inter')">Inter</button>
                             <button [class.active]="chatPreferences.fontFamily === 'Comfortaa'" (click)="updateChatPreference('fontFamily', 'Comfortaa')">Comfortaa</button>
                             <button [class.active]="chatPreferences.fontFamily === 'Quicksand'" (click)="updateChatPreference('fontFamily', 'Quicksand')">Quicksand</button>
                           </div>
                           <div class="scale-selector-row">
                             <button [class.active]="chatPreferences.fontSize === 'sm'" (click)="updateChatPreference('fontSize', 'sm')">SM</button>
                             <button [class.active]="chatPreferences.fontSize === 'md'" (click)="updateChatPreference('fontSize', 'md')">MD</button>
                             <button [class.active]="chatPreferences.fontSize === 'lg'" (click)="updateChatPreference('fontSize', 'lg')">LG</button>
                           </div>
                         </div>
                       </div>

                       <div class="settings-section">
                         <label>Glass Refraction Index ({{chatPreferences.glassOpacity}})</label>
                         <input type="range" min="0.1" max="1.0" step="0.05" [value]="chatPreferences.glassOpacity" (input)="updateChatPreference('glassOpacity', $any($event.target).value, false)" (change)="updateChatPreference('glassOpacity', $any($event.target).value)" class="neural-slider" />
                       </div>
                     </div>
                   </div>
                </div>
              </div>
            </div>
          </header>

          <section class="neural-messages custom-scrollbar" #messagesContainer (scroll)="onScroll($event)">
            <div *ngIf="loadingMessages" style="padding: 24px; display: flex; flex-direction: column; gap: 24px;">
               <div style="display: flex; gap: 12px; align-items: flex-end;">
                  <div class="sk-avatar" style="width: 32px; height: 32px; border-radius: 50%;"></div>
                  <div class="sk-list-item" style="width: 240px; height: 60px; border-radius: 12px 12px 12px 4px; border: 1px solid var(--border-glass);"></div>
               </div>
               <div style="display: flex; gap: 12px; align-items: flex-end; justify-content: flex-end;">
                  <div class="sk-list-item" style="width: 180px; height: 44px; border-radius: 12px 12px 4px 12px; background: var(--primary-blue); opacity: 0.15; border: 1px solid var(--primary-blue);"></div>
               </div>
               <div style="display: flex; gap: 12px; align-items: flex-end;">
                  <div class="sk-avatar" style="width: 32px; height: 32px; border-radius: 50%;"></div>
                  <div class="sk-list-item" style="width: 300px; height: 90px; border-radius: 12px 12px 12px 4px; border: 1px solid var(--border-glass);"></div>
               </div>
            </div>

            <div class="neural-message-scroll-viewport" *ngIf="!loadingMessages && activeChat" [@staggerList]>
              <!-- Load More Neural Sync -->
              <div class="neural-load-more-container" *ngIf="hasMore">
                <button *ngIf="!isLoadingMore" class="neural-load-more-btn liquid-glass-heavy" (click)="loadMoreMessages()">
                  <mat-icon>history</mat-icon>
                  <span>Load Previous Resonance</span>
                </button>
                <div *ngIf="isLoadingMore" class="neural-chunk-loader">
                  <div class="sk-list-item skeleton-shimmer"></div>
                  <p>Syncing older nodes...</p>
                </div>
              </div>

              <div *ngFor="let msg of activeChat.messages; trackBy: trackByMsgId" 
                   class="neural-msg-row" 
                   [class.own]="msg.sender === currentUserId"
                   [class.style-solid]="msg.sender === currentUserId && chatPreferences.bubbleStyle === 'solid'"
                   [class.style-gradient]="msg.sender === currentUserId && chatPreferences.bubbleStyle === 'gradient'"
                   [class.style-clear]="msg.sender === currentUserId && chatPreferences.bubbleStyle === 'clear'"
                   [class.friend-style-solid]="msg.sender !== currentUserId && chatPreferences.friendBubbleStyle === 'solid'"
                   [class.friend-style-gradient]="msg.sender !== currentUserId && chatPreferences.friendBubbleStyle === 'gradient'"
                   [class.friend-style-clear]="msg.sender !== currentUserId && chatPreferences.friendBubbleStyle === 'clear'"
                   [@bubblePop]>
                
                <div class="neural-msg-bubble-container">
                  <div class="neural-msg-header" *ngIf="msg.sender !== currentUserId">
                    <img *ngIf="msg.senderAvatar" [src]="msg.senderAvatar" class="neural-msg-avatar" />
                    <span class="neural-msg-sender" [style.color]="getSenderColor(msg.sender)">
                      {{ getSenderName(msg) }}
                    </span>
                  </div>
                  
                  <div class="neural-msg-bubble" 
                       [class.agent-draft]="isAgentDraft(msg)"
                       (contextmenu)="onMessageContextMenu($event, msg)">
                    <!-- Reply Indicator -->
                    <div *ngIf="msg.replyToMessageId" class="neural-reply-indicator" (click)="scrollToMessage(msg.replyToMessageId)">
                      {{ msg.replyToMessageId | memoize: getReplyPreview }}
                    </div>

                    <div class="neural-msg-content" [class.deleted]="msg.isDeleted">
                      <ng-container *ngIf="msg.isDeleted; else normalContent">
                        <mat-icon>block</mat-icon> Connection Terminated
                      </ng-container>
                      <ng-template #normalContent>
                        <!-- PDF Attachment Card -->
                        <div *ngIf="msg.mediaUrl | memoize: isPdf" class="neural-pdf-card" (click)="openPdf(msg.mediaUrl!)">
                          <div class="pdf-icon-orb"><mat-icon>picture_as_pdf</mat-icon></div>
                          <div class="pdf-info">
                            <div class="pdf-name">{{ msg.mediaUrl | memoize: getFileName }}</div>
                            <div class="pdf-meta">Neural Document • PDF</div>
                          </div>
                          <button class="pdf-action-btn"><mat-icon>file_download</mat-icon></button>
                        </div>

                        <!-- Media Display (Image/Video) -->
                        <div *ngIf="msg.mediaUrl && !(msg.mediaUrl | memoize: isPdf)" class="neural-msg-media" (click)="openLightbox(msg.mediaUrl)">
                          <img *ngIf="msg.mediaUrl | memoize: isImage" [src]="msg.mediaUrl | memoize: getSanitizedUrl" class="previewable" />
                          <video *ngIf="msg.mediaUrl | memoize: isVideo" [src]="msg.mediaUrl | memoize: getSanitizedUrl" controls></video>
                        </div>
                        <span class="neural-text" [innerHTML]="msg.text | memoize: formatMessageText"></span>
                      </ng-template>
                    </div>

                    <div class="neural-msg-footer">
                      <span class="neural-msg-time">{{ msg.createdAt | date:'HH:mm' }}</span>
                      <span *ngIf="msg.sender === currentUserId" class="neural-read-status" 
                            [class.seen]="isReadByOthers(msg)"
                            [class.pending]="msg.status === 'pending'">
                        <mat-icon class="neural-status-icon">
                          {{ msg.status === 'pending' ? 'schedule' : (isReadByOthers(msg) ? 'done_all' : 'done') }}
                        </mat-icon>
                        <span class="read-label">
                          {{ msg.status === 'pending' ? 'Pending' : (isReadByOthers(msg) ? 'Seen' : 'Sent') }}
                        </span>
                      </span>
                    </div>

                    <!-- Reactions -->
                    <div class="neural-reactions" *ngIf="getReactionsKeys(msg).length > 0">
                      <button *ngFor="let key of getReactionsKeys(msg)" 
                              class="neural-reaction-pill"
                              [class.user-reacted]="hasUserReacted(msg, key)"
                              (click)="toggleReaction(msg, key)">
                        {{ key }} <span>{{ msg.reactions![key].length }}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Typing Wave -->
              <div *ngIf="typingUsers.size > 0" class="neural-typing-wave" [@fadeSlide]>
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
                <span>Nodes are communicating...</span>
              </div>
            </div>

            <!-- Jump to Bottom Portal -->
            <button class="neural-bottom-portal" *ngIf="showScrollBottom" (click)="scrollToBottom()" [@bubblePop]>
              <mat-icon>keyboard_double_arrow_down</mat-icon>
            </button>
          </section>

          <!-- Neural Input Command Center -->
          <footer class="neural-input-area">
            <div class="neural-input-wrapper liquid-glass-heavy">
              <div *ngIf="replyToMessage" class="neural-input-reply-bar">
                <mat-icon>reply</mat-icon>
                <span>Replying to {{ getSenderName(replyToMessage) }}</span>
                <button (click)="cancelReply()"><mat-icon>close</mat-icon></button>
              </div>
              
              <div class="neural-input-controls">
                <button class="neural-input-btn" (click)="triggerFileInput()">
                  <mat-icon>attach_file</mat-icon>
                </button>
                <input type="file" #fileInput style="display:none" (change)="onFileSelected($event)" />
                
                <textarea #chatInput
                          [(ngModel)]="inputText" 
                          (input)="onInputChange()"
                          (keydown.enter)="$event.preventDefault(); sendMessage()"
                          placeholder="Execute Neural Command..."></textarea>
                
                <div class="neural-emoji-container">
                  <button class="neural-input-btn" (click)="$event.stopPropagation(); toggleEmojiPicker()">
                    <mat-icon>sentiment_satisfied</mat-icon>
                  </button>
                  <div class="neural-emoji-picker liquid-glass-heavy" *ngIf="showEmojiPicker" [@bubblePop]>
                    <div class="emoji-grid custom-scrollbar">
                      <span *ngFor="let emoji of emojiList" (click)="addEmoji(emoji)">{{ emoji }}</span>
                    </div>
                  </div>
                </div>
                <button class="neural-send-btn" [class.ready]="inputText.trim() || pendingMediaUrl" (click)="sendMessage()">
                  <mat-icon>send</mat-icon>
                </button>
              </div>

              <div *ngIf="pendingMediaUrl" class="neural-media-preview">
                <img [src]="getSanitizedUrl(pendingMediaUrl)" alt="" />
                <button (click)="pendingMediaUrl = null"><mat-icon>close</mat-icon></button>
              </div>
            </div>
          </footer>
        </main>

        <!-- Empty Neural Void -->
        <main class="neural-terminal empty" *ngIf="!activeChat" [@fadeSlide]>
          <div class="neural-void-content">
            <div class="neural-void-orb"></div>
            <h1>Neural Core 4.0</h1>
            <p>Awaiting resonance connection...</p>
            <button class="neural-action-pill large" (click)="openDirectChatModal()">Initialize Link</button>
          </div>
        </main>
      </div>

      <!-- Context Menu -->
      <div *ngIf="showContextMenu" class="neural-ctx-menu liquid-glass-heavy" 
           [style.top.px]="contextMenuPos.y" [style.left.px]="contextMenuPos.x" 
           [@fadeSlide]>
        <button (click)="replyTo(selectedMessage!); showContextMenu = false;"><mat-icon>reply</mat-icon> Reply</button>
        <button (click)="copyMessage(selectedMessage!); showContextMenu = false;"><mat-icon>content_copy</mat-icon> Copy</button>
        <button *ngIf="selectedMessage?.sender === currentUserId" (click)="editMessage(selectedMessage!); showContextMenu = false;"><mat-icon>edit</mat-icon> Edit</button>
        <button *ngIf="selectedMessage?.sender === currentUserId" class="danger" (click)="deleteMessage(selectedMessage!.id); showContextMenu = false;"><mat-icon>delete</mat-icon> Terminate</button>
      </div>

      <!-- Node Link Sync Modal -->
      <div class="neural-modal-overlay" *ngIf="showDirectChatModal" (click)="closeDirectChatModal()" [@fadeSlide]>
        <div class="neural-modal liquid-glass-heavy" (click)="$event.stopPropagation()" [@bubblePop]>
          <div class="popover-header">
            <h3>Node Link Sync</h3>
            <p>Establish a specialized neural bridge</p>
          </div>

          <div class="neural-input-group secondary">
            <mat-icon>search</mat-icon>
            <input [(ngModel)]="directChatSearch" (input)="onFriendSearch(directChatSearch)" placeholder="Search Neural ID..." />
          </div>

          <div class="popover-label">Available Nodes</div>
          <div class="neural-participant-selector custom-scrollbar">
            <div *ngFor="let f of (directChatSearch ? filteredFriends : friends)" class="neural-participant-pill" 
                 [class.selected]="selectedDirectChatUser?.id === f.id"
                 (click)="selectDirectChatUser(f)">
              <div class="pill-info">
                <span class="pill-name">{{ f.name }}</span>
                <span class="pill-status">{{ f.online ? 'Active' : 'Dormant' }}</span>
              </div>
              <mat-icon>{{ selectedDirectChatUser?.id === f.id ? 'check_circle' : 'add_circle_outline' }}</mat-icon>
            </div>
          </div>

          <div class="neural-modal-actions">
            <button class="neural-btn secondary" (click)="closeDirectChatModal()">Abort</button>
            <button class="neural-btn primary" 
                    [disabled]="!selectedDirectChatUser"
                    (click)="createDirectChat()">
              Sync Link
            </button>
          </div>
        </div>
      </div>

      <!-- Neural Lightbox Cinema -->
      <div class="neural-lightbox" *ngIf="showLightbox" (click)="closeLightbox()" [@fadeSlide]>
        <button class="lightbox-close" (click)="closeLightbox()"><mat-icon>close</mat-icon></button>
        <div class="lightbox-content" (click)="$event.stopPropagation()">
          <img [src]="getSanitizedUrl(lightboxImage)" class="lightbox-hero" />
          <div class="lightbox-actions">
            <button class="neural-btn primary" (click)="openPdf(lightboxImage!)">
              <mat-icon>download</mat-icon> Neural Download
            </button>
          </div>
        </div>
      </div>
  `,
  styles: [`
    :host { 
       display: block; 
       height: 100vh; 
       background: var(--bg-main); 
       overflow: hidden; 
       --primary-blue: var(--primary-blue); 
       --primary-purple: var(--primary-purple); 
       --glass-heavy: var(--nexus-surface); 
       --nexus-blur: var(--nexus-blur);
       font-family: var(--neural-font-family, 'Outfit'), sans-serif;
       color: var(--content-primary);
     }
     body.dark :host { background: var(--bg-main); }

    .neural-chat-root { width: 100vw; height: 100vh; display: flex; align-items: center; justify-content: center; padding: 40px; box-sizing: border-box; transition: background 0.8s ease; }
    .neural-chat-root.wallpaper-neural { background: #6366f1 url('https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?ixlib=rb-4.0.3&auto=format&fit=crop&w=2564&q=80') center/cover no-repeat; }
    .neural-chat-root.wallpaper-core { background: #f8fafc; }
    .neural-chat-root.wallpaper-midnight { background: #1e1b4b url('https://images.unsplash.com/photo-1464802686167-b939a67a06d1?auto=format&fit=crop&w=2560&q=80') center/cover no-repeat; }
    .neural-chat-root.wallpaper-cyber { background: #0f172a url('https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=2560&q=80') center/cover no-repeat; }
    .neural-chat-root.wallpaper-emerald { background: #064e3b url('https://images.unsplash.com/photo-1557682250-33bd709cbe85?auto=format&fit=crop&w=2560&q=80') center/cover no-repeat; }
    
    body.dark .neural-chat-root.wallpaper-core { background: #0f172a; }
    
    .neural-layout { width: 100%; height: 100%; max-width: 1600px; display: flex; border-radius: 40px; overflow: hidden; box-shadow: 0 50px 100px rgba(0,0,0,0.3); border: 1px solid var(--border-adaptive); position: relative; font-family: inherit; }

    /* Sidebar */
    .neural-sidebar { 
      width: 380px; 
      display: flex; 
      flex-direction: column; 
      background: var(--bg-surface-alt); 
      border-right: 1px solid var(--border-adaptive); 
      backdrop-filter: var(--nexus-blur); 
      z-index: 100; 
    }
    .neural-sidebar-header { padding: 40px 32px 24px; display: flex; justify-content: space-between; align-items: center; }
    .neural-brand { display: flex; align-items: center; gap: 14px; cursor: pointer; }
    .neural-logo-orb { width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    .neural-logo-orb img { width: 100%; height: 100%; object-fit: contain; }
    .neural-brand-text { font-size: 24px; font-weight: 900; color: var(--content-primary); letter-spacing: -1px; font-family: 'Outfit', sans-serif; }

    .neural-action-pill { 
      background: var(--bg-hover); 
      border: 1px solid var(--border-adaptive); 
      display: inline-flex; 
      align-items: center; 
      justify-content: center;
      gap: 10px; 
      cursor: pointer; 
      transition: all 0.3s; 
      font-weight: 600; 
      font-size: 13px;
      padding: 8px 24px; 
      border-radius: 20px;
      color: var(--content-primary);
    }
    .neural-action-pill.large {
      padding: 16px 32px;
      font-size: 16px;
      border-radius: 30px;
      margin-top: 20px;
    }
    .neural-action-pill:hover { background: var(--content-primary); color: var(--bg-surface); transform: translateY(-2px); }

    .neural-search-bar { margin: 0 24px 20px; position: relative; display: flex; align-items: center; background: var(--bg-hover); border-radius: 18px; padding: 0 16px; height: 50px; border: 1px solid var(--border-adaptive); transition: border-color 0.3s; }
    .neural-search-bar:focus-within { border-color: var(--primary-blue); box-shadow: 0 0 0 3px var(--border-glass); }
    .neural-search-bar mat-icon { color: var(--content-tertiary); font-size: 20px; margin-right: 10px; }
    .neural-search-bar input { background: none; border: none; flex: 1; outline: none; font-size: 15px; font-weight: 500; color: var(--content-primary); }

    /* Calibration Suite Integration */
    .neural-msg-bubble { 
      padding: 14px 20px; 
      border-radius: 20px; 
      position: relative; 
      backdrop-filter: var(--blur-subtle); 
      -webkit-backdrop-filter: var(--blur-subtle); 
      transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275); 
      box-shadow: 0 4px 15px rgba(0,0,0,0.05);
      background-blend-mode: overlay;
    }
    
    .neural-msg-row.own .neural-msg-bubble { 
      color: var(--neural-bubble-text-color, #fff); 
      border-top-right-radius: 4px; 
      box-shadow: 0 10px 25px rgba(59, 130, 246, 0.25); 
      border: 1px solid rgba(255,255,255,0.1);
      background: var(--neural-bubble-bg, linear-gradient(135deg, #3b82f6, #8b5cf6));
    }
    
    /* Bubble Style Resonators */
    .neural-msg-row.own.style-solid .neural-msg-bubble { background: var(--neural-bubble-bg); }
    .neural-msg-row.own.style-gradient .neural-msg-bubble { 
      background: linear-gradient(135deg, var(--neural-bubble-bg), var(--primary-purple)); 
    }
    .neural-msg-row.own.style-clear .neural-msg-bubble { 
      background: color-mix(in srgb, var(--neural-bubble-bg), transparent 90%); 
      backdrop-filter: var(--blur-medium); 
      -webkit-backdrop-filter: var(--blur-medium); 
      border: 1px solid color-mix(in srgb, var(--neural-bubble-bg), transparent 75%);
      box-shadow: 0 20px 40px rgba(0,0,0,0.1);
    }
    
    /* Friend Bubble Style Resonators */
    .neural-msg-row:not(.own).friend-style-solid .neural-msg-bubble { background: var(--neural-friend-bubble-bg); }
    .neural-msg-row:not(.own).friend-style-gradient .neural-msg-bubble { 
      background: linear-gradient(135deg, var(--neural-friend-bubble-bg), rgba(100, 116, 139, 0.5)); 
    }
    .neural-msg-row:not(.own).friend-style-clear .neural-msg-bubble { 
      background: color-mix(in srgb, var(--neural-friend-bubble-bg), transparent 85%); 
      backdrop-filter: var(--blur-subtle); 
      -webkit-backdrop-filter: var(--blur-subtle); 
      border: 1px solid color-mix(in srgb, var(--neural-friend-bubble-bg), transparent 70%);
    }
    .neural-msg-row.own.style-clear .neural-msg-bubble { 
      background: rgba(255,255,255,0.1); 
      backdrop-filter: var(--blur-medium); 
      -webkit-backdrop-filter: var(--blur-medium); 
      border: 1px solid rgba(255,255,255,0.3);
      box-shadow: 0 20px 40px rgba(0,0,0,0.1);
    }
    body.dark .neural-msg-row:not(.own) .neural-msg-bubble { color: var(--neural-friend-text-color, white); background: var(--neural-friend-bubble-bg, rgba(255,255,255,0.08)); }

    .neural-emoji-container { position: relative; display: flex; align-items: center; }
    .neural-emoji-picker { 
      position: absolute; bottom: 100%; right: 0; width: 320px; 
      margin-bottom: 20px; padding: 18px; border-radius: 28px; 
      box-shadow: 0 40px 100px rgba(0,0,0,0.5); z-index: 1000;
      border: 1px solid rgba(255,255,255,0.15);
      backdrop-filter: var(--blur-heavy) saturate(180%);
      -webkit-backdrop-filter: var(--blur-heavy) saturate(180%);
    }
    .emoji-grid { 
      display: grid; grid-template-columns: repeat(8, 1fr); gap: 6px; 
      max-height: 280px; overflow-y: auto; padding-right: 6px; 
    }
    .emoji-grid span { 
      font-size: 24px; padding: 10px; border-radius: 14px; cursor: pointer; 
      transition: all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275); 
      display: flex; align-items: center; justify-content: center; 
    }
    .emoji-grid span:hover { background: rgba(255,255,255,0.1); transform: scale(1.25); }
    body.dark .emoji-grid span:hover { background: rgba(0, 122, 255, 0.15); }

    .neural-text { 
      font-size: var(--neural-font-size, 16px); 
      font-family: var(--neural-font-family, 'Outfit'), sans-serif;
      font-weight: 500; 
      line-height: 1.55; 
    }

    .liquid-glass-heavy {
      backdrop-filter: var(--blur-heavy) saturate(180%);
      -webkit-backdrop-filter: var(--blur-heavy) saturate(180%);
      background: var(--glass-heavy);
      opacity: var(--neural-glass-opacity, 0.85);
    }
    /* High Density Calibration UI */
    .neural-settings-pane { 
      position: absolute; top: 100%; right: 0; width: 320px; 
      max-height: 520px; overflow-y: auto; display: flex; flex-direction: column; 
      border-radius: 24px; z-index: 8000; padding: 0; box-shadow: 0 40px 100px rgba(0,0,0,0.5); 
      margin-top: 20px;
    }
    .pane-header { padding: 18px 24px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.1); position: sticky; top: 0; background: inherit; backdrop-filter: inherit; z-index: 10; }
    .pane-header h3 { margin: 0; font-family: 'Orbitron'; font-size: 13px; text-transform: uppercase; letter-spacing: 2px; color: #888; }
    .settings-content { padding: 20px; display: flex; flex-direction: column; gap: 20px; }
    
    .settings-section label { display: block; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.5px; color: #666; margin-bottom: 12px; }
    .settings-row.side-by-side { display: flex; gap: 16px; align-items: flex-start; }
    .settings-section.half { flex: 1; }

    /* Atmosphere Grid Density */
    .atmosphere-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .wallpaper-option { border: 2px solid transparent; border-radius: 12px; padding: 6px; cursor: pointer; transition: all 0.2s; background: rgba(0,0,0,0.05); text-align: center; }
    .wallpaper-option.active { border-color: var(--primary-blue); background: rgba(0, 122, 255, 0.05); }
    .wallpaper-option span { font-size: 9px; font-weight: 700; margin-top: 6px; display: block; color: #888; }
    .wp-preview { height: 36px; border-radius: 8px; margin-bottom: 2px; }
    .wp-preview.neural { background: linear-gradient(135deg, #6366f1, #a855f7, #ec4899); }
    .wp-preview.core { background: #f8fafc; border: 1px solid #ddd; }
    .wp-preview.midnight { background: #1e1b4b; }
    .wp-preview.cyber { background: #0f172a; }
    .wp-preview.emerald { background: #064e3b; }

    /* Motif & Color Miniaturization */
    .mini-style-bar { display: flex; gap: 4px; }
    .mini-style-bar button { flex: 1; height: 32px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); background: rgba(0,0,0,0.15); color: #888; cursor: pointer; transition: all 0.2s; padding: 0; }
    .mini-style-bar button mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .mini-style-bar button.active { background: #fff; color: #000; border-color: #fff; }

    .mini-color-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
    .mini-swatch { height: 14px; border-radius: 4px; cursor: pointer; border: 2px solid transparent; }
    .mini-swatch.active { border-color: #fff; transform: scale(1.1); }
    .mini-swatch.blue { background: #3b82f6; }
    .mini-swatch.emerald { background: #10b981; }
    .mini-swatch.volcanic { background: #f59e0b; }
    .mini-swatch.crimson { background: #ef4444; }
    .mini-swatch.sky { background: #0ea5e9; }
    .mini-swatch.violet { background: #8b5cf6; }
    .mini-swatch.orange { background: #fb923c; }
    .mini-swatch.fuchsia { background: #d946ef; }
    .mini-swatch.slate { background: #64748b; }
    .mini-swatch.gray-sh { background: #e2e8f0; border: 1px solid #ddd; }
    .mini-swatch.indigo { background: #6366f1; }
    .mini-swatch.rose { background: #f43f5e; }
    .mini-swatch.amber { background: #f59e0b; }
    .mini-swatch.teal { background: #14b8a6; }
    .mini-swatch.white { background: #ffffff; border: 1px solid #ddd; }
    .mini-swatch.dark { background: #1a1a1a; }
    .mini-swatch.gray { background: #888888; }
    .mini-swatch.blue-tint { background: #3b82f6; }
    .mini-swatch.emerald-tint { background: #10b981; }
    .mini-swatch.rose-tint { background: #f43f5e; }
    .mini-swatch.amber-tint { background: #f59e0b; }
    .mini-swatch.indigo-tint { background: #6366f1; }
    .mini-swatch.sky-tint { background: #0ea5e9; }
    .mini-swatch.violet-tint { background: #8b5cf6; }

    .mini-color-grid.binary { grid-template-columns: repeat(3, 1fr); }
    .mini-color-grid.binary.friend-text { grid-template-columns: repeat(5, 1fr); }

    /* Typo & Scale Clusters */
    .typo-master-block { background: rgba(0,0,0,0.08); padding: 12px; border-radius: 16px; display: flex; flex-direction: column; gap: 8px; }
    .font-selector-row, .scale-selector-row { display: flex; gap: 4px; }
    .font-selector-row button, .scale-selector-row button { 
      flex: 1; font-size: 9px; font-weight: 800; padding: 6px 0; border: none; border-radius: 6px; background: rgba(255,255,255,0.05); color: #888; cursor: pointer; 
    }
    .font-selector-row button.active, .scale-selector-row button.active { background: var(--primary-blue); color: #fff; }

    .neural-slider { width: 100%; height: 4px; border-radius: 2px; background: rgba(255,255,255,0.1); outline: none; }
    .custom-scrollbar::-webkit-scrollbar { width: 4px; }
    .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
    .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }
    
    .neural-settings-trigger { position: relative; z-index: 7000; }
    
    .neural-backdrop-drain {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      z-index: 5500;
      background: transparent;
    }

    .emoji-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 10px; height: 100%; overflow-y: auto; padding-right: 5px; }
    .emoji-grid span { font-size: 26px; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; justify-content: center; padding: 6px; border-radius: 12px; }
    .emoji-grid span:hover { background: rgba(0, 122, 255, 0.1); transform: scale(1.25) rotate(5deg); }
    body.dark .emoji-grid span:hover { background: rgba(255,255,255,0.15); }

    .neural-session-list { flex: 1; overflow-y: auto; padding: 0 16px 20px; }
    .neural-session-item { display: flex; align-items: center; gap: 16px; padding: 16px 20px; border-radius: 24px; cursor: pointer; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); margin-bottom: 8px; border: 1px solid transparent; }
    .neural-session-item:hover { background: rgba(255,255,255,0.08); transform: translateX(4px); }
    .neural-session-item.active { background: rgba(59, 130, 246, 0.12); border-color: rgba(59, 130, 246, 0.25); box-shadow: 0 20px 40px rgba(59, 130, 246, 0.08); }
    body.dark .neural-session-item:hover { background: rgba(59, 100, 246, 0.08); border-color: rgba(59, 100, 246, 0.1); }
    body.dark .neural-session-item.active { background: rgba(59, 100, 246, 0.15); border-color: rgba(59, 130, 246, 0.3); box-shadow: 0 12px 32px rgba(59, 100, 246, 0.15), inset 0 0 0 1px rgba(59, 130, 246, 0.1); }
    
    .neural-avatar-wrapper { position: relative; width: 52px; height: 52px; }
    .neural-avatar-wrapper.small { width: 44px; height: 44px; }
    .neural-avatar { width: 100%; height: 100%; border-radius: 18px; object-fit: cover; background: #eee; }
    .neural-avatar-initials { width: 100%; height: 100%; border-radius: 18px; display: flex; align-items: center; justify-content: center; font-weight: 800; color: #fff; font-size: 18px; }
    .neural-online-dot { position: absolute; bottom: -2px; right: -2px; width: 14px; height: 14px; background: #2ecc71; border: 3px solid #fff; border-radius: 50%; }

    .neural-session-meta { flex: 1; min-width: 0; }
    .neural-session-name { font-weight: 700; font-size: 16px; color: var(--content-primary); margin-bottom: 4px; }
    .neural-session-preview { color: #888; font-size: 13px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    body.dark .neural-session-name { color: white; }

    .neural-session-details { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
    .neural-time { font-size: 12px; color: #aaa; font-weight: 600; }
    .neural-unread-badge { background: var(--primary-blue); color: #fff; border-radius: 12px; padding: 4px 10px; font-size: 11px; font-weight: 800; box-shadow: 0 4px 12px rgba(59, 130, 246, 0.4); }

    /* Terminal Area */
    .neural-terminal { 
      flex: 1; 
      display: flex; 
      flex-direction: column; 
      background: var(--terminal-bg, rgba(255,255,255,0.02)); 
      backdrop-filter: blur(var(--terminal-blur, 10px)); 
      position: relative; 
      transition: all 0.5s cubic-bezier(0.16, 1, 0.3, 1);
      border-left: 1px solid var(--terminal-border, rgba(255,255,255,0.1));
    }
    body.dark .neural-terminal {
      background: rgba(3, 8, 20, 0.6);
      border-left: 1px solid rgba(59, 100, 246, 0.1);
    }

    .neural-terminal.theme-glass {
      --terminal-bg: rgba(255, 255, 255, 0.15);
      --terminal-border: rgba(255, 255, 255, 0.2);
    }
    .neural-terminal.theme-void {
      --terminal-bg: rgba(15, 23, 42, 0.7);
      --terminal-blur: var(--blur-heavy);
      --terminal-border: rgba(255, 255, 255, 0.1);
    }
    .neural-terminal.theme-emerald {
      --terminal-bg: rgba(6, 78, 59, 0.35);
      --terminal-blur: var(--blur-medium);
      --terminal-border: rgba(16, 185, 129, 0.3);
    }
    .neural-terminal.theme-neon {
      --terminal-bg: rgba(139, 92, 246, 0.12);
      --terminal-blur: var(--blur-heavy);
      --terminal-border: rgba(139, 92, 246, 0.4);
      box-shadow: inset 0 0 100px rgba(139, 92, 246, 0.1);
    }
    body.dark .neural-terminal.theme-glass {
      --terminal-bg: rgba(15, 23, 42, 0.3);
    }
    .neural-terminal-header { padding: 32px 48px; border-bottom: 1px solid rgba(255,255,255,0.05); display: flex; align-items: center; justify-content: space-between; }
    .neural-terminal-info { display: flex; align-items: center; gap: 18px; }
    .neural-header-text h3 { margin: 0; font-size: 22px; font-weight: 900; letter-spacing: -0.5px; }
    .neural-header-text p { margin: 4px 0 0; font-size: 14px; color: #888; font-weight: 600; }
    .neural-header-text p span.online { color: #2ecc71; }
    
    .neural-icon-btn { width: 44px; height: 44px; border-radius: 12px; background: rgba(0,0,0,0.03); border: none; color: #888; cursor: pointer; transition: all 0.3s; display: flex; align-items: center; justify-content: center; }
    .neural-icon-btn:hover { background: #000; color: #fff; transform: translateY(-3px) scale(1.05); }
    body.dark .neural-icon-btn { background: rgba(59, 100, 246, 0.08); color: #8da9cc; border: 1px solid rgba(59, 100, 246, 0.12); }
    body.dark .neural-icon-btn:hover { background: rgba(59, 130, 246, 0.2); color: #fff; border-color: rgba(59, 130, 246, 0.3); box-shadow: 0 8px 20px rgba(59, 130, 246, 0.2); }

    .neural-link-status { display: flex; align-items: center; gap: 6px; font-size: 10px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; padding: 6px 12px; border-radius: 10px; background: rgba(254, 59, 48, 0.1); color: #fe3b30; transition: all 0.4s; }
    .neural-link-status.connected { background: rgba(46, 204, 113, 0.1); color: #2ecc71; }
    .neural-link-status mat-icon { font-size: 14px; width: 14px; height: 14px; }
    
    .neural-header-actions { display: flex; align-items: center; gap: 20px; }
    .neural-action-cluster { display: flex; align-items: center; gap: 8px; }

    .neural-messages { flex: 1; overflow-y: auto; overflow-x: hidden; }
    .neural-message-scroll-viewport { padding: 40px 60px 140px; display: flex; flex-direction: column; gap: 6px; }
    
    .neural-msg-row { display: flex; width: 100%; }
    .neural-msg-row.own { justify-content: flex-end; }
    .neural-msg-bubble-container { max-width: 65%; display: flex; flex-direction: column; }
    .neural-msg-sender { font-size: 12px; font-weight: 700; color: #aaa; margin: 0 0 4px 16px; }

    .neural-msg-bubble { 
      padding: 14px 20px; 
      border-radius: 20px; 
      position: relative; 
      backdrop-filter: var(--blur-subtle); 
      -webkit-backdrop-filter: var(--blur-subtle); 
      transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275); 
      box-shadow: 0 4px 15px rgba(0,0,0,0.05); 
      background: var(--neural-bubble-bg, #3b82f6);
    }
    .neural-msg-row:not(.own) .neural-msg-bubble { 
      background: var(--neural-friend-bubble-bg, rgba(255,255,255,0.12)); 
      border: 1px solid rgba(255,255,255,0.15); 
      color: var(--neural-friend-text-color, #000); 
      border-top-left-radius: 4px; 
    }
    .neural-msg-row.own .neural-msg-bubble { 
      background: linear-gradient(135deg, var(--neural-bubble-bg, #3b82f6), var(--primary-purple)); 
      color: var(--neural-bubble-text-color, #fff); 
      border-top-right-radius: 4px; 
      box-shadow: 0 10px 25px rgba(59, 130, 246, 0.25); 
    }
    body.dark .neural-msg-row:not(.own) .neural-msg-bubble { 
      color: var(--neural-friend-text-color, #d0e0f5); 
      background: var(--neural-friend-bubble-bg, rgba(20, 40, 80, 0.7));
      border: 1px solid rgba(59, 100, 246, 0.15);
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    }

    .neural-msg-header { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; margin-left: 4px; }
    .neural-msg-avatar { width: 24px; height: 24px; border-radius: 50%; object-fit: cover; border: 1px solid rgba(255,255,255,0.1); }
    .neural-msg-sender { font-size: 11px; font-weight: 800; letter-spacing: 0.3px; text-transform: capitalize; margin: 0; }

    .neural-text { 
      font-size: var(--neural-font-size, 16px); 
      font-family: var(--neural-font-family, 'Outfit'), sans-serif;
      font-weight: 500; 
      line-height: 1.55; 
    }
    .neural-msg-footer { display: flex; align-items: center; justify-content: flex-end; gap: 6px; margin-top: 8px; opacity: 0.7; font-size: 11px; font-weight: 700; }
    .neural-read-status { display: inline-flex; align-items: center; gap: 3px; color: rgba(255,255,255,0.5); transition: all 0.3s ease; }
    .neural-read-status.seen { color: #34d399; opacity: 1; }
    .neural-read-status.pending { opacity: 0.6; font-style: italic; }
    .neural-read-status .neural-status-icon { font-size: 15px; width: 15px; height: 15px; }
    .neural-read-status .read-label { font-size: 10px; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; }

    .neural-reply-indicator { background: rgba(0,0,0,0.05); border-left: 3px solid var(--primary-blue); padding: 8px 12px; border-radius: 12px; margin-bottom: 12px; font-size: 13px; font-weight: 600; opacity: 0.8; cursor: pointer; }
    .neural-msg-media { border-radius: 20px; overflow: hidden; margin-bottom: 12px; border: 1px solid rgba(255,255,255,0.1); }
    .neural-msg-media img, .neural-msg-media video { width: 100%; max-height: 400px; object-fit: cover; display: block; }

    .neural-reactions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: -12px; margin-bottom: 12px; position: relative; z-index: 10; }
    .neural-reaction-pill { background: #fff; border: 1px solid rgba(0,0,0,0.05); padding: 5px 12px; border-radius: 16px; font-size: 12px; font-weight: 800; display: flex; align-items: center; gap: 6px; box-shadow: 0 8px 20px rgba(0,0,0,0.08); cursor: pointer; transition: all 0.2s; }
    .neural-reaction-pill.user-reacted { border-color: var(--primary-blue); background: var(--primary-blue); color: white; }
    body.dark .neural-reaction-pill { background: rgba(15, 30, 60, 0.9); border: 1px solid rgba(59, 100, 246, 0.2); color: #8da9cc; }
    body.dark .neural-reaction-pill:hover { background: rgba(59, 100, 246, 0.15); border-color: rgba(59, 130, 246, 0.4); color: #fff; }

    .neural-typing-wave { display: flex; align-items: center; gap: 8px; padding: 20px; font-size: 13px; font-weight: 700; color: #888; }
    .typing-dot { width: 6px; height: 6px; background: #888; border-radius: 50%; animation: wave 1.2s infinite; }
    .typing-dot:nth-child(2) { animation-delay: 0.2s; }
    .typing-dot:nth-child(3) { animation-delay: 0.4s; }
    @keyframes wave { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }

    /* Input CommandCenter */
    .neural-input-area { padding: 0 60px 140px; position: relative; }
    .neural-input-wrapper { display: flex; flex-direction: column; border-radius: 30px; padding: 12px; gap: 8px; box-shadow: 0 30px 80px rgba(0,0,0,0.25); border: 1px solid rgba(255,255,255,0.3); }
    body.dark .neural-input-wrapper { 
      background: rgba(5, 12, 30, 0.85);
      border: 1px solid rgba(59, 100, 246, 0.15);
      box-shadow: 0 20px 60px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(59,130,246,0.05);
    }
    body.dark .neural-input-wrapper:focus-within {
      border-color: rgba(59, 130, 246, 0.35);
      box-shadow: 0 20px 60px rgba(0,0,0,0.5), 0 0 0 3px rgba(59,130,246,0.08);
    }
    .neural-input-controls { display: flex; align-items: center; gap: 14px; padding: 0 12px; }
    .neural-input-controls textarea { flex: 1; background: none; border: none; outline: none; font-size: 16px; font-weight: 600; padding: 10px 0; resize: none; max-height: 200px; color: var(--content-primary); }
    body.dark .neural-input-controls textarea::placeholder { color: #2d4a6e; }
    
    .neural-input-btn { width: 44px; height: 44px; border: none; background: none; color: #aaa; cursor: pointer; transition: all 0.3s; display: flex; align-items: center; justify-content: center; }
    .neural-input-btn:hover { color: var(--primary-blue); transform: scale(1.1); }
    body.dark .neural-input-btn { color: #2d4a6e; }
    body.dark .neural-input-btn:hover { color: #60a5fa; }
    .neural-send-btn { width: 48px; height: 48px; background: #eee; border: none; border-radius: 16px; color: #ccc; cursor: pointer; transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275); pointer-events: none; }
    .neural-send-btn.ready { background: linear-gradient(135deg, var(--primary-blue), var(--primary-purple)); color: #fff; pointer-events: auto; transform: scale(1.05); box-shadow: 0 10px 24px rgba(59, 130, 246, 0.35); }
    body.dark .neural-send-btn { background: rgba(20, 40, 80, 0.8); color: #2d4a6e; }
    body.dark .neural-send-btn.ready { background: linear-gradient(135deg, #3b82f6, #7c3aed); color: #fff; box-shadow: 0 10px 28px rgba(59, 130, 246, 0.4); }

    .neural-input-reply-bar { display: flex; align-items: center; gap: 12px; padding: 12px 20px; background: rgba(0, 122, 255, 0.05); border-radius: 20px; font-size: 14px; font-weight: 700; }
    .neural-input-reply-bar button { margin-left: auto; background: none; border: none; cursor: pointer; color: #fe3b30; }

    /* Modals & Menus */
    .neural-ctx-menu { position: fixed; width: 220px; padding: 10px; border-radius: 24px; z-index: 5000; display: flex; flex-direction: column; gap: 4px; box-shadow: 0 20px 50px rgba(0,0,0,0.2); }
    .neural-ctx-menu button { width: 100%; text-align: left; background: none; border: none; padding: 12px 16px; border-radius: 14px; font-weight: 700; font-size: 14px; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; gap: 12px; color: var(--content-primary); }
    .neural-ctx-menu button:hover { background: var(--bg-surface-alt); color: var(--primary-blue); }
    .neural-ctx-menu button.danger { color: #fe3b30; }

    .neural-modal-overlay { position: fixed; top:0; left:0; width:100vw; height:100vh; background:rgba(0,0,0,0.4); backdrop-filter:var(--blur-subtle); -webkit-backdrop-filter:var(--blur-subtle); display:flex; align-items:center; justify-content:center; z-index:4000; }
    .neural-modal { width: 480px; padding: 40px; border-radius: 40px; }
    .neural-modal h2 { margin: 0 0 32px 0; font-size: 28px; font-weight: 900; letter-spacing: -1px; }

    .neural-action-pill-container { position: relative; }
    .neural-new-session-popover { 
      position: absolute; top: 100%; left: 0; width: 340px; 
      margin-top: 15px; padding: 28px; border-radius: 30px; 
      box-shadow: 0 30px 60px rgba(0,0,0,0.4); z-index: 1000;
      display: flex; flex-direction: column; gap: 20px;
      border: 1px solid rgba(255,255,255,0.15);
    }
    .popover-header h3 { margin: 0; font-size: 18px; font-weight: 900; color: #111; letter-spacing: -0.5px; }
    body.dark .popover-header h3 { color: #fff; }
    .popover-header p { margin: 4px 0 0; font-size: 11px; color: #666; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
    body.dark .popover-header p { color: #aaa; }

    .popover-label { font-size: 10px; font-weight: 900; text-transform: uppercase; letter-spacing: 1.5px; color: #666; margin-top: 10px; }

    .neural-input-group.secondary { 
      background: rgba(0,0,0,0.03); 
      border-radius: 18px; 
      padding: 12px 18px; 
      display: flex; 
      align-items: center; 
      gap: 12px;
      border: 1px solid rgba(0,0,0,0.05);
    }
    body.dark .neural-input-group.secondary {
      background: rgba(255,255,255,0.03);
      border-color: rgba(255,255,255,0.1);
    }
    .neural-input-group.secondary mat-icon { font-size: 18px; color: #777; }
    .neural-input-group.secondary input { background: none; border: none; outline: none; font-size: 15px; font-weight: 700; color: #111; flex: 1; }
    .neural-input-group.secondary input::placeholder { color: #888; }
    body.dark .neural-input-group.secondary input { color: #fff; }
    body.dark .neural-input-group.secondary input::placeholder { color: #666; }

    .neural-participant-selector { display: flex; flex-direction: column; gap: 8px; max-height: 220px; overflow-y: auto; padding-right: 4px; }
    .neural-participant-pill { padding: 12px 16px; border-radius: 18px; transition: all 0.2s; display: flex; align-items: center; justify-content: space-between; cursor: pointer; border: 1px solid transparent; background: rgba(0,0,0,0.02); }
    .neural-participant-pill:hover { background: rgba(255,255,255,0.05); }
    .neural-participant-pill.selected { background: rgba(0, 122, 255, 0.1); border-color: rgba(0, 122, 255, 0.2); }
    
    .pill-info { display: flex; flex-direction: column; }
    .pill-name { font-size: 14px; font-weight: 800; color: var(--content-primary); }
    .pill-status { font-size: 10px; font-weight: 700; color: #777; }
    .neural-participant-pill mat-icon { font-size: 20px; color: #444; }
    .neural-participant-pill.selected mat-icon { color: var(--primary-blue); }

    .neural-modal-actions { display: flex; gap: 12px; margin-top: 10px; }
    .neural-btn { flex: 1; border: none; padding: 14px; border-radius: 18px; font-size: 14px; font-weight: 800; cursor: pointer; transition: all 0.3s; display: flex; align-items: center; justify-content: center; }
    .neural-btn.primary { background: linear-gradient(135deg, var(--primary-blue), var(--primary-purple)); color: #fff; box-shadow: 0 10px 20px rgba(59, 130, 246, 0.2); }
    .neural-btn.primary:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 15px 30px rgba(59, 130, 246, 0.3); }
    .neural-btn.primary:disabled { opacity: 0.4; cursor: not-allowed; }
    .neural-btn.secondary { background: var(--bg-surface-alt); color: var(--content-primary); border: 1px solid var(--border-adaptive); }
    .neural-btn.secondary:hover { background: rgba(254, 59, 48, 0.1); color: #fe3b30; border-color: rgba(254, 59, 48, 0.2); }

    .neural-participant-selector { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; max-height: 300px; overflow-y: auto; margin-bottom: 32px; }
    .neural-participant-pill { background: rgba(0,0,0,0.03); border: 1.5px solid transparent; padding: 14px 20px; border-radius: 20px; cursor: pointer; transition: all 0.3s; display: flex; align-items: center; justify-content: space-between; font-weight: 700; }
    .neural-participant-pill.selected { background: rgba(0, 122, 255, 0.1); border-color: var(--primary-blue); color: var(--primary-blue); }

    .neural-void-content { 
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 10px;
    }
    .neural-void-orb { width: 120px; height: 120px; background: radial-gradient(circle, rgba(59,130,246,0.8), rgba(120,60,220,0.6)); border-radius: 50%; filter: var(--blur-heavy); margin: 0 auto 40px; animation: pulse 4s infinite alternate; }
    body.dark .neural-void-orb { background: radial-gradient(circle, rgba(59,130,246,0.6), rgba(80,20,200,0.5)); box-shadow: 0 0 80px rgba(59,130,246,0.3); }
    @keyframes pulse { from { opacity: 0.3; transform: scale(0.8); } to { opacity: 0.8; transform: scale(1.2); } }
    .modal-subtext { color: #888; font-weight: 600; margin-top: -24px; margin-bottom: 32px; font-size: 14px; }
    .settings-section { margin-bottom: 32px; }
    .settings-section label { display: block; font-weight: 800; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #aaa; margin-bottom: 16px; }
    
    .atmosphere-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    .wallpaper-option { border: 2px solid transparent; border-radius: 16px; padding: 8px; cursor: pointer; transition: all 0.3s; background: rgba(0,0,0,0.03); text-align: center; }
    .wallpaper-option.active { border-color: var(--primary-blue); background: rgba(0, 122, 255, 0.05); }
    .wallpaper-option span { font-size: 11px; font-weight: 700; margin-top: 6px; display: block; }
    
    .wp-preview { height: 50px; border-radius: 10px; margin-bottom: 4px; }
    .wp-preview.neural { background: linear-gradient(135deg, #6366f1, #a855f7, #ec4899); }
    .wp-preview.core { background: #f8fafc; border: 1px solid #ddd; }
    .wp-preview.midnight { background: #1e1b4b; }
    .wp-preview.cyber { background: #0f172a; }
    .wp-preview.emerald { background: #064e3b; }

    .style-selector { display: flex; gap: 8px; }
    .style-btn { flex: 1; padding: 10px; border-radius: 12px; border: 1px solid rgba(0,0,0,0.05); background: rgba(0,0,0,0.02); font-size: 12px; font-weight: 700; cursor: pointer; transition: all 0.2s; }
    .style-btn.active { background: var(--content-primary); color: var(--bg-main); border-color: var(--content-primary); }
    
    .neural-btn.full { width: 100%; justify-content: center; }
    .neural-icon-btn.danger:hover { color: #f43f5e; background: rgba(244, 63, 94, 0.1); }

    /* Cinema Lightbox Architecture */
    .neural-lightbox {
      position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
      background: rgba(0,0,0,0.92); backdrop-filter: var(--blur-heavy) saturate(200%);
      -webkit-backdrop-filter: var(--blur-heavy) saturate(200%);
      z-index: 10000; display: flex; align-items: center; justify-content: center;
      padding: 60px; box-sizing: border-box;
    }
    .lightbox-content { position: relative; max-width: 95%; max-height: 95%; display: flex; flex-direction: column; align-items: center; }
    .lightbox-hero { 
      max-width: 100%; 
      max-height: 82vh; 
      border-radius: 20px; 
      box-shadow: 0 40px 100px rgba(0,0,0,0.6); 
      border: 1px solid rgba(255,255,255,0.15); 
      object-fit: contain; 
      animation: bubblePop 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }
    .lightbox-close { position: fixed; top: 40px; right: 40px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); color: #fff; width: 52px; height: 52px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.3s; z-index: 10001; }
    .lightbox-close:hover { background: #fe3b30; transform: rotate(90deg) scale(1.1); }
    .lightbox-actions { margin-top: 32px; display: flex; gap: 16px; }

    /* Smart Scroll UX */
    .neural-bottom-portal {
      position: absolute; bottom: 100px; right: 40px;
      width: 52px; height: 52px; border-radius: 50%;
      background: var(--primary-blue); color: #fff;
      border: none; cursor: pointer; display: flex; align-items: center; justify-content: center;
      box-shadow: 0 15px 40px rgba(59, 130, 246, 0.4);
      z-index: 5000; transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }
    .neural-bottom-portal:hover { transform: scale(1.15) translateY(-5px); box-shadow: 0 20px 50px rgba(59, 130, 246, 0.6); }

    /* Media Refinements */
    .neural-msg-media img.previewable { cursor: pointer; transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275); }
    .neural-msg-media img.previewable:hover { transform: scale(1.02); filter: brightness(1.1); }
    .neural-pdf-card { 
      background: rgba(255,255,255,0.05); 
      border: 1px solid rgba(255,255,255,0.1); 
      border-radius: 20px; padding: 14px 18px; 
      display: flex; align-items: center; gap: 16px; 
      cursor: pointer; transition: all 0.3s; 
      margin-bottom: 12px;
    }
    .neural-pdf-card:hover { background: rgba(255,255,255,0.1); transform: translateY(-2px); border-color: var(--primary-blue); }
    .pdf-icon-orb { width: 44px; height: 44px; border-radius: 14px; background: rgba(59, 130, 246, 0.1); color: var(--primary-blue); display: flex; align-items: center; justify-content: center; }
    .pdf-info { flex: 1; min-width: 0; }
    .pdf-name { font-size: 14px; font-weight: 700; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    body:not(.dark) .pdf-name { color: #000; }
    .pdf-meta { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; opacity: 0.5; margin-top: 2px; }
    .pdf-action-btn { background: none; border: none; color: #fff; opacity: 0.5; transition: 0.2s; cursor: pointer; }
    .pdf-action-btn:hover { opacity: 1; transform: scale(1.1); }

    .neural-media-preview { 
      margin-top: 10px; padding: 10px; 
      background: rgba(0, 122, 255, 0.05); 
      border-radius: 20px; position: relative; 
      width: fit-content; max-width: 180px;
      animation: bubblePop 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      border: 1px solid rgba(0, 122, 255, 0.1);
    }
    .neural-media-preview img { 
      width: 100%; height: 110px; 
      object-fit: cover; border-radius: 12px; 
      box-shadow: 0 8px 20px rgba(0,0,0,0.15); 
    }
    .neural-media-preview button { 
      position: absolute; top: -10px; right: -10px; 
      width: 30px; height: 30px; border-radius: 50%; 
      background: #fe3b30; color: #fff; border: 2px solid #fff; 
      cursor: pointer; display: flex; align-items: center; justify-content: center; 
      box-shadow: 0 5px 15px rgba(254, 59, 48, 0.4);
      transition: all 0.3s;
      z-index: 10;
    }
    .neural-media-preview button:hover { transform: scale(1.1); background: #ff453a; }
    .neural-media-preview button mat-icon { font-size: 18px; width: 18px; height: 18px; }

    @media (max-width: 992px) {
      .neural-chat-root { padding: 0 !important; height: 100vh !important; overflow: hidden; }
      .neural-layout { 
        width: 100% !important; height: 100vh !important; border-radius: 0 !important; 
        max-width: none !important; max-height: none !important; 
        position: relative; overflow: hidden; border: none !important;
      }
      .neural-sidebar { 
        position: absolute; top: 0; left: 0; 
        width: 100% !important; height: 100%; z-index: 10;
        transition: transform 0.5s cubic-bezier(0.16, 1, 0.3, 1);
        border: none !important;
        background: var(--terminal-bg, rgba(255,255,255,0.1));
      }
      .neural-terminal { 
        position: absolute; top: 0; left: 0; 
        width: 100% !important; height: 100%; z-index: 20;
        transition: transform 0.5s cubic-bezier(0.16, 1, 0.3, 1);
        transform: translateX(100%);
        border: none !important;
      }
      .active-mobile-session .neural-sidebar { transform: translateX(-100%); }
      .active-mobile-session .neural-terminal { transform: translateX(0); }
      
      .desktop-only { display: none !important; }
    }

    @media (max-width: 600px) {
      .neural-terminal-header { 
        padding: 12px 14px; 
        gap: 8px;
        min-height: 64px;
      }
      .neural-terminal-info { gap: 10px; }
      .neural-header-text h3 { font-size: 16px; width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .neural-header-text p { font-size: 11px; }
      .neural-avatar-wrapper.small { width: 36px; height: 36px; }
      .neural-icon-btn.mobile-only { width: 36px; height: 36px; margin-right: 4px !important; }
      
      .neural-header-actions { gap: 10px; }
      .neural-link-status { padding: 4px 8px; font-size: 9px; gap: 4px; }
      .neural-link-status span { display: none; } /* Hide 'Live' text on tiny screens */
      .neural-action-cluster { gap: 4px; }
      .neural-action-cluster .neural-icon-btn { width: 36px; height: 36px; }
      
      .neural-message-scroll-viewport { padding: 16px 14px 140px; }
      .neural-input-area { padding: 0 12px 140px; }
    }

    /* Manual Load More System */
    .neural-load-more-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 20px 0 40px;
      width: 100%;
    }
    .neural-load-more-btn {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      padding: 12px 32px;
      border-radius: 20px;
      color: var(--content-primary);
      font-weight: 800;
      font-size: 11px;
      display: flex;
      align-items: center;
      gap: 10px;
      cursor: pointer;
      transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
      text-transform: uppercase;
      letter-spacing: 1.5px;
    }
    .neural-load-more-btn:hover {
      background: var(--primary-blue);
      color: #fff;
      border-color: var(--primary-blue);
      transform: translateY(-2px);
      box-shadow: 0 15px 35px rgba(59, 130, 246, 0.3);
    }
    .neural-load-more-btn mat-icon { font-size: 18px; width: 18px; height: 18px; }
    
    .neural-chunk-loader {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
      width: 100%;
      opacity: 0.8;
      animation: neuralFadeIn 0.5s ease;
    }
    .neural-chunk-loader .sk-list-item {
      width: 180px;
      height: 48px;
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.1);
    }
    .neural-chunk-loader p {
      font-size: 10px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 2px;
      color: var(--content-tertiary);
      margin: 0;
    }


    @media (min-width: 993px) {
      .mobile-only { display: none !important; }
    }
  `],

})
export class ChatPageComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('messagesContainer') private messagesContainer!: ElementRef;
  @ViewChild('chatInput') private chatInputRef!: ElementRef;
  @ViewChild('settingsTrigger') private settingsTrigger!: ElementRef;
  @ViewChild('settingsPane') private settingsPane!: ElementRef;
  @ViewChild('fileInput') private fileInputRef!: ElementRef;
  
  currentUserId = '';
  chatSessions: ChatSession[] = [];
  activeChat: ChatSession | null = null;
  activeChatId: string | null = null;
  inputText = '';
  searchQuery = '';
  pendingMediaUrl: string | null = null;
  replyToMessage: ChatMessage | null = null;
  typingUsers: Set<string> = new Set();
  showEmojiPicker = false;
  emojiList: string[] = ['😀','😃','😄','😁','😆','😅','😂','🤣','😊','😇','🙂','🙃','😉','😌','😍','🥰','😘','😗','😙','😚','😋','😛','😝','😜','🤪','🤨','🧐','🤓','😎','🤩','🥳','😏','😒','😞','😔','😟','😕','🙁','☹️','😣','😖','😫','😩','🥺','😢','😭','😤','😠','😡','🤬','🤯','😳','🥵','🥶','😱','😨','😰','😥','😓','🤗','🤔','🤭','🤫','🤥','😶','😐','😑','😬','🙄','😯','😦','😧','😮','😲','🥱','😴','🤤','😪','😵','🤐','🥴','🤢','🤮','🤧','😷','🤒','🤕','🤑','🤠','😈','👿','👹','👺','🤡','👻','💀','☠️','👽','👾','🤖','🎃','😺','😸','😹','😻','😼','😽','🙀','😿','😾','🤲','👐','🙌','👏','🤝','👍','👎','👊','✊','🤛','🤜','🤞','✌️','🤟','🤘','👌','🤌','🤏','👈','👉','👆','👇','💪','🦾','👂','🦻','👃','🧠','🦷','🦴','👀','👁','👅','👄','💋','🩸'];
  showNewChatMenu = false;
  showContextMenu = false;
  contextMenuPos = { x: 0, y: 0 };
  selectedMessage: ChatMessage | null = null;
  editingMessageId: string | null = null;
  unreadCounts: { [chatId: string]: number } = {};
  activeWallpaper: 'neural' | 'core' | 'midnight' | 'cyber' | 'emerald' = 'neural';
  chatPreferences: any = {
    bubbleColor: '#3b82f6',
    bubbleStyle: 'gradient',
    fontFamily: 'Outfit',
    fontSize: 'md',
    glassOpacity: 0.95,
    friendTextColor: '#888888',
    bubbleTextColor: '#ffffff',
    terminalTheme: 'glass',
    friendBubbleColor: '#e2e8f0',
    friendBubbleStyle: 'clear'
  };
  isSocketConnected = false;
  private saveSubject = new Subject<any>();
  private pendingUpdates: any = {};
  private destroy$ = new Subject<void>();

  // Modals & Popovers
  showNewSessionMenu = false; 
  showDirectChatModal = false;
  showSettingsModal = false;
  
  // High-Velocity State
  loadingSessions = true;
  loadingMessages = false;
  isLoadingMore = false;
  hasMore = true;
  pageSize = 30;
  showLightbox = false;
  lightboxImage: string | null = null;
  showScrollBottom = false;
  isMobile = false;
  
  // Logic helpers
  groupName = '';
  friends: Participant[] = [];
  filteredFriends: Participant[] = [];
  selectedFriendIds: string[] = [];
  directChatSearch = '';
  selectedDirectChatUser: Participant | null = null;

  constructor(
    private apiService: ApiService,
    private authService: AuthService,
    private webSocketService: WebSocketService,
    private notificationService: NotificationService,
    private snackBar: MatSnackBar,
    private sanitizer: DomSanitizer,
    private i18nService: I18nService,
    private route: ActivatedRoute,
    private router: Router,
    private historyService: HistoryService
  ) {
    this.checkMobile();
  }

  @HostListener('window:resize')
  onResize() {
    this.checkMobile();
  }

  @HostListener('window:focus')
  onFocus() {
    if (this.activeChatId) {
      this.markMessagesAsRead(this.activeChatId);
    }
  }

  private checkMobile() {
    this.isMobile = window.innerWidth <= 992;
  }

  ngOnInit() {
    this.authService.user$.pipe(takeUntil(this.destroy$)).subscribe((user: UserProfile | null) => {
      const oldUserId = this.currentUserId;
      this.currentUserId = user?.id || '';
      
      if (user?.chatPreferences) {
        // Look for local session overrides first to prevent 'clapping back' from slow network
        const localPrefs = localStorage.getItem('kooper_chat_prefs_active');
        if (localPrefs) {
          try {
            this.chatPreferences = { ...this.chatPreferences, ...JSON.parse(localPrefs) };
          } catch (e) {}
        } else {
          this.chatPreferences = { ...this.chatPreferences, ...user.chatPreferences };
        }
        
        if (this.chatPreferences.activeWallpaper) {
          this.activeWallpaper = this.chatPreferences.activeWallpaper;
        }
        this.applyChatStyles();
      }
      
      if (this.currentUserId && (this.currentUserId !== oldUserId)) {
        this.loadChatSessions();
        this.loadFriends();
      }
    });

    // Initialize the High-Velocity Settings Uplink
    this.saveSubject.pipe(
      debounceTime(800),
      switchMap(() => {
        if (Object.keys(this.pendingUpdates).length === 0) return of(null);
        this.pendingUpdates = {}; // Clear pending keys
        return this.authService.updateProfile({ 
          chatPreferences: { ...this.chatPreferences } 
        } as any);
      }),
      takeUntil(this.destroy$)
    ).subscribe();

    const savedChatId = localStorage.getItem('kooper_active_chat');
    if (savedChatId) {
      this.activeChatId = savedChatId;
    }

    this.setupSocketListeners();

    this.webSocketService.onConnectionStatus().subscribe(status => {
      this.isSocketConnected = status;
      if (status && this.activeChatId) {
        // Re-sync rooms on reconnect and mark unseen messages
        this.webSocketService.joinChatRoom(this.activeChatId);
        if (this.activeChatId) this.markMessagesAsRead(this.activeChatId);
      }
    });

    // Handle Query Params for Autonomous Assistant (Chat selection and Message pre-filling)
    this.route.queryParams.subscribe(params => {
      const chatId = params['chatId'];
      const prefill = params['prefill'];
      const autosend = params['autosend'] === 'true';

      if (chatId) {
        this.selectChat(chatId).subscribe(() => {
          if (prefill) {
            this.inputText = prefill;
            if (autosend) {
              // Small delay to ensure logic is ready
              setTimeout(() => this.sendMessage(), 200);
            }
          }
        });
      } else if (prefill) {
        this.inputText = prefill;
      }
    });
  }

  ngAfterViewInit() {
    // Immediate snap on load
    setTimeout(() => this.scrollToBottom(false), 300);
  }

  ngOnDestroy() {
    // High-Velocity Flush: Ensure pending changes are sent before the component is destroyed
    if (Object.keys(this.pendingUpdates).length > 0) {
      this.pendingUpdates = {};
      this.authService.updateProfile({ 
        chatPreferences: { ...this.chatPreferences } 
      } as any).subscribe();
    }
    this.notificationService.activeChatId = null;
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupSocketListeners() {
    // New Message handler (Optimistic resolution & Notifications)
    this.webSocketService.onNewMessage().subscribe((event) => {
      const chat = this.chatSessions.find((c) => c.id === event.chatId);
      if (chat) {
        // More robust reconciliation: check ID then fallback to content/sender
        let existingIdx = chat.messages.findIndex(m => m.id === event.message.id);
        
        if (existingIdx === -1) {
          existingIdx = chat.messages.findIndex(m => 
            m.id.startsWith('temp-') && 
            m.text === event.message.text && 
            m.sender === event.message.sender
          );
        }

        if (existingIdx !== -1) {
          chat.messages[existingIdx] = { ...event.message, status: 'sent' };
        } else {
          chat.messages.push({ ...event.message, status: 'sent' });
        }
        
        chat.updatedAt = event.message.createdAt;
        
        if (this.activeChatId === event.chatId) {
          // Only auto-scroll if we are already at the bottom
          if (!this.showScrollBottom) {
            this.scrollToBottom();
          }
          // Immediately mark incoming message as read ONLY if window is focused and visible
          if (event.message.sender !== this.currentUserId && document.hasFocus() && !document.hidden) {
            this.webSocketService.sendReadReceipt(event.chatId, event.message.id);
            if (!event.message.readBy) event.message.readBy = [];
            if (!event.message.readBy.includes(this.currentUserId)) {
              event.message.readBy.push(this.currentUserId);
            }
            // Trigger global badge sync since we've read it real-time
            this.notificationService.refreshUnreadCount();
          }
        } else {
          this.unreadCounts[event.chatId] = (this.unreadCounts[event.chatId] || 0) + 1;
          // Notifications are handled globally by NotificationService
        }
      } else {
        this.loadChatSessions(); // Load new chat session
      }
    });

    this.webSocketService.onTyping().subscribe(({ chatId, userId }) => {
      if (chatId === this.activeChatId && userId !== this.currentUserId) {
        this.typingUsers.add(userId);
        setTimeout(() => this.typingUsers.delete(userId), 3000);
      }
    });

    this.webSocketService.onReadReceipt().subscribe(({ chatId, messageId, userId }) => {
      const chat = this.chatSessions.find(c => c.id === chatId);
      if (chat) {
        const msg = chat.messages.find(m => m.id === messageId);
        if (msg) {
          if (!msg.readBy) msg.readBy = [];
          if (!msg.readBy.includes(userId)) {
            msg.readBy.push(userId);
            // Force Angular change detection by creating a new array reference
            chat.messages = [...chat.messages];
          }
        }
      }
    });

    this.webSocketService.onMessageEdited().subscribe((data) => {
      const msg = this.findMessage(data.messageId);
      if (msg) {
        msg.text = data.content;
        msg.isEdited = true;
      }
    });

    this.webSocketService.onMessageDeleted().subscribe((data) => {
      const msg = this.findMessage(data.messageId);
      if (msg) {
        msg.isDeleted = true;
        msg.text = 'Connection Terminated';
      }
    });

    this.webSocketService.onMessageReacted().subscribe((data) => {
      const msg = this.findMessage(data.messageId);
      if (msg) msg.reactions = data.reactions;
    });
  }

  loadChatSessions() {
    this.loadingSessions = true;
    this.apiService.getChatSessions().subscribe({
      next: (sessions) => {
        this.chatSessions = sessions;
        this.loadingSessions = false;
        if (this.activeChatId) {
          // Re-sync full history if it was active
          this.selectChat(this.activeChatId);
        }
      },
      error: () => this.loadingSessions = false
    });
  }

  loadFriends() {
    this.apiService.getFriends().subscribe(friends => {
      this.friends = friends;
      this.filteredFriends = [...friends];
    });
  }

  filteredChatSessions() {
    if (!this.searchQuery) return this.chatSessionsSorted();
    const query = this.searchQuery.toLowerCase();
    return this.chatSessionsSorted().filter(s => 
      (s.isGroup ? s.groupName : this.getParticipantNameFromChat(s))?.toLowerCase().includes(query)
    );
  }

  chatSessionsSorted() {
    return [...this.chatSessions].sort((a, b) => 
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }

  selectChat(chatId: string): Observable<any> {
    if (this.activeChatId === chatId && this.activeChat) return of(this.activeChat);
    
    // Stage 1: Optimistic Interface Pop-up
    this.activeChatId = chatId;
    this.notificationService.activeChatId = chatId;
    localStorage.setItem('kooper_active_chat', chatId);

    // Look for existing session in the local list
    const cachedSession = this.chatSessions.find(s => s.id === chatId);
    if (cachedSession) {
      this.activeChat = { ...cachedSession }; // Instant render
      this.loadingMessages = cachedSession.messages?.length === 0; // Only show skeleton if 0 messages
      setTimeout(() => this.scrollToBottom(false), 10);
    } else {
      this.activeChat = null;
      this.loadingMessages = true;
    }
    
    // Stage 2: Deep Link Synchronization
    this.hasMore = true; // Reset for new chat
    const obs = this.historyService.getChatById(chatId, this.pageSize);
    obs.subscribe({
      next: (fullSession: any) => {
        // Find existing session again to update its reference
        const idx = this.chatSessions.findIndex(s => s.id === chatId);
        if (idx !== -1) {
          this.chatSessions[idx] = fullSession;
        }

        // If user is still viewing this chat, merge and stop loading
        if (this.activeChatId === chatId) {
          this.activeChat = fullSession;
          this.loadingMessages = false;
          this.unreadCounts[chatId] = 0;
          this.hasMore = fullSession.messages?.length >= this.pageSize;
          setTimeout(() => this.scrollToBottom(false), 50);
          this.markMessagesAsRead(chatId);
        }
      },
      error: (err: any) => {
        this.loadingMessages = false;
        console.error('Failed to deep-sync chat session:', err);
        if (!cachedSession) {
          this.activeChatId = null;
          this.activeChat = null;
          localStorage.removeItem('kooper_active_chat');
        }
      }
    });

    this.webSocketService.joinChatRoom(chatId);
    
    if (this.isMobile) {
      setTimeout(() => this.scrollToBottom(false), 500);
    }

    return obs;
  }

  backToChatList() {
    this.activeChatId = null;
    this.activeChat = null;
    this.notificationService.activeChatId = null;
    localStorage.removeItem('kooper_active_chat');
  }

  sendMessage() {
    if (!this.inputText.trim() && !this.pendingMediaUrl) return;
    if (!this.activeChatId || !this.activeChat) return;

    const text = this.inputText.trim();
    this.inputText = '';

    if (this.editingMessageId) {
      this.webSocketService.editMessage(this.activeChatId, this.editingMessageId, text);
      this.editingMessageId = null;
      return;
    }

    // Optimistic Message
    const tempId = 'temp-' + Date.now();
    const optimisticMsg: ChatMessage = {
      id: tempId,
      sender: this.currentUserId,
      text: text,
      createdAt: new Date().toISOString(),
      mediaUrl: this.pendingMediaUrl || undefined,
      replyToMessageId: this.replyToMessage?.id,
      status: this.webSocketService.isConnected() ? 'sent' : 'pending'
    };

    this.activeChat.messages.push(optimisticMsg);
    this.scrollToBottom();

    // Actual Delivery
    this.webSocketService.sendMessage(this.activeChatId, {
      id: tempId,
      text: text,
      mediaUrl: this.pendingMediaUrl || undefined,
      replyToMessageId: this.replyToMessage?.id,
      sender: this.currentUserId,
      createdAt: optimisticMsg.createdAt
    });

    this.pendingMediaUrl = null;
    this.replyToMessage = null;
  }



  isReadByOthers = (msg: ChatMessage): boolean => {
    if (msg.sender !== this.currentUserId) return false;
    return (msg.readBy && msg.readBy.length > 0) ? true : false;
  }

  getReplyPreview = (msgId: string): string => {
    const msg = this.findMessage(msgId);
    if (!msg) return 'Transmission lost...';
    if (msg.isDeleted) return 'Energy trace deleted';
    return msg.text ? (msg.text.length > 40 ? msg.text.slice(0, 40) + '...' : msg.text) : 'Media packet';
  }

  findMessage(id: string): ChatMessage | undefined {
    for (const session of this.chatSessions) {
      const msg = session.messages.find(m => m.id === id);
      if (msg) return msg;
    }
    return undefined;
  }

  // Interactivity Handlers
  onInputChange() {
    if (this.activeChatId) this.webSocketService.sendTyping(this.activeChatId);
  }

  toggleReaction(msg: ChatMessage, emoji: string) {
    if (!this.activeChatId) return;
    this.webSocketService.reactToMessage(this.activeChatId, msg.id, emoji);
  }

  hasUserReacted = (msg: ChatMessage, emoji: string): boolean => {
    return msg.reactions?.[emoji]?.includes(this.currentUserId || '') || false;
  }

  getReactionsKeys = (msg: ChatMessage): string[] => {
    return msg.reactions ? Object.keys(msg.reactions) : [];
  }

  onMessageContextMenu(event: MouseEvent, msg: ChatMessage) {
    event.preventDefault();
    if (msg.isDeleted) return;
    this.selectedMessage = msg;
    this.showContextMenu = true;
    this.contextMenuPos = { x: event.clientX, y: event.clientY };
  }

  @HostListener('document:click', ['$event'])
  closeMenus(event: MouseEvent) {
    // Context & Emoji pickers
    this.showContextMenu = false;
    this.showNewChatMenu = false;
    this.showNewSessionMenu = false;
    this.showEmojiPicker = false;

    // Smart Settings Closure
    if (this.showSettingsModal) {
      const clickedTrigger = this.settingsTrigger?.nativeElement.contains(event.target);
      const clickedPane = this.settingsPane?.nativeElement.contains(event.target);
      
      if (!clickedTrigger && !clickedPane) {
        this.showSettingsModal = false;
      }
    }
  }

  copyMessage(msg: ChatMessage) {
    navigator.clipboard.writeText(msg.text);
    this.snackBar.open('Neural data copied', 'Close', { duration: 1500 });
  }

  replyTo(msg: ChatMessage) {
    this.replyToMessage = msg;
    this.editingMessageId = null;
    setTimeout(() => this.chatInputRef.nativeElement.focus(), 50);
  }

  editMessage(msg: ChatMessage) {
    this.inputText = msg.text;
    this.editingMessageId = msg.id;
    this.replyToMessage = null;
    setTimeout(() => this.chatInputRef.nativeElement.focus(), 50);
  }

  deleteMessage(msgId: string) {
    if (this.activeChatId && confirm('Terminate this connection?')) {
      this.webSocketService.deleteMessage(this.activeChatId, msgId);
    }
  }

  cancelReply() { this.replyToMessage = null; }

  triggerFileInput() { this.fileInputRef.nativeElement.click(); }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        this.snackBar.open('Packet too large (10MB limit)', 'Close', { duration: 3000 });
        return;
      }
      this.compressAndSetMedia(file);
    }
  }

  compressAndSetMedia(file: File | Blob) {
    this.snackBar.open('Optimizing Neural Buffer...', 'Close', { duration: 800 });
    const reader = new FileReader();
    reader.onload = (e: any) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const max = 1200; 
        
        if (width > height && width > max) { height *= max / width; width = max; }
        else if (height > max) { width *= max / height; height = max; }
        
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        this.pendingMediaUrl = canvas.toDataURL('image/jpeg', 0.8); 
        this.snackBar.open('Neural Attachment Ready', 'Close', { duration: 1000 });
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  toggleEmojiPicker() { this.showEmojiPicker = !this.showEmojiPicker; }

  deleteActiveChat() {
    if (!this.activeChatId) return;
    
    const confirm = window.confirm('Are you sure you want to purge this dialogue? This action cannot be undone.');
    if (confirm) {
      this.apiService.deleteChatSession(this.activeChatId).subscribe({
        next: () => {
          this.chatSessions = this.chatSessions.filter(s => s.id !== this.activeChatId);
          this.activeChatId = '';
          this.activeChat = null;
          this.router.navigate(['/chat']);
        },
        error: (err) => {
          console.error('Failed to delete chat', err);
          alert('Network failure: Unable to purge dialogue. Please check your connection.');
        }
      });
    }
  }

  isAgentDraft = (msg: ChatMessage): boolean => {
    return !!(msg.text?.includes('**') || (msg.metadata && msg.metadata['type'] === 'agent_draft'));
  }

  formatMessageText = (text: string): string => {
    if (!text) return '';
    
    let html = text
      // Bold
      .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
      // Italics
      .replace(/\*(.*?)\*/g, '<i>$1</i>')
      // Inline Code
      .replace(/`(.*?)`/g, '<code>$1</code>')
      // Bullets (simple list)
      .replace(/^\s*-\s+(.*)$/gm, '<li>$1</li>');
    
    if (html.includes('<li>')) {
      html = `<ul>${html}</ul>`.replace(/<\/li>\s*<ul>/g, '</li>').replace(/<\/ul>\s*<li>/g, '<li>');
    }
    
    // Convert newlines to breaks
    return html.replace(/\n/g, '<br>');
  }

  addEmoji(emoji: string) {
    this.inputText += emoji;
    // Keep focus on input for seamless typing
    setTimeout(() => this.chatInputRef.nativeElement.focus(), 0);
  }

  // Helpers
  getParticipantNameFromChat(chat: ChatSession): string {
    const p = chat.participants.find(part => part.id !== this.currentUserId);
    if (!p) return chat.isGroup ? (chat.groupName || 'Resonance Group') : 'Saved Messages';
    return p.name || p.username || 'Neural Contact';
  }

  getParticipantPicFromChat(chat: ChatSession): string | null {
    if (chat.isGroup) return chat.groupAvatar || null;
    const p = chat.participants.find(part => part.id !== this.currentUserId);
    return p?.profilePicUrl || null;
  }

  isUserOnline(chat: ChatSession): boolean {
    if (chat.isGroup) return false;
    const p = chat.participants.find(part => part.id !== this.currentUserId);
    return p?.online || false;
  }

  getSenderColor(id: string): string {
    let hash = 0;
    for (let i = 0; i < id.length; i++) hash = id.charCodeAt(i) + ((hash << 5) - hash);
    return `hsl(${Math.abs(hash) % 360}, 65%, 45%)`;
  }

  getChatInitials(chat: ChatSession): string {
    const name = chat.isGroup ? chat.groupName : this.getParticipantNameFromChat(chat);
    return name ? name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : '??';
  }

  getChatTime(chat: ChatSession): string {
    const date = new Date(chat.updatedAt);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  summarizeChat(chat: ChatSession): string {
    if (chat.messages.length === 0) return 'Awaiting signal...';
    const last = chat.messages[chat.messages.length - 1];
    if (last.isDeleted) return 'Connection Terminated';
    const sender = last.sender === this.currentUserId ? 'You: ' : '';
    return sender + (last.text || 'Media packet');
  }

  getSenderName(msg: ChatMessage): string {
    if (!this.currentUserId) return 'Syncing...';
    if (msg.sender === this.currentUserId) return 'You';
    if (msg.senderName) return msg.senderName;
    if (msg.sender === 'ai') return msg.agentName || 'Neural AI';
    const p = this.activeChat?.participants.find(part => part.id === msg.sender);
    return p?.name || p?.username || 'Neural Contact';
  }

  setWallpaper(wp: 'neural' | 'core' | 'midnight' | 'cyber' | 'emerald') {
    this.activeWallpaper = wp;
    this.updateChatPreference('activeWallpaper', wp);
  }

  updateChatPreference(key: string, value: any, shouldSync = true) {
    this.chatPreferences[key] = value;
    this.pendingUpdates[key] = value;
    
    // Save to local cache immediately as authoritative source
    localStorage.setItem('kooper_chat_prefs_active', JSON.stringify(this.chatPreferences));
    
    this.applyChatStyles();
    
    // Optimistic Application state update
    this.authService.updateUserState({ chatPreferences: { ...this.chatPreferences } });

    if (shouldSync) {
      this.saveSubject.next(this.pendingUpdates);
    }
  }

  applyChatStyles() {
    const root = document.documentElement;
    root.style.setProperty('--neural-bubble-bg', this.chatPreferences.bubbleColor);
    root.style.setProperty('--neural-font-family', this.chatPreferences.fontFamily);
    root.style.setProperty('--neural-glass-opacity', this.chatPreferences.glassOpacity.toString());
    root.style.setProperty('--neural-friend-text-color', this.chatPreferences.friendTextColor || '#888888');
    root.style.setProperty('--neural-bubble-text-color', this.chatPreferences.bubbleTextColor || '#ffffff');
    root.style.setProperty('--neural-friend-bubble-bg', this.chatPreferences.friendBubbleColor || '#e2e8f0');
    
    // Font size mapping
    const sizeMap: any = { sm: '13px', md: '15px', lg: '18px' };
    root.style.setProperty('--neural-font-size', sizeMap[this.chatPreferences.fontSize] || '15px');
  }

  scrollToMessage(msgId: string) {
    const el = document.getElementById(`msg-${msgId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  trackByMsgId(index: number, msg: ChatMessage) { return msg.id; }

  // Modals
  openGroupModal() { this.showNewSessionMenu = !this.showNewSessionMenu; }
  closeGroupModal() { this.showNewSessionMenu = false; this.selectedFriendIds = []; this.groupName = ''; }
  openDirectChatModal() { this.showDirectChatModal = true; this.directChatSearch = ''; }
  closeDirectChatModal() { this.showDirectChatModal = false; this.selectedDirectChatUser = null; }
  openSettingsModal() { this.showSettingsModal = true; }
  closeSettingsModal() { this.showSettingsModal = false; }
  toggleSettingsPane(event: Event) {
    event.stopPropagation();
    this.showSettingsModal = !this.showSettingsModal;
  }

  onFriendSearch(query: string) {
    this.filteredFriends = this.friends.filter(f => 
      f.name.toLowerCase().includes(query.toLowerCase()) || 
      f.username.toLowerCase().includes(query.toLowerCase())
    );
  }

  toggleFriendSelection(id: string) {
    const idx = this.selectedFriendIds.indexOf(id);
    if (idx > -1) this.selectedFriendIds.splice(idx, 1);
    else this.selectedFriendIds.push(id);
  }

  selectDirectChatUser(user: Participant) {
    this.selectedDirectChatUser = user;
  }

  createGroupChat() {
    if (!this.groupName || this.selectedFriendIds.length === 0) return;
    this.apiService.createGroupChat({
      name: this.groupName,
      participantIds: [this.currentUserId, ...this.selectedFriendIds]
    }).subscribe(chat => {
      this.loadChatSessions();
      this.selectChat(chat.id);
      this.closeGroupModal();
    });
  }

  createDirectChat() {
    if (!this.selectedDirectChatUser) return;
    this.apiService.createDirectChat(this.selectedDirectChatUser.id).subscribe(chat => {
      this.loadChatSessions();
      this.selectChat(chat.id);
      this.closeDirectChatModal();
    });
  }

  // Media Elevation System
  onScroll(event: Event) {
    const el = event.target as HTMLElement;
    const scrollBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    this.showScrollBottom = scrollBottom > 300;
  }

  loadMoreMessages() {
    if (!this.activeChatId || !this.activeChat || !this.hasMore || this.isLoadingMore) return;
    
    this.isLoadingMore = true;
    const oldestMsg = this.activeChat.messages[0];
    const chatId = this.activeChatId;

    // Capture state for scroll anchoring
    const container = this.messagesContainer.nativeElement;
    const previousHeight = container.scrollHeight;
    const previousScrollTop = container.scrollTop;

    // Artificial delay for premium feel and smooth transition
    setTimeout(() => {
      this.historyService.getChatById(chatId, this.pageSize, oldestMsg?.createdAt).subscribe({
        next: (data) => {
          if (this.activeChatId !== chatId) return;
          
          const newMessages = data.messages || [];
          if (newMessages.length < this.pageSize) {
            this.hasMore = false;
          }

          if (newMessages.length > 0 && this.activeChat) {
            // Prepend messages
            this.activeChat.messages = [...newMessages, ...this.activeChat.messages];
            
            // Restore scroll position precisely after DOM reflects new messages
            requestAnimationFrame(() => {
              const newHeight = container.scrollHeight;
              container.scrollTop = (newHeight - previousHeight) + previousScrollTop;
              
              // Second pass to ensure layout settled
              setTimeout(() => {
                const finalHeight = container.scrollHeight;
                container.scrollTop = (finalHeight - previousHeight) + previousScrollTop;
                this.isLoadingMore = false;
              }, 50);
            });
          } else {
            this.hasMore = false;
            this.isLoadingMore = false;
          }
        },
        error: () => {
          this.isLoadingMore = false;
          this.snackBar.open('Neural link disrupted. Retry sync.', 'Close', { duration: 3000 });
        }
      });
    }, 600);
  }

  isPdf = (url: string | undefined): boolean => {
    if (!url) return false;
    return url.toLowerCase().includes('.pdf');
  }

  getFileName = (url: string | undefined): string => {
    if (!url) return 'Document';
    const parts = url.split('/');
    return parts[parts.length - 1].split('?')[0];
  }

  openPdf(url: string) { window.open(url, '_blank'); }

  openLightbox(url: string) {
    this.lightboxImage = url;
    this.showLightbox = true;
  }

  closeLightbox() {
    this.showLightbox = false;
    setTimeout(() => this.lightboxImage = null, 300);
  }

  scrollToBottom(smooth = true) {
    if (!this.messagesContainer) return;
    const el = this.messagesContainer.nativeElement;
    
    // Multiple attempts to ensure we catch the final height after image loads
    const performScroll = () => {
      el.scrollTo({
        top: el.scrollHeight + 1000, 
        behavior: smooth ? 'smooth' : 'auto'
      });
    };

    performScroll();
    setTimeout(performScroll, 50);
    setTimeout(performScroll, 150);
  }

  @HostListener('paste', ['$event'])
  onPaste(event: ClipboardEvent) {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) this.compressAndSetMedia(file);
        break;
      }
    }
  }

  // Helper Shuttles
  isImage = (url: string | null | undefined): boolean => { 
    if (!url) return false;
    return url.startsWith('data:image/') || /\.(jpg|jpeg|png|gif|webp)$/i.test(url); 
  }
  
  isVideo = (url: string | null | undefined): boolean => { 
    if (!url) return false;
    return url.startsWith('data:video/') || /\.(mp4|mov|webm)$/i.test(url); 
  }

  getSanitizedUrl = (url: string | null | undefined): any => {
    if (!url) return null;
    return this.sanitizer.bypassSecurityTrustUrl(url);
  }

  trackByChatId(index: number, chat: ChatSession) {
    return chat.id;
  }

  private markMessagesAsRead(chatId: string) {
    // Only proceed if window is focused and visible
    if (!document.hasFocus() || document.hidden) return;

    const chat = this.chatSessions.find((c) => c.id === chatId);
    if (!chat || !chat.messages) return;

    const unreadMessages = chat.messages.filter(m => 
      m.sender !== this.currentUserId && 
      (!m.readBy || !m.readBy.includes(this.currentUserId))
    );

    if (unreadMessages.length > 0) {
      console.log(`[Neural Sync] Marking ${unreadMessages.length} messages as read in ${chatId}`);
      unreadMessages.forEach(msg => {
        this.webSocketService.sendReadReceipt(chatId, msg.id);
        if (!msg.readBy) msg.readBy = [];
        if (!msg.readBy.includes(this.currentUserId)) {
          msg.readBy.push(this.currentUserId);
        }
      });
      // Optimistically clear the local badge for a snappier UI
      this.notificationService.decrementUnreadMessagesCount(unreadMessages.length);
      
      // Delay server sync slightly to allow read receipts to process
      setTimeout(() => this.notificationService.refreshUnreadCount(), 800);
      
      // Trigger UI refresh for the message list
      chat.messages = [...chat.messages];
    }
  }
}

