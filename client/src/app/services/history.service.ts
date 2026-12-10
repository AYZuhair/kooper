import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { shareReplay } from 'rxjs/operators';
import { AuthService } from './auth.service';

export interface AgentHistory {
  id: string;
  agentId: string;
  agentName: string;
  agentCategory: string;
  input: any;
  output: string;
  createdAt: string;
  updatedAt: string;
}

export interface Participant {
  id: string;
  username: string;
  name: string;
  profilePicUrl?: string;
  isAdmin?: boolean;
}

export interface ChatSession {
  id: string;
  agentIds: string[];
  agentNames: string[];
  messages: any[];
  participants: Participant[];
  isGroup: boolean;
  groupName?: string;
  groupAvatar?: string;
  createdAt: string;
  updatedAt: string;
}

@Injectable({ providedIn: 'root' })
export class HistoryService {
  private readonly serverIp = process.env['NG_APP_SERVER_IP'] || 'localhost';
  private readonly isProd = 
    this.serverIp.includes('onrender.com') || 
    this.serverIp.includes('netlify.app') || 
    (typeof window !== 'undefined' && window.location.hostname.includes('netlify.app'));

  private readonly baseUrl = this.isProd 
    ? `https://${this.serverIp.replace('https://', '').replace(/:[0-9]+$/, '')}` 
    : `http://${this.serverIp}:3000`; // Unified Gateway URL in development

  private apiUrl = `${this.baseUrl}/api/auth/history`;
  private chatApiUrl = `${this.baseUrl}/api/auth/chats`;

  private historyCache$?: Observable<AgentHistory[]>;
  private chatsCache$?: Observable<ChatSession[]>;
  private sessionCache = new Map<string, ChatSession>();

  constructor(private http: HttpClient, private auth: AuthService) {
    // Zero-Leak Hardening: Purge caches whenever user changes or logs out
    this.auth.user$.subscribe(user => {
      if (!user || user.id.startsWith('guest_')) {
        this.clearLocalCache();
      }
    });
  }

  private clearLocalCache() {
    console.log('[Security] Purging HistoryService caches...');
    this.historyCache$ = undefined;
    this.chatsCache$ = undefined;
    this.sessionCache.clear();
  }

  getHistory(): Observable<AgentHistory[]> {
    if (!this.historyCache$) {
      this.historyCache$ = this.http.get<AgentHistory[]>(this.apiUrl, { headers: this.auth.getAuthHeaders() }).pipe(shareReplay(1));
    }
    return this.historyCache$;
  }

  getHistoryById(id: string): Observable<AgentHistory> {
    return this.http.get<AgentHistory>(`${this.apiUrl}/${id}`, { headers: this.auth.getAuthHeaders() });
  }

  createHistory(data: Partial<AgentHistory>): Observable<AgentHistory> {
    return this.http.post<AgentHistory>(this.apiUrl, data, { headers: this.auth.getAuthHeaders() });
  }

  updateHistory(id: string, data: Partial<AgentHistory>): Observable<AgentHistory> {
    return this.http.put<AgentHistory>(`${this.apiUrl}/${id}`, data, { headers: this.auth.getAuthHeaders() });
  }

  deleteHistory(id: string): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`${this.apiUrl}/${id}`, { headers: this.auth.getAuthHeaders() });
  }

  clearAllHistory(): Observable<{ deleted: number }> {
    return this.http.delete<{ deleted: number }>(this.apiUrl, { headers: this.auth.getAuthHeaders() });
  }

  getChats(): Observable<ChatSession[]> {
    if (!this.chatsCache$) {
      this.chatsCache$ = this.http.get<ChatSession[]>(this.chatApiUrl, { headers: this.auth.getAuthHeaders() }).pipe(
        shareReplay(1)
      );
      this.chatsCache$.subscribe(sessions => {
        sessions.forEach(s => this.sessionCache.set(s.id, s));
      });
    }
    return this.chatsCache$;
  }

  getChatById(id: string, limit?: number, before?: string): Observable<ChatSession> {
    // Return cached session if we have it and no specific limit/before is requested
    const cached = this.sessionCache.get(id);
    
    // If we're fetching a specific chunk, don't return the full cache as-is
    if (cached && !limit && !before) {
      return of(cached); 
    }
    
    // Build URL with parameters
    let url = `${this.chatApiUrl}/${id}`;
    const params = [];
    if (limit) params.push(`limit=${limit}`);
    if (before) params.push(`before=${encodeURIComponent(before || '')}`);
    if (params.length > 0) url += `?${params.join('&')}`;

    const request$ = this.http.get<ChatSession>(url, { headers: this.auth.getAuthHeaders() }).pipe(
      shareReplay(1)
    );

    // Only update the main cache if we fetched the 'initial' chunk (no 'before' param)
    if (!before) {
      request$.subscribe(session => this.sessionCache.set(id, session));
    }
    
    return request$;
  }

  createChat(data: Partial<ChatSession>): Observable<ChatSession> {
    return this.http.post<ChatSession>(this.chatApiUrl, data, { headers: this.auth.getAuthHeaders() });
  }

  updateChat(id: string, data: Partial<ChatSession>): Observable<ChatSession> {
    return this.http.put<ChatSession>(`${this.chatApiUrl}/${id}`, data, { headers: this.auth.getAuthHeaders() });
  }

  deleteChat(id: string): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`${this.chatApiUrl}/${id}`, { headers: this.auth.getAuthHeaders() });
  }

  clearAllChats(): Observable<{ deleted: number }> {
    return this.http.delete<{ deleted: number }>(this.chatApiUrl, { headers: this.auth.getAuthHeaders() });
  }
}
 