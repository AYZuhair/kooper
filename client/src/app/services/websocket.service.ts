import { Injectable } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { AuthService } from './auth.service';

export interface ChatMessage {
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
  status?: 'pending' | 'sent' | 'read';
}

export interface NewMessageEvent {
  chatId: string;
  message: ChatMessage;
}

@Injectable({
  providedIn: 'root'
})
export class WebSocketService {
  private socket: Socket | null = null;
  private connected = new BehaviorSubject<boolean>(false);
  private currentChatId: string | null = null;

  // Persistent Subjects — survive across connect/disconnect cycles
  private newMessage$ = new Subject<NewMessageEvent>();
  private typing$ = new Subject<{ chatId: string; userId: string }>();
  private readReceipt$ = new Subject<{ chatId: string; messageId: string; userId: string }>();
  private messageEdited$ = new Subject<{ chatId: string; messageId: string; content: string; editHistory: any[] }>();
  private messageDeleted$ = new Subject<{ chatId: string; messageId: string }>();
  private messageReacted$ = new Subject<{ chatId: string; messageId: string; reactions: any }>();
  private userStatusChanged$ = new Subject<{ userId: string; online: boolean }>();
  
  private messageQueue: { chatId: string; message: ChatMessage }[] = [];
  private readonly QUEUE_KEY = 'kooper_message_queue';

  constructor(private authService: AuthService) {
    this.loadQueue();
  }

  private loadQueue() {
    const saved = localStorage.getItem(this.QUEUE_KEY);
    if (saved) {
      try {
        this.messageQueue = JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse message queue');
      }
    }
  }

  private saveQueue() {
    localStorage.setItem(this.QUEUE_KEY, JSON.stringify(this.messageQueue));
  }

  private flushQueue() {
    if (!this.socket?.connected || this.messageQueue.length === 0) return;
    
    console.log(`Flushing ${this.messageQueue.length} queued messages...`);
    const token = this.authService.getToken();
    if (!token) return;

    this.messageQueue.forEach(item => {
      this.socket?.emit('sendMessage', { 
        chatId: item.chatId, 
        message: item.message, 
        token 
      });
    });

    this.messageQueue = [];
    this.saveQueue();
  }

