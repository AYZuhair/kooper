import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService } from '../services/auth.service';
import { I18nService } from '../services/i18n.service';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';
import { debounceTime, distinctUntilChanged, switchMap, takeUntil } from 'rxjs/operators';
import { Subject, of } from 'rxjs';

@Component({
  selector: 'app-friends',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatButtonModule, MatSnackBarModule],
  animations: [
    trigger('staggerEntry', [
      transition(':enter', [
        query('.social-header, .social-switcher, .friends-grid, .requests-list, .search-container', [
          style({ opacity: 0, transform: 'translateY(16px)' }),
          stagger(60, [
            animate('500ms cubic-bezier(0.16, 1, 0.3, 1)', style({ opacity: 1, transform: 'translateY(0)' }))
          ])
        ], { optional: true })
      ])
    ]),
    trigger('cardReveal', [
      transition(':enter', [
        style({ opacity: 0, scale: 0.95, filter: 'blur(4px)' }),
        animate('400ms cubic-bezier(0.16, 1, 0.3, 1)', style({ opacity: 1, scale: 1, filter: 'blur(0)' }))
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
    <div class="social-executor-container" [@staggerEntry] [attr.dir]="i18n.dir" [attr.lang]="i18n.lang">
      
      <!-- HERO HEADER -->
      <section class="social-header">
        <div class="hero-header-row">
            <h1 class="hero-title">Nexus Social</h1>
            <div class="social-stats">
               <span>{{ friends.length }} FRIENDS</span>
               <div class="stat-dot"></div>
               <span>{{ incomingRequests.length }} REQUESTS</span>
            </div>
        </div>
        <p class="hero-subtitle">Manage your connections and synchronize intelligence sessions.</p>
      </section>

      <!-- NEXUS SWITCHER (SUB-NAV) -->
      <nav class="social-switcher liquid-glass-heavy">
         <div class="switcher-blob" [style.transform]="switcherTransform"></div>
         <button [class.active]="tab === 'friends'" (click)="setTab('friends')">
            <mat-icon>people</mat-icon>
            <span>Friends</span>
         </button>
         <button [class.active]="tab === 'incoming'" (click)="setTab('incoming')">
            <mat-icon>inbox</mat-icon>
            <span>Incoming</span>
            <div class="req-badge" *ngIf="incomingRequests.length > 0">{{ incomingRequests.length }}</div>
         </button>
         <button [class.active]="tab === 'outgoing'" (click)="setTab('outgoing')">
            <mat-icon>outbox</mat-icon>
            <span>Outgoing</span>
         </button>
         <button [class.active]="tab === 'add'" (click)="setTab('add')">
            <mat-icon>person_add</mat-icon>
            <span>Discovery</span>
         </button>
      </nav>

      <div class="social-main-content">
        
        <!-- FRIENDS TAB -->
        <div *ngIf="tab==='friends'" class="friends-grid-wrapper">
          <div class="friends-grid" *ngIf="loadingFriends">
            <div *ngFor="let i of [1,2,3,4]" class="sk-card" 
                 style="height: 200px; border-radius: 32px; padding: 24px; display: flex; flex-direction: column; align-items: center; gap: 12px;">
               <div class="sk-avatar" style="width: 72px; height: 72px;"></div>
               <div class="sk-line thick" style="width: 60%"></div>
               <div class="sk-line med"></div>
            </div>
          </div>
          
          <div class="list-controls" *ngIf="!loadingFriends && friends.length > 0">
             <div class="search-pill">
                <mat-icon>search</mat-icon>
                <input type="text" placeholder="Filter connections..." [(ngModel)]="localFilter" />
             </div>
             <button class="sort-toggle" (click)="toggleSort()">
                <mat-icon>{{ sortAsc ? 'vertical_align_bottom' : 'vertical_align_top' }}</mat-icon>
                {{ sortAsc ? 'A-Z' : 'Z-A' }}
             </button>
          </div>

          <div class="friends-grid" *ngIf="filteredFriends.length > 0">
            <div *ngFor="let friend of filteredFriends" class="social-card liquid-glass-heavy" @cardReveal (click)="openUserPopup(friend)">
              <div class="card-orb-wrapper">
                 <div class="card-orb">
                    <img *ngIf="friend.profilePicUrl" [src]="friend.profilePicUrl" alt="Profile" />
                    <mat-icon *ngIf="!friend.profilePicUrl">account_circle</mat-icon>
                 </div>
                 <div class="status-pulse" [class.online]="true"></div> <!-- Static online for now -->
              </div>
              
              <div class="card-info">
                 <h3 class="card-username">{{ '@' + friend.username }}</h3>
                 <p class="card-name">{{ friend.name }}</p>
              </div>

              <div class="card-actions">
                 <button class="action-btn chat" (click)="chatWith(friend.username); $event.stopPropagation();" title="Quick Chat">
                    <mat-icon>chat_bubble</mat-icon>
                 </button>
                 <button class="action-btn delete" (click)="onRemoveFriend(friend.username); $event.stopPropagation();" [disabled]="removingFriend === friend.username" title="Remove Connection">
                    <mat-icon>person_remove</mat-icon>
                 </button>
              </div>
            </div>
          </div>

          <div *ngIf="friends.length === 0 && !loadingFriends" class="nexus-empty-social">
            <div class="empty-icon-pulse">
               <mat-icon>group_off</mat-icon>
            </div>
            <h3>SOLITARY NODE</h3>
            <p>Your social graph is currently empty. Synchronize with others to begin sharing intelligence.</p>
            <button class="nexus-hero-btn" (click)="setTab('add')">DISCOVER USERS</button>
          </div>
        </div>

        <!-- REQUESTS TABS (Incoming/Outgoing Unified Style) -->
        <div *ngIf="tab==='incoming'" class="requests-list-wrapper">
          <div class="requests-grid" *ngIf="incomingRequests.length > 0">
            <div *ngFor="let req of incomingRequests" class="request-card liquid-glass-heavy" @cardReveal>
              <div class="card-orb small">
                 <img *ngIf="req.from.profilePicUrl" [src]="req.from.profilePicUrl" alt="Profile" />
                 <mat-icon *ngIf="!req.from.profilePicUrl">account_circle</mat-icon>
              </div>
              <div class="card-info">
                 <h4 class="card-username">{{ '@' + req.from.username }}</h4>
                 <p class="card-name">{{ req.from.name }}</p>
              </div>
              <div class="request-actions">
                 <button class="nexus-btn accept" (click)="respondToRequest(req.id, true)" [disabled]="respondingRequest === req.id">
                    <mat-icon>check</mat-icon>
                    ACCEPT
                 </button>
                 <button class="nexus-btn-ghost decline" (click)="respondToRequest(req.id, false)" [disabled]="respondingRequest === req.id">
                    <mat-icon>close</mat-icon>
                 </button>
              </div>
            </div>
          </div>
          <div *ngIf="incomingRequests.length === 0" class="nexus-empty-social small">
             <mat-icon>inbox</mat-icon>
             <p>No incoming neural links found.</p>
          </div>
        </div>

        <div *ngIf="tab==='outgoing'" class="requests-list-wrapper">
          <div class="requests-grid" *ngIf="outgoingRequests.length > 0">
            <div *ngFor="let req of outgoingRequests" class="request-card liquid-glass-heavy" @cardReveal>
              <div class="card-orb small">
                 <img *ngIf="req.to.profilePicUrl" [src]="req.to.profilePicUrl" alt="Profile" />
                 <mat-icon *ngIf="!req.to.profilePicUrl">account_circle</mat-icon>
              </div>
              <div class="card-info">
                 <h4 class="card-username">{{ '@' + req.to.username }}</h4>
                 <p class="card-name">{{ req.to.name }}</p>
              </div>
              <div class="request-actions">
                 <div class="pending-badge">PENDING</div>
                 <button class="nexus-btn-ghost decline" (click)="cancelRequest(req.id)" [disabled]="cancellingRequest === req.id">
                    <mat-icon>close</mat-icon>
                 </button>
              </div>
            </div>
          </div>
          <div *ngIf="outgoingRequests.length === 0" class="nexus-empty-social small">
             <mat-icon>outbox</mat-icon>
             <p>All outgoing links are synchronized or resolved.</p>
          </div>
        </div>

        <!-- SEARCH TAB -->
        <div *ngIf="tab==='add'" class="search-container-wrapper">
          <div class="search-nexus-card liquid-glass-heavy">
             <div class="search-header">
                <mat-icon>search</mat-icon>
                <div class="header-text">
                   <h3>USER DISCOVERY</h3>
                   <p>Scan the network for new nodes</p>
                </div>
             </div>
             
             <div class="search-bar-nexus">
                <input 
                   type="text" 
                   [(ngModel)]="searchUsername" 
                   name="searchUsername" 
                   placeholder="Enter username to scan..." 
                   (ngModelChange)="onSearchChange($event)" 
                   autocomplete="off" 
                   required 
                />
                <div class="search-glow"></div>
             </div>

             <div class="search-results-list custom-scrollbar" *ngIf="userResults.length > 0 && !selectedUser">
                <div *ngFor="let user of userResults" class="result-node" (click)="selectUser(user)" @cardReveal>
                   <div class="node-orb">
                      <img *ngIf="user.profilePicUrl" [src]="user.profilePicUrl" alt="Profile" />
                      <mat-icon *ngIf="!user.profilePicUrl">account_circle</mat-icon>
                   </div>
                   <div class="node-info">
                      <span class="node-username">{{ '@' + user.username }}</span>
                      <span class="node-name">{{ user.name }}</span>
                   </div>
                   <mat-icon class="node-arrow">chevron_right</mat-icon>
                </div>
             </div>

             <div class="selected-nexus-node" *ngIf="selectedUser" @cardReveal>
                <div class="node-orb-large">
                   <img *ngIf="selectedUser.profilePicUrl" [src]="selectedUser.profilePicUrl" alt="Profile" />
                   <mat-icon *ngIf="!selectedUser.profilePicUrl">account_circle</mat-icon>
                </div>
                <div class="node-details">
                   <h3>{{ selectedUser.name }}</h3>
                   <p>{{ '@' + selectedUser.username }}</p>
                </div>
                <div class="node-actions-nexus">
                   <button class="nexus-hero-btn" (click)="onSendRequest()" [disabled]="sendingRequest">
                      <mat-icon>person_add</mat-icon>
                      SEND LINK REQUEST
                   </button>
                   <button class="nexus-btn-ghost" (click)="clearSelectedUser()">CANCEL</button>
                </div>
             </div>
          </div>
        </div>

      </div>

      <!-- User Detail Overhaul Popup -->
      <div class="nexus-popup-overlay" *ngIf="showUserPopup" (click)="closeUserPopup()">
        <div class="nexus-user-card-premium liquid-glass-heavy" (click)="$event.stopPropagation()" @cardReveal>
          <div class="popup-top">
             <button class="popup-close" (click)="closeUserPopup()"><mat-icon>close</mat-icon></button>
          </div>
          <div class="popup-main">
             <div class="popup-orb-xl">
                <img *ngIf="popupUser?.profilePicUrl" [src]="popupUser.profilePicUrl" alt="Profile" />
                <mat-icon *ngIf="!popupUser?.profilePicUrl">account_circle</mat-icon>
                <div class="status-pulse-large online"></div>
             </div>
             <h2 class="popup-name">{{ popupUser?.name }}</h2>
             <div class="popup-handle">{{ '@' + popupUser?.username }}</div>
             
             <div class="popup-stats">
                <div class="stat-box">
                   <span class="val">84</span>
                   <span class="lab">NODES</span>
                </div>
                <div class="stat-box">
                   <span class="val">1.2k</span>
                   <span class="lab">SESSIONS</span>
                </div>
             </div>

             <div class="popup-actions-group">
                <button class="nexus-hero-btn wide" (click)="chatWith(popupUser?.username)">
                   <mat-icon>chat_bubble</mat-icon>
                   OPEN COMMUNICATION
                </button>
                <div class="secondary-actions">
                   <button class="action-sq"><mat-icon>share</mat-icon></button>
                   <button class="action-sq danger" (click)="onRemoveFriend(popupUser?.username); closeUserPopup();"><mat-icon>person_remove</mat-icon></button>
                </div>
             </div>
          </div>
        </div>
      </div>

    </div>
  `,
  styles: [`
    .social-executor-container {
      max-width: 1000px; margin: 0 auto; padding: 40px 24px 180px;
      display: flex; flex-direction: column; gap: 24px;
      min-height: 100vh;
    }

    /* Hero */
    .social-header { display: flex; flex-direction: column; gap: 4px; }
    .hero-header-row { display: flex; justify-content: space-between; align-items: flex-end; }
    .hero-title { font-size: 2.2rem; font-weight: 900; margin: 0; color: var(--content-primary); letter-spacing: -0.04em; }
    .social-stats { display: flex; align-items: center; gap: 12px; font-size: 0.7rem; font-weight: 900; color: var(--content-tertiary); letter-spacing: 0.1em; }
    .stat-dot { width: 4px; height: 4px; border-radius: 50%; background: var(--primary-blue); }
    .hero-subtitle { font-size: 1rem; color: var(--content-secondary); font-weight: 600; max-width: 500px; margin: 0; }

    /* Switcher Nav */
    .social-switcher {
      display: flex; padding: 5px; border-radius: 20px; position: relative; gap: 4px; width: fit-content;
      max-width: 100%; overflow-x: auto;
    }
    .switcher-blob {
      position: absolute; top: 5px; left: 5px; height: calc(100% - 10px); width: 120px;
      background: #3b82f6; border-radius: 16px; z-index: 1;
      box-shadow: 0 8px 16px rgba(59, 130, 246, 0.2);
      transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .social-switcher button {
      position: relative; z-index: 2; padding: 10px 16px; border-radius: 16px; border: none; background: none;
      color: var(--content-secondary); font-weight: 800; cursor: pointer; display: flex; align-items: center; gap: 6px;
      transition: color 0.3s; width: 120px; flex: 0 0 120px; justify-content: center; font-size: 0.8rem;
      white-space: nowrap; overflow: hidden;
    }
    .social-switcher button.active { color: var(--bg-surface); }
    .social-switcher button mat-icon { font-size: 18px; width: 18px; height: 18px; }
    
    .req-badge {
       position: absolute; top: 2px; right: 2px; background: #ef4444; color: white;
       font-size: 9px; padding: 1px 5px; border-radius: 8px; border: 2px solid white;
       font-weight: 950;
    }

    /* List Controls */
    .list-controls { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; gap: 16px; }
    .search-pill {
       flex: 1; background: var(--bg-surface-alt); padding: 8px 16px; border-radius: 999px;
       display: flex; align-items: center; gap: 12px; border: 1px solid var(--border-adaptive);
    }
    .search-pill input { border: none; background: none; outline: none; font-weight: 600; width: 100%; color: var(--content-primary); font-size: 0.9rem; }
    .search-pill mat-icon { color: var(--content-tertiary); font-size: 18px; width: 18px; height: 18px; }
    
    .sort-toggle {
       background: var(--bg-hover); border: none; color: var(--primary-blue);
       padding: 8px 16px; border-radius: 999px; font-weight: 800; cursor: pointer;
       display: flex; align-items: center; gap: 8px; font-size: 0.8rem;
    }

    /* Bento Grid */
    .friends-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 20px; }
    
    .social-card {
      padding: 24px; border-radius: 32px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 16px;
      cursor: pointer; transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1); position: relative;
      background: var(--bg-surface-alt); border: 1px solid var(--border-adaptive);
    }
    .social-card:hover { transform: translateY(-8px) scale(1.02); background: var(--bg-surface); border-color: var(--primary-blue); box-shadow: 0 20px 40px rgba(0,0,0,0.15); }

    .card-orb-wrapper { position: relative; margin-bottom: 4px; }
    .card-orb { width: 72px; height: 72px; border-radius: 50%; overflow: hidden; background: var(--liquid-gradient); border: 2px solid rgba(255,255,255,0.1); display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 16px rgba(0,0,0,0.1); }
    .card-orb img { width: 100%; height: 100%; object-fit: cover; transform: scale(1.05); }
    .card-orb mat-icon { font-size: 36px; width: 36px; height: 36px; color: var(--content-tertiary); }
    
    .status-pulse {
       position: absolute; bottom: 2px; right: 2px; width: 16px; height: 16px;
       border-radius: 50%; border: 3px solid var(--bg-surface-alt); background: #cbd5e1;
       z-index: 5;
    }
    .social-card:hover .status-pulse { border-color: var(--bg-surface); }
    .status-pulse.online { background: #10b981; box-shadow: 0 0 12px rgba(16, 185, 129, 0.5); }

    .card-info { flex: 1; display: flex; flex-direction: column; align-items: center; }
    .card-username { font-size: 0.95rem; font-weight: 800; margin: 0; color: var(--primary-blue); letter-spacing: -0.01em; }
    .card-name { font-size: 0.8rem; font-weight: 600; color: var(--content-secondary); margin: 2px 0 0; }

    .card-actions { display: flex; gap: 10px; margin-top: 8px; }
    
    .action-btn {
       width: 40px; height: 40px; border-radius: 14px; border: 1px solid var(--border-adaptive); cursor: pointer;
       display: flex; align-items: center; justify-content: center; transition: 0.3s;
       background: var(--bg-surface); color: var(--content-secondary);
    }
    .action-btn.chat { color: var(--primary-blue); }
    .action-btn.chat:hover { background: var(--primary-blue); color: white; border-color: var(--primary-blue); box-shadow: 0 8px 16px rgba(59, 130, 246, 0.2); }
    .action-btn.delete:hover { background: #ef4444; color: white; border-color: #ef4444; box-shadow: 0 8px 16px rgba(239, 68, 68, 0.2); }
    .action-btn:hover { transform: translateY(-3px); }

    /* Requests */
    .requests-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; width: 100%; }
    .request-card { padding: 16px 20px; border-radius: 20px; display: flex; align-items: center; gap: 16px; background: var(--bg-surface-alt); border: 1px solid var(--border-adaptive); }
    .card-orb.small { width: 44px; height: 44px; border-radius: 50%; }
    .request-actions { display: flex; align-items: center; gap: 8px; margin-left: auto; }
    
    .nexus-btn {
       background: #10b981; color: white; border: none; padding: 10px 20px; border-radius: 12px;
       font-weight: 800; font-size: 0.75rem; cursor: pointer; display: flex; align-items: center; gap: 8px;
       transition: 0.3s;
    }
    .nexus-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 16px rgba(16, 185, 129, 0.2); opacity: 0.9; }
    
    .nexus-btn-ghost {
       background: var(--bg-surface); color: var(--content-secondary); border: 1px solid var(--border-adaptive);
       width: 44px; height: 44px; border-radius: 14px; cursor: pointer; display: flex; align-items: center; justify-content: center;
       transition: 0.3s;
    }
    .nexus-btn-ghost:hover { background: #ef4444; color: white; border-color: #ef4444; transform: translateY(-2px); }
    
    .pending-badge { font-size: 0.65rem; font-weight: 900; color: var(--primary-blue); letter-spacing: 0.1em; background: rgba(59,130,246,0.1); padding: 6px 14px; border-radius: 999px; }

    /* Search Discovery */
    .search-nexus-card { padding: 32px; border-radius: 32px; max-width: 640px; margin: 0 auto; display: flex; flex-direction: column; gap: 24px; }
    .search-header { display: flex; align-items: center; gap: 16px; }
    .search-header mat-icon { font-size: 32px; width: 32px; height: 32px; color: var(--primary-blue); }
    .search-header h3 { margin: 0; font-size: 0.7rem; font-weight: 900; color: var(--primary-blue); letter-spacing: 0.15em; text-transform: uppercase; }
    .search-header p { margin: 2px 0 0; font-size: 1.1rem; font-weight: 600; color: var(--content-secondary); }

    .search-bar-nexus { position: relative; width: 100%; display: flex; }
    .search-bar-nexus input {
       width: 100%; box-sizing: border-box; background: var(--bg-surface-alt); border: 2px solid var(--border-adaptive); padding: 20px 24px;
       border-radius: 20px; font-size: 1.1rem; font-weight: 700; color: var(--content-primary); outline: none;
       transition: 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .search-bar-nexus input:focus { border-color: var(--primary-blue); background: var(--bg-surface); box-shadow: 0 20px 50px rgba(59, 130, 246, 0.12); }

    .search-results-list { max-height: 350px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding-right: 12px; }
    .result-node {
       padding: 16px 24px; border-radius: 24px; display: flex; align-items: center; gap: 20px;
       cursor: pointer; transition: 0.3s;
    }
    .result-node:hover { background: rgba(59, 130, 246, 0.08); transform: translateX(4px); }
    .node-orb { width: 48px; height: 48px; border-radius: 50%; overflow: hidden; background: var(--liquid-gradient); }
    .node-orb img { width: 100%; height: 100%; object-fit: cover; }
    .node-info { flex: 1; display: flex; flex-direction: column; }
    .node-username { font-weight: 800; color: var(--primary-blue); font-size: 1rem; }
    .node-name { font-size: 0.85rem; color: var(--content-secondary); font-weight: 600; }
    .node-arrow { color: var(--content-tertiary); opacity: 0; transform: translateX(-10px); transition: 0.3s; }
    .result-node:hover .node-arrow { opacity: 1; transform: translateX(0); }

    .selected-nexus-node { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 32px; padding: 40px 0; border-top: 1px solid var(--border-adaptive); }
    .node-orb-large { width: 112px; height: 112px; border-radius: 50%; overflow: hidden; border: 4px solid var(--bg-surface); box-shadow: 0 25px 50px rgba(0,0,0,0.15); }
    .node-orb-large img { width: 100%; height: 100%; object-fit: cover; }
    .node-actions-nexus { display: flex; gap: 16px; align-items: center; }
    
    .nexus-hero-btn {
       background: var(--content-primary); color: var(--bg-surface); border: none; padding: 18px 36px; border-radius: 18px;
       font-weight: 900; font-size: 1rem; cursor: pointer; display: flex; align-items: center; gap: 12px;
       transition: 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .nexus-hero-btn:hover:not(:disabled) { transform: translateY(-5px); box-shadow: 0 20px 40px rgba(0,0,0,0.2); opacity: 0.9; }
    .nexus-hero-btn.wide { width: 100%; justify-content: center; }

    /* Popup Premium - Orbital Refactor */
    .nexus-popup-overlay { 
      position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; 
      background: rgba(0,0,0,0.4); backdrop-filter: var(--blur-medium); 
      -webkit-backdrop-filter: var(--blur-medium); 
      display: flex; align-items: center; justify-content: center; z-index: 3000; 
      animation: fadeInOverlay 0.5s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes fadeInOverlay { from { opacity: 0; backdrop-filter: blur(0); } to { opacity: 1; backdrop-filter: var(--blur-medium); } }

    .nexus-user-card-premium { 
      padding: 56px; border-radius: 48px; min-width: 460px; text-align: center; 
      position: relative; overflow: hidden; 
      background: var(--bg-surface-alt); 
      border: 1px solid var(--border-adaptive);
      box-shadow: 0 40px 100px rgba(0,0,0,0.4), 0 0 0 1px var(--border-glass), 0 0 80px var(--border-glass); 
      backdrop-filter: var(--blur-heavy);
      -webkit-backdrop-filter: var(--blur-heavy);
    }
    .popup-top { position: absolute; top: 32px; right: 32px; }
    .popup-close { background: none; border: none; color: var(--content-tertiary); cursor: pointer; transition: 0.3s; }
    .popup-close:hover { color: var(--primary-blue); transform: rotate(90deg) scale(1.2); }
    
    .popup-orb-xl { 
      width: 140px; height: 140px; border-radius: 50%; margin: 0 auto 36px; 
      position: relative; 
      border: 1px solid rgba(255, 255, 255, 0.15);
      background: var(--liquid-gradient);
      box-shadow: 0 20px 40px rgba(0,0,0,0.3), inset 0 0 20px rgba(255, 255, 255, 0.1);
      display: flex; align-items: center; justify-content: center;
      overflow: hidden;
    }
    .popup-orb-xl img { 
       width: 100%; height: 100%; object-fit: cover; 
       transform: scale(1.05); /* Neural Focus Zoom */
       transition: transform 0.6s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .popup-orb-xl:hover img { transform: scale(1.15); }

    .status-pulse-large { 
       position: absolute; bottom: 4px; right: 4px; width: 28px; height: 28px; 
       border-radius: 50%; border: 4px solid var(--bg-surface-alt); 
       background: var(--content-tertiary); z-index: 10; 
       transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .status-pulse-large.online { 
       background: #10b981; 
       box-shadow: 0 0 15px rgba(16, 185, 129, 0.6), 0 0 30px rgba(16, 185, 129, 0.2); 
    }
    
    .popup-name { font-size: 2.8rem; font-weight: 900; margin: 0; color: var(--content-primary); letter-spacing: -0.04em; line-height: 1.1; }
    .popup-handle { font-size: 1.3rem; color: var(--primary-blue); font-weight: 800; margin-top: 8px; opacity: 0.9; }
    
    .popup-stats { 
       display: flex; justify-content: center; gap: 48px; margin: 44px 0; 
       padding: 24px; background: var(--bg-hover); 
       border-radius: 32px; border: 1px solid var(--border-adaptive); 
       box-shadow: inset 0 0 20px rgba(0,0,0,0.1);
    }
    .stat-box { display: flex; flex-direction: column; gap: 6px; }
    .stat-box .val { font-size: 1.8rem; font-weight: 950; color: var(--content-primary); letter-spacing: -0.02em; }
    .stat-box .lab { font-size: 0.75rem; font-weight: 900; color: var(--content-tertiary); letter-spacing: 0.2em; text-transform: uppercase; }

    .popup-actions-group { display: flex; flex-direction: column; gap: 12px; }
    .secondary-actions { display: flex; gap: 12px; }
    .action-sq {
       flex: 1; height: 56px; border-radius: 16px; background: var(--bg-hover); border: none; color: var(--content-secondary);
       display: flex; align-items: center; justify-content: center; cursor: pointer; transition: 0.2s;
    }
    .action-sq:hover { background: var(--bg-surface); color: var(--primary-blue); transform: translateY(-2px); }
    .action-sq.danger:hover { background: #ef4444; color: white; }

    .nexus-empty-social { padding: 80px 40px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 24px; opacity: 0.8; }
    .nexus-empty-social.small { padding: 40px 20px; gap: 12px; font-weight: 800; }
    .nexus-empty-social h3 { font-size: 1.5rem; font-weight: 900; margin: 0; letter-spacing: 0.1em; color: var(--primary-blue); }
    .nexus-empty-social p { max-width: 350px; line-height: 1.5; color: var(--content-secondary); font-weight: 600; margin: 0; }

    /* Custom Scrollbar */
    .custom-scrollbar::-webkit-scrollbar { width: 6px; }
    .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
    .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.1); border-radius: 10px; }
    body.dark .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); }
  `]
})
export class FriendsComponent implements OnInit, OnDestroy {
  tab: 'friends' | 'incoming' | 'outgoing' | 'add' = 'friends';
  friends: any[] = [];
  loadingFriends = false;
  removingFriend: string | null = null;

  incomingRequests: any[] = [];
  loadingIncoming = false;
  respondingRequest: string | null = null;

  outgoingRequests: any[] = [];
  loadingOutgoing = false;
  cancellingRequest: string | null = null;

  searchUsername = '';
  userResults: any[] = [];
  searchSubject = new Subject<string>();
  selectedUser: any = null;
  sendingRequest = false;
  
  localFilter = '';
  sortAsc = true;

  showUserPopup = false;
  popupUser: any = null;
  
  searching = false;
  
  private destroy$ = new Subject<void>();

  constructor(
    private auth: AuthService,
    private router: Router,
    private snackBar: MatSnackBar,
    public i18n: I18nService
  ) {
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap((q) => {
        if (q.length >= 1) {
          return this.auth.searchUsers(q).pipe(
            switchMap(users => {
              this.searching = false;
              return of(users);
            })
          );
        }
        this.searching = false;
        return of([]);
      }),
      takeUntil(this.destroy$)
    ).subscribe(users => this.userResults = users);
  }

  ngOnInit() {
    this.loadAllData();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadAllData() {
    this.loadFriends();
    this.loadIncoming();
    this.loadOutgoing();
  }

  get filteredFriends() {
    let list = [...this.friends];
    if (this.localFilter) {
      const q = this.localFilter.toLowerCase();
      list = list.filter(f => f.username.toLowerCase().includes(q) || f.name.toLowerCase().includes(q));
    }
    list.sort((a, b) => {
      const res = a.username.localeCompare(b.username);
      return this.sortAsc ? res : -res;
    });
    return list;
  }

  get switcherTransform() {
    const indices = { 'friends': 0, 'incoming': 1, 'outgoing': 2, 'add': 3 };
    return `translateX(${indices[this.tab] * 124}px)`;
  }

  setTab(tab: any) {
    this.tab = tab;
    this.clearSearch();
  }

  toggleSort() {
    this.sortAsc = !this.sortAsc;
  }

  loadFriends() {
    this.loadingFriends = true;
    this.auth.listFriends().pipe(takeUntil(this.destroy$)).subscribe({
      next: (friends) => {
        this.friends = friends;
        this.loadingFriends = false;
      },
      error: () => this.loadingFriends = false
    });
  }

  loadIncoming() {
    this.loadingIncoming = true;
    this.auth.listIncomingFriendRequests().pipe(takeUntil(this.destroy$)).subscribe({
      next: (reqs) => {
        this.incomingRequests = reqs;
        this.loadingIncoming = false;
      },
      error: () => this.loadingIncoming = false
    });
  }

  loadOutgoing() {
    this.loadingOutgoing = true;
    this.auth.listOutgoingFriendRequests().pipe(takeUntil(this.destroy$)).subscribe({
      next: (reqs) => {
        this.outgoingRequests = reqs;
        this.loadingOutgoing = false;
      },
      error: () => this.loadingOutgoing = false
    });
  }

  onRemoveFriend(username: string) {
    this.removingFriend = username;
    this.auth.removeFriend(username).subscribe({
      next: () => {
        this.removingFriend = null;
        this.loadFriends();
        this.snackBar.open(`Neural link to @${username} severed.`, 'Close', { duration: 3000 });
      },
      error: () => {
        this.removingFriend = null;
        this.snackBar.open('Severance failed. Re-sync required.', 'Close', { duration: 3000 });
      }
    });
  }

  respondToRequest(requestId: string, accept: boolean) {
    this.respondingRequest = requestId;
    this.auth.respondToFriendRequest(requestId, accept).subscribe({
      next: () => {
        this.respondingRequest = null;
        this.loadIncoming();
        this.loadFriends();
        this.snackBar.open(accept ? 'Neural link established.' : 'Link request declined.', 'Close', { duration: 3000 });
      },
      error: () => this.respondingRequest = null
    });
  }

  cancelRequest(requestId: string) {
    this.cancellingRequest = requestId;
    this.auth.cancelFriendRequest(requestId).subscribe({
      next: () => {
        this.cancellingRequest = null;
        this.loadOutgoing();
        this.snackBar.open('Outgoing request recalled.', 'Close', { duration: 3000 });
      },
      error: () => this.cancellingRequest = null
    });
  }

  onSearchChange(val: string) {
    this.selectedUser = null;
    if (val.length >= 1) this.searching = true;
    else this.searching = false;
    this.searchSubject.next(val);
  }

  selectUser(user: any) {
    this.selectedUser = user;
    this.userResults = [];
    this.searchUsername = user.username;
  }

  clearSelectedUser() {
    this.selectedUser = null;
    this.searchUsername = '';
    this.userResults = [];
  }

  clearSearch() {
    this.clearSelectedUser();
  }

  onSendRequest() {
    if (!this.selectedUser) return;
    this.sendingRequest = true;
    this.auth.sendFriendRequest(this.selectedUser.username).subscribe({
      next: () => {
        this.sendingRequest = false;
        this.snackBar.open(`Link request sent to @${this.selectedUser.username}.`, 'Close', { duration: 3000 });
        this.clearSelectedUser();
        this.loadOutgoing();
        this.tab = 'outgoing';
      },
      error: (err) => {
        this.sendingRequest = false;
        this.snackBar.open(err?.error?.message || 'Link transmission failed.', 'Close', { duration: 3000 });
      }
    });
  }

  chatWith(username: string) {
    this.router.navigate(['/chat'], { queryParams: { user: username } });
  }

  openUserPopup(user: any) {
    this.popupUser = user;
    this.showUserPopup = true;
  }

  closeUserPopup() {
    this.showUserPopup = false;
    this.popupUser = null;
  }
}