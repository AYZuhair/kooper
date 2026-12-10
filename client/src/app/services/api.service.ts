import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { shareReplay } from 'rxjs/operators';
import { Agent } from 'shared-interfaces';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private readonly serverIp = process.env['NG_APP_SERVER_IP'] || 'localhost';
  
  // Robust production detection (checks for common production domains)
  private readonly isProd = 
    this.serverIp.includes('onrender.com') || 
    this.serverIp.includes('netlify.app') || 
    (typeof window !== 'undefined' && window.location.hostname.includes('netlify.app'));

  private readonly apiUrl = this.isProd 
    ? `https://${this.serverIp.replace('https://', '').replace(/:[0-9]+$/, '')}` 
    : `http://${this.serverIp}:3000`; // Unified Gateway URL in development  
  private readonly agentServiceUrl = this.apiUrl;
  private readonly generationServiceUrl = this.apiUrl;

  constructor(private http: HttpClient, private authService: AuthService) {
    // Zero-Leak Hardening: Clear agent caches on logout/guest switch
    this.authService.user$.subscribe(user => {
      if (!user || user.id.startsWith('guest_')) {
        this.agentsCache$ = undefined;
      }
    });
  }

  private agentsCache$?: Observable<Agent[]>;

  // Agent Service endpoints
  getAgents(search?: string, category?: string): Observable<Agent[]> {
    if (!search && !category && this.agentsCache$) {
      return this.agentsCache$;
    }

    let url = `${this.agentServiceUrl}/api/agents`;
    const params: string[] = [];
    
    if (search) {
      params.push(`search=${encodeURIComponent(search)}`);
    }
    
    if (category) {
      params.push(`category=${encodeURIComponent(category)}`);
    }
    
    if (params.length > 0) {
      url += `?${params.join('&')}`;
    }
    
    const request$ = this.http.get<Agent[]>(url, { headers: this.authService.getAuthHeaders() });

    // Cache the base list (no filters) for everyone to share
    if (!search && !category) {
      this.agentsCache$ = request$.pipe(shareReplay(1));
      return this.agentsCache$;
    }

    return request$;
  }

  getAgentById(id: string): Observable<Agent> {
    return this.http.get<Agent>(`${this.agentServiceUrl}/api/agents/${id}`, { headers: this.authService.getAuthHeaders() });
  }

  // Generation Service endpoints
  generateContent(prompt: string): Observable<{ content: string }> {
    return this.http.post<{ content: string }>(`${this.generationServiceUrl}/api/generate`, { prompt }, { headers: this.authService.getAuthHeaders() });
  }

  // Generation via API Gateway
  generateContentViaGateway(prompt: string, history?: { role: string, content: string }[], agentContext?: { agentId: string, agentName: string, agentCategory?: string }): Observable<{ content: string }> {
    const body: any = history ? { prompt, history } : { prompt };
    if (agentContext) {
      body.agentId = agentContext.agentId;
      body.agentName = agentContext.agentName;
      body.agentCategory = agentContext.agentCategory;
    }
    return this.http.post<{ content: string }>(`${this.apiUrl}/api/generate`, body, { headers: this.authService.getAuthHeaders() });
  }

  getMyTokenUsage(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/api/auth/usage/me`, { headers: this.authService.getAuthHeaders() });
  }


  searchUsers(query: string) {
    return this.http.get<any[]>(`${this.apiUrl}/api/auth/users/search?username=${encodeURIComponent(query)}`, { headers: this.authService.getAuthHeaders() });
  }

  createGroupChat(data: any) {
    const requestBody: any = {
      participantIds: data.participantIds,
      agentIds: data.agentIds,
      agentNames: data.agentNames || [],
      groupName: data.name,
      groupAvatar: data.avatarUrl,
    };
    
    // Only include messages if provided
    if (data.messages && data.messages.length > 0) {
      requestBody.messages = data.messages;
    }
    
    return this.http.post<any>(`${this.apiUrl}/api/auth/chats`, requestBody, { headers: this.authService.getAuthHeaders() });
  }

  inviteToGroupChat(chatId: string, friendId: string) {
    return this.http.post<any>(`${this.apiUrl}/api/auth/chats/${chatId}/invite`, { friendId }, { headers: this.authService.getAuthHeaders() });
  }

  leaveGroupChat(chatId: string) {
    // Remove self from group
    const userId = this.authService.getUserId();
    return this.http.post<any>(`${this.apiUrl}/api/auth/chats/${chatId}/remove`, { targetId: userId }, { headers: this.authService.getAuthHeaders() });
  }

  promoteToAdmin(chatId: string, targetId: string) {
    return this.http.post<any>(`${this.apiUrl}/api/auth/chats/${chatId}/promote`, { targetId }, { headers: this.authService.getAuthHeaders() });
  }

  demoteAdmin(chatId: string, targetId: string) {
    return this.http.post<any>(`${this.apiUrl}/api/auth/chats/${chatId}/demote`, { targetId }, { headers: this.authService.getAuthHeaders() });
  }

  updateGroupSettings(chatId: string, data: { groupName?: string; groupAvatar?: string }) {
    return this.http.put<any>(`${this.apiUrl}/api/auth/chats/${chatId}`, data, { headers: this.authService.getAuthHeaders() });
  }

  removeFromGroupChat(chatId: string, targetId: string) {
    return this.http.post<any>(`${this.apiUrl}/api/auth/chats/${chatId}/remove`, { targetId }, { headers: this.authService.getAuthHeaders() });
  }

  pinMessage(chatId: string, messageId: string) {
    return this.http.patch(`/api/auth/chats/${chatId}/messages/${messageId}/pin`, {});
  }

  deleteMessage(chatId: string, messageId: string) {
    return this.http.delete(`/api/auth/chats/${chatId}/messages/${messageId}`);
  }

  updateMessageReactions(messageId: string, reactions: { [emoji: string]: string[] }) {
    return this.http.patch(`/api/auth/messages/${messageId}/reactions`, { reactions });
  }

  createDirectChat(targetUserId: string) {
    const userId = this.authService.getUserId();
    const requestBody = {
      participantIds: [userId, targetUserId],
      isGroup: false,
    };
    return this.http.post<any>(`${this.apiUrl}/api/auth/chats`, requestBody, { headers: this.authService.getAuthHeaders() });
  }

  getChatSessions(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/api/auth/chats`, { headers: this.authService.getAuthHeaders() });
  }

  getChatSessionById(id: string, limit?: number, before?: string): Observable<any> {
    let url = `${this.apiUrl}/api/auth/chats/${id}`;
    const params = [];
    if (limit) params.push(`limit=${limit}`);
    if (before) params.push(`before=${encodeURIComponent(before)}`);
    if (params.length > 0) url += `?${params.join('&')}`;
    
    return this.http.get<any>(url, { headers: this.authService.getAuthHeaders() });
  }

  // Add stubs for missing methods:
  togglePinChat(chatId: string) { return of({}); }
  toggleMuteChat(chatId: string) { return of({}); }
  toggleArchiveChat(chatId: string) { return of({}); }
  updateChatSettings(chatId: string, settings: any) { return of({}); }
  deleteChatSession(chatId: string) {
    return this.http.delete<any>(`${this.apiUrl}/api/auth/chats/${chatId}`, { headers: this.authService.getAuthHeaders() });
  }
  deleteGroupChat(chatId: string) { return this.deleteChatSession(chatId); }

  // Add this method to fetch friends from AuthService
  getFriends() {
    return this.authService.listFriends();
  }
} 