  connect(): void {
    if (this.socket?.connected) {
      return;
    }

    const token = this.authService.getToken();
    if (!token) return;

    const serverIp = process.env['NG_APP_SERVER_IP'] || 'localhost';
    const isProd = 
      serverIp.includes('onrender.com') || 
      serverIp.includes('netlify.app') || 
      (typeof window !== 'undefined' && window.location.hostname.includes('netlify.app'));

    const socketUrl = isProd 
      ? `https://${serverIp.replace('https://', '').replace(/:[0-9]+$/, '')}` 
      : `http://${serverIp}:3003`; // Direct link to Auth Service for performance
    this.socket = io(socketUrl, {
      auth: { token },
      transports: ['websocket']
    });

    this.socket.on('connect', () => {
      console.log('WebSocket connected');
      this.connected.next(true);
      this.flushQueue();
    });

    this.socket.on('disconnect', () => {
      console.log('WebSocket disconnected');
      this.connected.next(false);
    });

    this.socket.on('error', (error) => {
      console.error('WebSocket error:', error);
    });

    this.socket.on('joinedChatRoom', (data) => {
      console.log('Joined chat room:', data.chatId);
    });

    // Attach all event listeners to pipe into persistent Subjects
    this.socket.on('newMessage', (data: NewMessageEvent) => {
      this.newMessage$.next(data);
    });

    this.socket.on('typing', (data: { chatId: string; userId: string }) => {
      this.typing$.next(data);
    });

    this.socket.on('readReceipt', (data: { chatId: string; messageId: string; userId: string }) => {
      this.readReceipt$.next(data);
    });

    this.socket.on('messageEdited', (data: any) => {
      this.messageEdited$.next(data);
    });

    this.socket.on('messageDeleted', (data: any) => {
      this.messageDeleted$.next(data);
    });

    this.socket.on('messageReacted', (data: any) => {
      this.messageReacted$.next(data);
    });

    this.socket.on('userStatusChanged', (data: { userId: string; online: boolean }) => {
      this.userStatusChanged$.next(data);
    });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.connected.next(false);
      this.currentChatId = null;
    }
  }

  joinChatRoom(chatId: string): void {
    if (!this.socket?.connected) {
      console.error('WebSocket not connected');
      return;
    }

    const token = this.authService.getToken();
    if (!token) {
      console.error('No auth token available');
      return;
    }

    this.socket.emit('joinChatRoom', { chatId, token });
    this.currentChatId = chatId;
  }

  leaveChatRoom(chatId: string): void {
    if (!this.socket?.connected) {
      return;
    }

    this.socket.emit('leaveChatRoom', { chatId });
    if (this.currentChatId === chatId) {
      this.currentChatId = null;
    }
  }

  sendMessage(chatId: string, message: ChatMessage): void {
    const token = this.authService.getToken();
    const userId = this.authService.getUserId();
    const msgWithSender = { ...message, sender: userId || 'unknown' };

    if (!this.socket?.connected) {
      console.warn('WebSocket not connected. Queuing message.');
      msgWithSender.status = 'pending';
      this.messageQueue.push({ chatId, message: msgWithSender });
      this.saveQueue();
      return;
    }

    if (!token) {
      console.error('No auth token available');
      return;
    }

    this.socket.emit('sendMessage', { chatId, message: msgWithSender, token });
  }

  // --- Persistent Observable accessors (safe to subscribe before socket connects) ---

  onNewMessage(): Observable<NewMessageEvent> {
    return this.newMessage$.asObservable();
  }

  onConnectionStatus(): Observable<boolean> {
    return this.connected.asObservable();
  }

  onConnect(): Observable<void> {
    return new Observable(observer => {
      if (this.socket?.connected) {
        observer.next();
        observer.complete();
        return;
      }
      const sub = this.connected.subscribe(status => {
        if (status) {
          observer.next();
          observer.complete();
          sub.unsubscribe();
        }
      });
      return () => sub.unsubscribe();
    });
  }

  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  joinMultipleChatRooms(chatIds: string[]): void {
    if (!this.socket?.connected) {
      console.error('WebSocket not connected');
      return;
    }
    const token = this.authService.getToken();
    if (!token) {
      console.error('No auth token available');
      return;
    }
    for (const chatId of chatIds) {
      this.socket.emit('joinChatRoom', { chatId, token });
    }
  }

  // Real-time typing indicator
  sendTyping(chatId: string) {
    if (!this.socket?.connected) return;
    const token = this.authService.getToken();
    if (!token) return;
    this.socket.emit('typing', { chatId, token });
  }

  onTyping(): Observable<{ chatId: string; userId: string }> {
    return this.typing$.asObservable();
  }

  // Real-time read receipts
  sendReadReceipt(chatId: string, messageId: string) {
    if (!this.socket?.connected) return;
    const token = this.authService.getToken();
    if (!token) return;
    this.socket.emit('readReceipt', { chatId, messageId, token });
  }

  onReadReceipt(): Observable<{ chatId: string; messageId: string; userId: string }> {
    return this.readReceipt$.asObservable();
  }

  // Real-time edits
  editMessage(chatId: string, messageId: string, content: string) {
    if (!this.socket?.connected) return;
    const token = this.authService.getToken();
    if (!token) return;
    this.socket.emit('editMessage', { chatId, messageId, content, token });
  }

  onMessageEdited(): Observable<{ chatId: string; messageId: string; content: string; editHistory: any[] }> {
    return this.messageEdited$.asObservable();
  }

  // Real-time deletions
  deleteMessage(chatId: string, messageId: string) {
    if (!this.socket?.connected) return;
    const token = this.authService.getToken();
    if (!token) return;
    this.socket.emit('deleteMessage', { chatId, messageId, token });
  }

  onMessageDeleted(): Observable<{ chatId: string; messageId: string }> {
    return this.messageDeleted$.asObservable();
  }

  // Real-time reactions
  reactToMessage(chatId: string, messageId: string, emoji: string) {
    if (!this.socket?.connected) return;
    const token = this.authService.getToken();
    if (!token) return;
    this.socket.emit('reactToMessage', { chatId, messageId, emoji, token });
  }

  onMessageReacted(): Observable<{ chatId: string; messageId: string; reactions: any }> {
    return this.messageReacted$.asObservable();
  }

  onUserStatusChanged(): Observable<{ userId: string; online: boolean }> {
    return this.userStatusChanged$.asObservable();
  }
}