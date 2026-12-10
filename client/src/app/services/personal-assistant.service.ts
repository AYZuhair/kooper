import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, map, take, Subject, debounceTime, switchMap, of, from, combineLatest, shareReplay, auditTime } from 'rxjs';
import { ApiService } from './api.service';
import { AuthService, UserProfile } from './auth.service';
import { WebSocketService } from './websocket.service';
import { Router } from '@angular/router';
import { VisualSystemService } from './visual-system.service';
import { HttpClient } from '@angular/common/http';

export interface TaskPlan {
  actionDescription: string;
  steps: string[];
  agentId?: string;
  agentName?: string;
  friendId?: string;
  friendName?: string;
  friendPic?: string;
  messageContent?: string;
}

export interface AssistantMessage {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  timestamp: Date;
  action?: {
    type: 'use_agent' | 'message_friend' | 'navigate' | 'set_theme' | 'logout';
    targetId: string;
    targetName: string;
    payload?: any;
    status?: 'pending' | 'executing' | 'completed' | 'failed';
  };
  plan?: TaskPlan;
  isPlanning?: boolean;
  isWorking?: boolean;
}

export interface AssistantSession {
  id: string;
  title: string;
  messages: AssistantMessage[];
  lastUpdated: Date;
}

export interface AssistantSettings {
  pfp: string;
  background: string;
  themeColor: string;
  bgOpacity: number;
  name?: string;
  clearMode?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class PersonalAssistantService {
  private readonly SETTINGS_STORAGE_KEY = 'kooper_assistant_settings';
  private readonly SESSIONS_STORAGE_KEY = 'kooper_assistant_sessions';
  private readonly CURRENT_SESSION_KEY = 'kooper_assistant_current_session_id';
  
  private sessionsSubject = new BehaviorSubject<AssistantSession[]>([]);
  public sessions$ = this.sessionsSubject.asObservable();

  private currentSessionIdSubject = new BehaviorSubject<string | null>(null);
  public currentSessionId$ = this.currentSessionIdSubject.asObservable();

  public currentMessages$ = combineLatest([
    this.sessionsSubject,
    this.currentSessionIdSubject
  ]).pipe(
    auditTime(0), // Collapse synchronous updates (sessions + ID) into one emission
    map(([sessions, currentId]) => {
      const currentSession = sessions.find(s => s.id === currentId);
      return currentSession ? currentSession.messages : [];
    }),
    shareReplay(1)
  );

  private isOpenSubject = new BehaviorSubject<boolean>(false);
  public isOpen$ = this.isOpenSubject.asObservable();

  private isHistoryOpenSubject = new BehaviorSubject<boolean>(false);
  public isHistoryOpen$ = this.isHistoryOpenSubject.asObservable();

  private settingsSubject = new BehaviorSubject<AssistantSettings>({
    pfp: 'https://cdn-icons-png.flaticon.com/512/8649/8649595.png',
    background: 'rgba(255, 255, 255, 0.4)',
    themeColor: '#3b82f6',
    bgOpacity: 0.3,
    name: 'Kooper Co-pilot',
    clearMode: true
  });
  public settings$ = this.settingsSubject.asObservable();

  private userName = 'User';
  private syncSubject = new Subject<void>();
  private isSyncingFromCloud = false;

  constructor(
    private authService: AuthService,
    private apiService: ApiService,
    private visualSystem: VisualSystemService,
    private http: HttpClient,
    private webSocketService: WebSocketService,
    private router: Router
  ) {
    // CRITICAL: Restore from localStorage immediately on startup
    this.loadSettings();
    this.loadSessions();

    // Setup Debounced Silent Sync Protocol
    this.syncSubject.pipe(
      debounceTime(2000),
      switchMap(() => from(this.performActualSync()))
    ).subscribe();

    // Subscribe to user changes to sync from cloud
    this.authService.user$.subscribe(user => {
      if (user) {
        if (user.name) {
          this.userName = user.name.split(' ')[0];
        }
        if (!this.isSyncingFromCloud && !this.authService.isLoggedInAsGuest()) {
          this.syncFromCloud(user);
        }
      } else {
        this.userName = 'User';
        this.purgeAllData();
      }
    });

    // Also purge if explicitly entering guest mode
    this.authService.isGuest$.subscribe(isGuest => {
      if (isGuest) {
        this.purgeAllData();
      }
    });

    // If no sessions exist after local + cloud load, create the first one
    setTimeout(() => {
      if (this.sessionsSubject.value.length === 0) {
        this.createNewSession();
      }
    }, 1500);
  }

  private syncFromCloud(user: any) {
    if (!this.authService.isLoggedIn() || this.authService.isLoggedInAsGuest()) return;
    if (user.chatPreferences?.assistant) {
      const cloudData = user.chatPreferences.assistant;
      
      this.isSyncingFromCloud = true;
      
      // Restore Settings
      if (cloudData.settings) {
        this.settingsSubject.next(cloudData.settings);
      }

      // Restore Sessions (Advanced Recovery)
      if (cloudData.sessions && cloudData.sessions.length > 0) {
        const localSessions = this.sessionsSubject.value;
        const lastSync = Number(localStorage.getItem('kooper_last_sync') || 0);

        // Merge or replace: if cloud has data and is newer, prioritize it to fix "Amnesia"
        if (localSessions.length === 0 || cloudData.lastUpdated > lastSync) {
           this.sessionsSubject.next(cloudData.sessions);
           if (cloudData.currentSessionId) {
             this.currentSessionIdSubject.next(cloudData.currentSessionId);
           }
        }
      }
      
      this.isSyncingFromCloud = false;
    }
  }

  private async saveToCloud() {
    this.syncSubject.next();
  }

  private async performActualSync() {
    const user = this.authService.currentUser;
    if (!user || this.authService.isLoggedInAsGuest() || !this.authService.hasToken()) return;

    this.isSyncingFromCloud = true; // Mark as syncing to avoid loops

    const dataToSync = {
      settings: this.settingsSubject.value,
      sessions: this.sessionsSubject.value.slice(0, 20),
      currentSessionId: this.currentSessionIdSubject.value,
      lastUpdated: Date.now()
    };

    localStorage.setItem('kooper_last_sync', dataToSync.lastUpdated.toString());

    const updatedPreferences = {
      ...(user.chatPreferences || {}),
      assistant: dataToSync
    };

    return this.authService.updateProfile({ chatPreferences: updatedPreferences } as any).toPromise()
      .finally(() => {
        setTimeout(() => this.isSyncingFromCloud = false, 500); // Cooldown
      });
  }

  toggleHistory() {
    this.isHistoryOpenSubject.next(!this.isHistoryOpenSubject.value);
  }

  createNewSession() {
    const assistantName = this.settingsSubject.value.name || 'Kooper Co-pilot';
    const newSession: AssistantSession = {
      id: Date.now().toString(),
      title: 'New Conversation',
      messages: [
        {
          id: 'greeting-' + Date.now(),
          role: 'assistant',
          content: `Good afternoon, ${this.userName}. I am your ${assistantName}. How can I assist you with your workspace or connections today?`,
          timestamp: new Date()
        }
      ],
      lastUpdated: new Date()
    };

    const updatedSessions = [newSession, ...this.sessionsSubject.value];
    this.sessionsSubject.next(updatedSessions);
    this.currentSessionIdSubject.next(newSession.id);
    this.saveSessions();
    this.saveToCloud();
    this.isHistoryOpenSubject.next(false);
  }

  switchSession(sessionId: string) {
    this.currentSessionIdSubject.next(sessionId);
    localStorage.setItem(this.CURRENT_SESSION_KEY, sessionId);
    this.isHistoryOpenSubject.next(false);
  }

  deleteSession(sessionId: string) {
    const updated = this.sessionsSubject.value.filter(s => s.id !== sessionId);
    this.sessionsSubject.next(updated);
    
    if (this.currentSessionIdSubject.value === sessionId) {
      if (updated.length > 0) {
        this.currentSessionIdSubject.next(updated[0].id);
      } else {
        this.createNewSession();
      }
    }
    this.saveSessions();
    this.saveToCloud();
  }

  purgeAllData() {
    this.sessionsSubject.next([]);
    this.currentSessionIdSubject.next(null);
    localStorage.removeItem(this.SESSIONS_STORAGE_KEY);
    localStorage.removeItem(this.CURRENT_SESSION_KEY);
    localStorage.removeItem('kooper_last_sync');
    // We don't necessarily purge settings unless desired, but for max security:
    localStorage.removeItem(this.SETTINGS_STORAGE_KEY);
    
    // Create a fresh clean session after purge
    setTimeout(() => {
      if (this.sessionsSubject.value.length === 0) {
        this.createNewSession();
      }
    }, 100);
  }

  clearMemory() {
    this.purgeAllData();
  }

  toggle() {
    this.isOpenSubject.next(!this.isOpenSubject.value);
  }

  open() {
    this.isOpenSubject.next(true);
  }

  close() {
    this.isOpenSubject.next(false);
  }

  sendMessage(content: string) {
    const userMsg: AssistantMessage = {
      id: Date.now().toString(),
      role: 'user',
      content,
      timestamp: new Date()
    };
    
    this.addMessageToCurrentSession(userMsg);
    
    // Check if it's a complex autonomous task
    if (this.isComplexTask(content)) {
      this.generateTaskPlan(content);
    } else {
      this.processIntent(content);
    }
  }

  private isComplexTask(text: string): boolean {
    const complexKeywords = ['write', 'post', 'ask', 'tell', 'send to', 'then', 'after'];
    const lowerText = text.toLowerCase();
    return complexKeywords.some(key => lowerText.includes(key)) && lowerText.split(' ').length > 5;
  }

  private addMessageToCurrentSession(msg: AssistantMessage) {
    const sessions = this.sessionsSubject.value;
    const currentId = this.currentSessionIdSubject.value;
    const sessionIndex = sessions.findIndex(s => s.id === currentId);

    if (sessionIndex !== -1) {
      const updatedMessages = [...sessions[sessionIndex].messages, msg];
      const updatedSession = { 
        ...sessions[sessionIndex], 
        messages: updatedMessages,
        lastUpdated: new Date()
      };

      // Auto-title if it's the first user message
      if (msg.role === 'user' && updatedMessages.filter(m => m.role === 'user').length === 1) {
        updatedSession.title = msg.content.substring(0, 30) + (msg.content.length > 30 ? '...' : '');
      }

      const updatedSessions = [...sessions];
      updatedSessions[sessionIndex] = updatedSession;
      this.sessionsSubject.next(updatedSessions);
      this.saveSessions();
      this.saveToCloud();
    }
  }

  private generateTaskPlan(prompt: string) {
    const planningMsg: AssistantMessage = {
      id: 'planning-' + Date.now(),
      role: 'assistant',
      content: 'Analyzing your request and coordinating with neural network nodes...',
      timestamp: new Date(),
      isPlanning: true
    };
    
    this.addMessageToCurrentSession(planningMsg);

    // Fetch context first
    this.apiService.getAgents().pipe(take(1)).subscribe(agents => {
      this.apiService.getFriends().pipe(take(1)).subscribe((friends: any[]) => {
        const agentList = agents.map(a => `${a.name} (ID: ${a.id}, Desc: ${a.description})`).join('\n');
        const friendList = friends.map(f => `${f.name} (ID: ${f.id}, Username: ${f.username})`).join('\n');

        // Extract last 10 messages for context
        const session = this.sessionsSubject.value.find(s => s.id === this.currentSessionIdSubject.value);
        const history = (session?.messages || []).slice(-10).map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n');

        const systemPrompt = `You are the Kooper Co-pilot, a professional and highly competent personal assistant.
        
        AVAILABLE AGENTS (ONLY use these exact IDs, do NOT invent agent IDs):
        ${agentList || 'None available'}
        
        AVAILABLE FRIENDS (ONLY use these exact IDs, do NOT invent friend IDs):
        ${friendList || 'None available'}
        
        RULES (FOLLOW STRICTLY):
        1. MANDATORY: ALWAYS return a valid JSON object, nothing else.
        2. AGENT RULE: Only set "agentId" to a real ID from AVAILABLE AGENTS above. If the task does not match any listed agent (e.g. "write a post"), set "agentId" to null. Generate the content yourself in "messageContent" instead.
        3. FRIEND RULE: Only set "friendId" to a real ID from AVAILABLE FRIENDS. If no friend is mentioned or found, set "friendId" to null.
        4. CONTENT RULE: For creative writing tasks (posts, captions, messages), generate the actual content in the "messageContent" field directly. Do NOT rely on an agent unless one explicitly matches.
        5. FORMAT: The "steps" field MUST be an array of simple STRINGS, never objects.
        
        Return ONLY a JSON object:
        {
          "content": "Short explanation of your plan",
          "plan": {
            "actionDescription": "The total objective",
            "steps": ["Step 1 description", "Step 2 description"],
            "agentId": null,
            "agentName": null,
            "friendId": null,
            "friendName": null,
            "messageContent": "The actual content/message to send or share",
            "navigationPath": null
          }
        }
        
        New User Request: "${prompt}"`;

        this.apiService.generateContentViaGateway(systemPrompt, undefined, {
          agentId: 'assistant',
          agentName: 'Kooper Co-pilot',
          agentCategory: 'system'
        }).subscribe({
          next: (res) => {
            try {
              // Robust JSON extraction
              const jsonText = res.content.substring(res.content.indexOf('{'), res.content.lastIndexOf('}') + 1);
              const data = JSON.parse(jsonText);
              
              // Remove the "Planning..." message
              this.removeMessageFromCurrentSession(planningMsg.id);
              
              const finalMsg: AssistantMessage = {
                id: Date.now().toString(),
                role: 'assistant',
                content: data.content || `I've prepared a logic sequence to ${data.plan?.actionDescription || 'execute your request'}.`,
                plan: data.plan,
                timestamp: new Date()
              };
              
              // If we have generated content, highlight it
              if (data.plan?.messageContent) {
                finalMsg.content = `${finalMsg.content}\n\n[GEN_CONTENT]${data.plan.messageContent}[/GEN_CONTENT]`;
              }
              
              this.addMessageToCurrentSession(finalMsg);
            } catch (e) {
              this.removeMessageFromCurrentSession(planningMsg.id);
              // Fallback for failed JSON
              this.addSystemMessage("I've synchronized with the neural network, but the response was malformed. Please try rephrasing your command.");
            }
          },
          error: () => {
            this.removeMessageFromCurrentSession(planningMsg.id);
            this.addSystemMessage("Communication link unstable. Failed to generate task plan.");
          }
        });
      });
    });
  }

  private removeMessageFromCurrentSession(id: string) {
    const sessions = this.sessionsSubject.value;
    const currentId = this.currentSessionIdSubject.value;
    const sessionIndex = sessions.findIndex(s => s.id === currentId);

    if (sessionIndex !== -1) {
      const updatedMessages = sessions[sessionIndex].messages.filter(m => m.id !== id);
      const updatedSessions = [...sessions];
      updatedSessions[sessionIndex] = { ...sessions[sessionIndex], messages: updatedMessages };
      this.sessionsSubject.next(updatedSessions);
    }
  }

  executePlan(plan: TaskPlan) {
    this.addSystemMessage(`Initiating autonomous execution: ${plan.actionDescription}`);
    
    const executeSteps = async () => {
      let finalContent = plan.messageContent || plan.actionDescription;

      // 1. Invoke a REAL Agent (only if agentId is a non-empty string, never null/undefined)
      if (plan.agentId && typeof plan.agentId === 'string' && plan.agentId.trim() !== '' && plan.agentId !== 'null') {
        this.addSystemMessage(`Invoking ${plan.agentName || 'specialized'} content node...`);
        try {
          const agentPrompt = `You are a specialized AI agent called "${plan.agentName}". Complete this task and return ONLY the final output content, no explanation: ${plan.messageContent || plan.actionDescription}`;
          const result = await this.apiService.generateContentViaGateway(agentPrompt, undefined, {
            agentId: plan.agentId,
            agentName: plan.agentName || 'Agent',
            agentCategory: 'autonomous'
          }).toPromise().catch(() => null);
          if (result?.content) {
            finalContent = result.content;
          }
        } catch (e) {
          console.error('Agent Execution Error', e);
        }
      } else if (plan.messageContent) {
        // No agent needed — show the AI-generated content directly
        finalContent = plan.messageContent;
      }

      // Always display the final generated content
      if (finalContent && finalContent.trim()) {
        this.addSystemMessage(`Neural data processed.\n\n[GEN_CONTENT]${finalContent}[/GEN_CONTENT]`);
      }

      // 2. Share with Friend sequentially
      if (plan.friendId && typeof plan.friendId === 'string' && plan.friendId.trim() !== '' && plan.friendId !== 'null') {
        const workingMsgId = 'working-' + Date.now();
        this.addMessageToCurrentSession({
          id: workingMsgId,
          role: 'assistant',
          content: `Establishing resonance link to ${plan.friendName || 'contact'}...`,
          timestamp: new Date(),
          isWorking: true
        });
        
        try {
          await new Promise(resolve => setTimeout(resolve, 1200));
          
          const chat = await this.apiService.createDirectChat(plan.friendId).toPromise().catch(() => null);
          if (chat && chat.id) {
             const userId = this.authService.getUserId() || 'unknown';
             this.webSocketService.sendMessage(chat.id, {
               id: Date.now().toString(),
               sender: userId,
               text: finalContent,
               createdAt: new Date().toISOString()
             } as any);
             
             await new Promise(resolve => setTimeout(resolve, 600));
             this.removeMessageFromCurrentSession(workingMsgId);
             this.addSystemMessage(`✓ Task completed. Message sent to ${plan.friendName || 'your contact'} successfully.`);
          } else {
            this.removeMessageFromCurrentSession(workingMsgId);
            this.addSystemMessage(`Could not find or create a chat with ${plan.friendName || 'your contact'}. Please try messaging them directly.`);
          }
        } catch (e) {
          console.error('Autonomous sharing error', e);
          this.removeMessageFromCurrentSession(workingMsgId);
          this.addSystemMessage(`Neural connection failed. Could not dispatch message to ${plan.friendName || 'contact'}.`);
        }
      }

      // 3. Navigation
      if ((plan as any).navigationPath && (plan as any).navigationPath !== 'null') {
        this.addSystemMessage(`Rerouting to ${(plan as any).navigationPath}...`);
        this.router.navigate([(plan as any).navigationPath]);
      }

      // 4. Theme
      if ((plan as any).theme) {
        this.addSystemMessage(`Applying ${(plan as any).theme} protocol...`);
        this.visualSystem.applyTheme((plan as any).theme);
      }

      // If no specific action was taken (just a content gen task like "write a post")
      // the content was already shown above — mark complete
      if (!plan.friendId && !plan.agentId && !(plan as any).navigationPath) {
        this.addSystemMessage(`✓ Task complete.`);
      }
    };

    executeSteps().catch(err => {
      console.error('ExecutePlan fatal error:', err);
      this.addSystemMessage('An unexpected error occurred during task execution. Please try again.');
    });
  }

  private processIntent(text: string) {
    const lowerText = text.toLowerCase();
    
    // Conversational / FAQ Intent
    const conversationalResponse = this.getConversationalResponse(lowerText);
    if (conversationalResponse) {
      this.addSystemMessage(conversationalResponse);
      return;
    }

    // Check for friends
    this.apiService.getFriends().pipe(take(1)).subscribe((friends: any[]) => {
      const mentionedFriend = friends.find(f => 
        lowerText.includes(f.name.toLowerCase()) || 
        lowerText.includes(f.username.toLowerCase())
      );

      if (mentionedFriend) {
        this.addActionMessage(
          `Certainly. I can open a secure channel to ${mentionedFriend.name} for you. Would you like me to proceed?`,
          {
            type: 'message_friend',
            targetId: mentionedFriend.id,
            targetName: mentionedFriend.name,
            payload: text,
            status: 'pending'
          }
        );
        return;
      }

      // Check for agents
      this.apiService.getAgents().pipe(take(1)).subscribe(agents => {
        const mentionedAgent = agents.find(a => 
          lowerText.includes(a.name.toLowerCase())
        );

        if (mentionedAgent) {
          this.addActionMessage(
            `Understood. I've prepared a direct connection to the ${mentionedAgent.name} for you. Shall we initiate the session?`,
            {
              type: 'use_agent',
              targetId: mentionedAgent.id,
              targetName: mentionedAgent.name,
              payload: text,
              status: 'pending'
            }
          );
        } else {
          // Priority: Conversational Response Check (Fast)
          const fastResponse = this.getConversationalResponse(lowerText);
          if (fastResponse && lowerText.length < 20) { // Only for very short greetings
             this.addSystemMessage(fastResponse);
          } else {
             // Intelligent Fallback: Call AI for awareness
             this.generateAIResponse(text);
          }
        }
      });
    });
  }

  private generateAIResponse(prompt: string) {
    if (!this.authService.isLoggedIn()) {
      this.addSystemMessage("I can assist you better once you're logged in. Feel free to browse our platform or click 'Browse as Guest' to start a session!");
      return;
    }
    const session = this.sessionsSubject.value.find(s => s.id === this.currentSessionIdSubject.value);
    const history = (session?.messages || []).slice(-10).map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n');

    const systemPrompt = `You are the Kooper Co-pilot, a professional and highly competent personal assistant for a data-driven intelligence dashboard. 
    You are helpful, concise, and professional. 
    You assist the user (${this.userName}) with their workspace, agents, and social connections. 

    CONVERSATION HISTORY:
    ${history}

    Keep your responses short and professional. Use markdown for lists and bolding where appropriate.`;

    this.apiService.generateContentViaGateway(`${systemPrompt}\n\nUser: ${prompt}`, undefined, {
      agentId: 'assistant',
      agentName: 'Kooper Co-pilot',
      agentCategory: 'system'
    }).subscribe({
      next: (res) => {
        this.addSystemMessage(res.content);
      },
      error: (err) => {
        this.addSystemMessage("I'm sorry, I encountered a technical difficulty while processing your request. Please try again shortly.");
      }
    });
  }

  private getConversationalResponse(text: string): string | null {
    const responses: { [key: string]: string } = {
      'how are you': `I'm functioning at peak efficiency, ${this.userName}. Thank you for asking. How are your projects progressing today?`,
      'who are you': "I am your Kooper Co-pilot, a highly integrated virtual assistant designed to streamline your workspace and social interactions.",
      'what can you do': "I can help you coordinate with friends, deploy specialized AI agents, manage your workspace settings, and keep you updated on platform activity. Is there something specific you'd like to start with?",
      'what are agents': "Agents are specialized AI entities in Kooper that can help you with tasks like research, social media management, or content creation. You can find them in the 'Agents' tab.",
      'add friend': "You can expand your network by browsing the 'Discover' section or manually searching for usernames in the Friends panel.",
      'help': "I'm here to assist. You can ask me to 'Message [Friend Name]' or 'Start a session with [Agent Name]'. I can also answer general questions about the platform.",
      'thank': "You're very welcome. I'm always here to ensure your Kooper experience is as smooth as possible.",
      'bye': "Understood. I'll be here in the sidebar whenever you need technical or social coordination. Have a productive day!",
      'hello': "Good to see you again. Is there a specific task or contact I can help you with right now?",
      'hi': "Greetings. How can I assist you with your Kooper dashboard today?"
    };

    for (const key in responses) {
      if (text.includes(key)) {
        return responses[key];
      }
    }
    return null;
  }

  confirmAction(action: AssistantMessage['action']) {
    if (!action) return;
    action.status = 'executing';

    const complete = (msg?: string) => {
      action.status = 'completed';
      if (msg) this.addSystemMessage(msg);
    };

    if (action.type === 'use_agent') {
      this.router.navigate(['/chat'], { queryParams: { agentId: action.targetId } });
      complete(`Starting session with ${action.targetName}...`);
    } else if (action.type === 'message_friend') {
      this.apiService.createDirectChat(action.targetId).subscribe(chat => {
        this.router.navigate(['/chat', chat.id]);
        complete(`Opening chat with ${action.targetName}...`);
      });
    } else if (action.type === 'navigate') {
      this.router.navigate([action.targetId]);
      complete(`Taking you to ${action.targetName}...`);
    } else if (action.type === 'set_theme') {
      this.visualSystem.applyTheme(action.payload);
      complete(`Switched to ${action.targetName} mode.`);
    } else if (action.type === 'logout') {
      this.authService.logout();
      this.router.navigate(['/login']);
      complete("Signing you out securely...");
    }
  }

  private addSystemMessage(content: string) {
    const msg: AssistantMessage = {
      id: Date.now().toString(),
      role: 'assistant',
      content,
      timestamp: new Date()
    };
    this.addMessageToCurrentSession(msg);
  }

  private addActionMessage(content: string, action: AssistantMessage['action']) {
    const msg: AssistantMessage = {
      id: Date.now().toString(),
      role: 'assistant',
      content,
      timestamp: new Date(),
      action
    };
    this.addMessageToCurrentSession(msg);
  }

  updateSettings(newSettings: Partial<AssistantSettings>) {
    const current = this.settingsSubject.value;
    const updated = { ...current, ...newSettings };
    this.settingsSubject.next(updated);
    localStorage.setItem(this.SETTINGS_STORAGE_KEY, JSON.stringify(updated));
    this.saveToCloud();
  }

  private saveSessions() {
    localStorage.setItem(this.SESSIONS_STORAGE_KEY, JSON.stringify(this.sessionsSubject.value));
    if (this.currentSessionIdSubject.value) {
      localStorage.setItem(this.CURRENT_SESSION_KEY, this.currentSessionIdSubject.value);
    }
  }

  private loadSessions() {
    const saved = localStorage.getItem(this.SESSIONS_STORAGE_KEY);
    if (saved) {
      try {
        const sessions = JSON.parse(saved);
        this.sessionsSubject.next(sessions);
        
        const lastId = localStorage.getItem(this.CURRENT_SESSION_KEY);
        if (lastId && sessions.some((s: any) => s.id === lastId)) {
          this.currentSessionIdSubject.next(lastId);
        } else if (sessions.length > 0) {
          this.currentSessionIdSubject.next(sessions[0].id);
        }
      } catch (e) {
        console.error('Failed to parse assistant sessions', e);
      }
    }
  }

  private loadSettings() {
    const saved = localStorage.getItem(this.SETTINGS_STORAGE_KEY);
    if (saved) {
      try {
        this.settingsSubject.next(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse assistant settings', e);
      }
    }
  }
}
