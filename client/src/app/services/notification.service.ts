import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, interval, of, Subject } from 'rxjs';
import { switchMap, tap, catchError, map } from 'rxjs/operators';
import { AuthService } from './auth.service';
import { WebSocketService } from './websocket.service';
import { HttpClient } from '@angular/common/http';

export interface AppNotification {
  id: string;
  type: 'friend_request' | 'message' | 'system';
  title: string;
  message: string;
  timestamp: Date;
  read: boolean;
  data?: any;
}

export interface ToastNotification {
  id: string;
  title: string;
  message: string;
  senderId?: string;
  avatar?: string;
  timestamp: Date;
}

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private notificationsSubject = new BehaviorSubject<AppNotification[]>([]);
  public notifications$ = this.notificationsSubject.asObservable();

  private unreadCountSubject = new BehaviorSubject<number>(0);
  public unreadCount$ = this.unreadCountSubject.asObservable(); // General notifications (Requests, etc.)

  private unreadMessagesCountSubject = new BehaviorSubject<number>(0);
  public unreadMessagesCount$ = this.unreadMessagesCountSubject.asObservable(); // Specific to Chat Messages

  private toastSubject = new Subject<ToastNotification>();
  public activeToast$ = this.toastSubject.asObservable();

  private chime = new Audio('https://assets.mixkit.co/active_storage/sfx/2358/2358-preview.mp3');

  // Track which chat the user is currently viewing — set by ChatPageComponent
  public activeChatId: string | null = null;

  constructor(
    private authService: AuthService,
    private wsService: WebSocketService
  ) {
    // Global WebSocket lifecycle — bind to auth session, not to any single page
    this.authService.user$.subscribe(user => {
      if (user && user.id && !user.id.startsWith('guest_')) {
        this.wsService.connect();
        this.syncUnreadMessagesCount();
      } else {
        this.wsService.disconnect();
        this.clearNotifications();
        this.unreadMessagesCountSubject.next(0);
      }
    });

    this.refreshNotifications();
    interval(60000).subscribe(() => this.refreshNotifications());

    // Support real-time message notifications globally
    this.wsService.onNewMessage().subscribe(event => {
      this.handleNewIncomingMessage(event);
    });

    // Support real-time badge resonance (multi-tab sync)
    this.wsService.onReadReceipt().subscribe(receipt => {
      // If WE are the ones who read the message (on another tab/device), sync our count
      if (receipt.userId === this.authService.getUserId()) {
        console.log('[NotificationSystem] Global resonance: Syncing unread count due to external read event.');
        this.refreshUnreadCount();
      }
    });

    // Request browser permission
    this.requestBrowserPermission();
  }

  private async requestBrowserPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  }

  private handleNewIncomingMessage(event: any) {
    const isMe = event.message.sender === this.authService.getUserId();
    if (isMe) return;

    // Skip notifications if the user is already viewing this chat
    if (this.activeChatId === event.chatId && !document.hidden) return;

    // Robust identity extraction
    const senderName = event.message.senderName || event.message.agentName || event.message.username || 'Neural Contact';
    const senderAvatar = event.message.senderAvatar || event.message.agentAvatar || '/images/transparent-logo.png';

    console.log(`[Real-time] Incoming Message from ${senderName} in chat ${event.chatId}`);

    // 1. Play premium chime
    if (this.chime) {
      this.chime.play().catch(() => console.warn('Audio playback inhibited by browser policy.'));
    }

    // 2. Trigger System Notification if minimized/hidden
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(senderName, {
          body: event.message.text,
          icon: senderAvatar
        });
      } catch (e) {
        console.warn('Failed to fire system notification:', e);
      }
    }

    // 3. Emit Toast for UI
    const toast: ToastNotification = {
      id: Math.random().toString(36).substr(2, 9),
      title: senderName,
      message: event.message.text,
      senderId: event.message.sender,
      avatar: senderAvatar,
      timestamp: new Date()
    };
    
    console.log(`[Notification Engine] Emitting Toast ID: ${toast.id} for message from ${senderName}`);
    this.toastSubject.next(toast);

    // 4. Add to persistent notifications list
    this.addNotification({
      type: 'message',
      title: senderName,
      message: event.message.text,
      data: event
    });

    // 5. Increment unread count
    this.unreadMessagesCountSubject.next(this.unreadMessagesCountSubject.value + 1);
  }

  refreshNotifications() {
    if (!this.authService.hasToken()) return;

    this.authService.listIncomingFriendRequests().pipe(
      map(requests => requests.map(req => ({
        id: req.id,
        type: 'friend_request' as const,
        title: 'New Friend Request',
        message: `${req.fromUser?.name || req.fromUser?.username || 'Someone'} wants to be your friend`,
        timestamp: new Date(req.createdAt),
        read: false,
        data: req
      }))),
      catchError(() => of([])),
      tap(newNotifications => {
        const current = this.notificationsSubject.value;
        const merged = [...newNotifications, ...current.filter(c => !newNotifications.find(n => n.id === c.id))];
        this.notificationsSubject.next(merged.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()));
        this.updateUnreadCount();
      })
    ).subscribe();
  }

  markAsRead(id: string) {
    const current = this.notificationsSubject.value;
    const index = current.findIndex(n => n.id === id);
    if (index !== -1) {
      current[index].read = true;
      this.notificationsSubject.next([...current]);
      this.updateUnreadCount();
    }
  }

  markAllAsRead() {
    const current = this.notificationsSubject.value.map(n => ({ ...n, read: true }));
    this.notificationsSubject.next(current);
    this.updateUnreadCount();
  }

  private updateUnreadCount() {
    const count = this.notificationsSubject.value.filter(n => !n.read).length;
    this.unreadCountSubject.next(count);
  }

  addNotification(notification: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) {
    const fullNotification: AppNotification = {
      ...notification,
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date(),
      read: false
    };
    const current = this.notificationsSubject.value;
    this.notificationsSubject.next([fullNotification, ...current]);
    this.updateUnreadCount();
  }

  private clearNotifications() {
    this.notificationsSubject.next([]);
    this.unreadCountSubject.next(0);
    this.unreadMessagesCountSubject.next(0);
  }

  syncUnreadMessagesCount() {
    this.authService.getUnreadMessageCount().subscribe({
      next: (count: any) => {
        console.log('[NotificationSystem] Synced unread messages:', count);
        this.unreadMessagesCountSubject.next(count);
      },
      error: (err: any) => console.error('[NotificationSystem] Sync failed:', err)
    });
  }

  refreshUnreadCount() {
    this.syncUnreadMessagesCount();
  }

  decrementUnreadMessagesCount(amount: number = 1) {
    const current = this.unreadMessagesCountSubject.value;
    const next = Math.max(0, current - amount);
    if (current !== next) {
      console.log(`[NotificationSystem] Optimistic decrement: ${current} -> ${next}`);
      this.unreadMessagesCountSubject.next(next);
    }
  }
}
