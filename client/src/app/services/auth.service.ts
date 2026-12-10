import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, BehaviorSubject, of, tap, switchMap, map } from 'rxjs';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  username: string;
  role?: string;
  phone?: string;
  theme?: string;
  profilePicUrl?: string;
  language?: string;
  timezone?: string;
  datetimeFormat?: string;
  fontSize?: string;
  uiScaling?: string;
  colorBlindMode?: boolean;
  uiIntensity?: 'auto' | 'performance' | 'polish';
  notifications?: {
    email?: boolean;
    push?: boolean;
    newsletter?: boolean;
  };
  twoFactorEnabled?: boolean;
  lastLoginAt?: string;
  createdAt?: string;
  updatedAt?: string;
  emailVerified?: boolean;
  chatPreferences?: any;
}

export interface AuthResponse {
  access_token: string;
  user: UserProfile;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly serverIp = process.env['NG_APP_SERVER_IP'] || 'localhost';

  // Robust production detection (checks for common production domains)
  private readonly isProd =
    this.serverIp.includes('onrender.com') ||
    this.serverIp.includes('netlify.app') ||
    (typeof window !== 'undefined' && window.location.hostname.includes('netlify.app'));

  private readonly apiUrl = (this.isProd
    ? `https://${this.serverIp.replace('https://', '').replace(/:[0-9]+$/, '')}`
    : `http://${this.serverIp}:3000`) + '/api/auth'; // via API gateway  
  private tokenKey = 'jwt_token';
  private userSubject = new BehaviorSubject<UserProfile | null>(null);
  public user$ = this.userSubject.asObservable();
  private isGuestSubject = new BehaviorSubject<boolean>(false);
  public isGuest$ = this.isGuestSubject.asObservable();
  
  private guestUsageSubject = new BehaviorSubject<number>(0);
  public guestUsage$ = this.guestUsageSubject.asObservable();
  private readonly GUEST_USAGE_KEY = 'kooper_guest_syncs';
  private lastUpdateToken = 0;

  constructor(private http: HttpClient) {
    const token = this.getToken();
    const cachedUser = localStorage.getItem('cached_user');

    if (cachedUser) {
      try {
        const user = JSON.parse(cachedUser);
        this.userSubject.next(user);
      } catch (e) {
        console.warn('Failed to parse cached user');
      }
    }

    if (token) {
      this.getProfile().subscribe({
        next: (user) => {
          this.userSubject.next(user);
        },
        error: () => this.logout(),
      });
    }
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/login`, { email, password })
      .pipe(
        tap((res) => {
          if (res.access_token) {
            this.setToken(res.access_token);
            localStorage.removeItem(this.GUEST_USAGE_KEY); // Clear guest limit on real login
          } else {
            this.removeToken();
          }
        }),
        switchMap((res) => {
          if (!res.access_token) {
            // Not verified, no token. Emit user info from login response but don't call getProfile.
            this.userSubject.next(res.user);
            return new Observable<AuthResponse>(sub => {
              sub.next(res);
              sub.complete();
            });
          }
          return this.getProfile().pipe(
            tap((user) => {
              localStorage.setItem('cached_user', JSON.stringify(user));
              this.userSubject.next(user);
            }),
            map((user) => ({ access_token: res.access_token, user }))
          );
        })
      );
  }

  register(
    name: string,
    email: string,
    password: string,
    phone?: string,
    username?: string
  ): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/register`, {
        name,
        email,
        password,
        phone,
        username,
      })
      .pipe(
        tap((res) => {
          this.isGuestSubject.next(false); // Clear guest state if registering
          localStorage.removeItem(this.GUEST_USAGE_KEY); // Clear guest limit on real reg
          this.setToken(res.access_token);
          this.userSubject.next(res.user);
        })
      );
  }

  loginAsGuest() {
    // Clear ALL previous local data before starting guest session
    this.clearAllLocalData();
    
    // Check if there was existing guest usage in the session
    const existingUsage = parseInt(localStorage.getItem(this.GUEST_USAGE_KEY) || '0', 10);
    this.guestUsageSubject.next(existingUsage);

    this.isGuestSubject.next(true);
    const guestUser: UserProfile = {
      id: 'guest_' + Math.random().toString(36).substr(2, 9),
      name: 'Guest User',
      username: 'guest',
      email: 'guest@kooper.ai',
      emailVerified: true,
      theme: 'light'
    };
    this.userSubject.next(guestUser);
    localStorage.setItem('cached_user', JSON.stringify(guestUser));
    return true;
  }

  getGuestUsage(): number {
    return this.guestUsageSubject.value;
  }

  incrementGuestUsage(): number {
    if (!this.isGuestSubject.value) return 0;
    const newUsage = this.guestUsageSubject.value + 1;
    this.guestUsageSubject.next(newUsage);
    localStorage.setItem(this.GUEST_USAGE_KEY, newUsage.toString());
    return newUsage;
  }

  getProfile(): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${this.apiUrl}/profile`, {
      headers: this.getAuthHeaders(),
    });
  }

  updateProfile(data: {
    name?: string;
    password?: string;
    currentPassword?: string;
    theme?: string;
    phone?: string;
    profilePicUrl?: string;
    language?: string;
    timezone?: string;
    datetimeFormat?: string;
    fontSize?: string;
    colorBlindMode?: boolean;
    notifications?: {
      email?: boolean;
      push?: boolean;
      newsletter?: boolean;
    };
    twoFactorEnabled?: boolean;
    chatPreferences?: any;
    uiScaling?: string;
    uiIntensity?: 'auto' | 'performance' | 'polish';
  }): Observable<UserProfile> {
    // Support local persistence for Guest users
    if (this.isLoggedInAsGuest()) {
      const currentGuest = this.userSubject.value;
      if (currentGuest) {
        const updatedGuest = { ...currentGuest, ...data };
        this.userSubject.next(updatedGuest);
        localStorage.setItem('cached_user', JSON.stringify(updatedGuest));
        if (data.theme) {
          localStorage.setItem('theme', data.theme);
        }
        if (data.fontSize) localStorage.setItem('fontSize', data.fontSize);
        if (data.uiScaling) localStorage.setItem('uiScaling', data.uiScaling);
        if (data.language) localStorage.setItem('lang', data.language);
      }
      return of(this.userSubject.value as UserProfile);
    }
    
    const currentToken = ++this.lastUpdateToken;

    return this.http
      .put<AuthResponse>(`${this.apiUrl}/profile`, data, {
        headers: this.getAuthHeaders(),
      })
      .pipe(
        tap((res) => {
          // Only commit this update if it's the latest request issued.
          // This prevents out-of-order network responses from causing rollbacks.
          if (currentToken !== this.lastUpdateToken) return;
          
          const user = res.user;
          localStorage.setItem('cached_user', JSON.stringify(user));
          this.userSubject.next(user);
        }),
        map(res => res.user)
      );
  }

  updateUserState(data: Partial<UserProfile>) {
    const current = this.userSubject.value;
    if (current) {
      const updated = { ...current, ...data };
      this.userSubject.next(updated);
      localStorage.setItem('cached_user', JSON.stringify(updated));
    }
  }

  getUnreadMessageCount(): Observable<number> {
    const token = this.getToken();
    if (!token) return of(0);
    const headers = new HttpHeaders({ Authorization: `Bearer ${token}` });
    return this.http.get<number>(`${this.apiUrl}/unread-message-count`, { headers });
  }

  logout() {
    this.clearAllLocalData();
    this.removeToken();
    this.isGuestSubject.next(false);
    this.userSubject.next(null);
  }

  private clearAllLocalData() {
    // Thorough sweep of all application-specific keys
    // We intentionally KEEP the GUEST_USAGE_KEY so they can't bypass the limit by refreshing or logging out/in as guest.
    // It will only be cleared upon actual legitimate login/registration.
    const keysToKeep = ['theme', 'language', 'kooper_assistant_settings', 'kooper_node_pos', this.GUEST_USAGE_KEY]; // Preserve UI vibes and Assistant positioning
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && !keysToKeep.includes(key)) {
        localStorage.removeItem(key);
      }
    }
  }

  isLoggedIn(): boolean {
    return !!this.getToken() || this.isGuestSubject.value;
  }

  hasToken(): boolean {
    return !!this.getToken();
  }

  isLoggedInAsGuest(): boolean {
    return this.isGuestSubject.value;
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  setToken(token: string) {
    localStorage.setItem(this.tokenKey, token);
  }

  removeToken() {
    localStorage.removeItem(this.tokenKey);
  }

  getAuthHeaders(): HttpHeaders {
    const token = this.getToken();
    return token
      ? new HttpHeaders({ Authorization: `Bearer ${token}` })
      : new HttpHeaders();
  }



  loginWithGoogle(idToken: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/google`, { idToken })
      .pipe(
        tap((res) => {
          if (res.access_token) {
            this.setToken(res.access_token);
          } else {
            this.removeToken();
          }
        }),
        switchMap((res) => {
          if (!res.access_token) {
            this.userSubject.next(res.user);
            return new Observable<AuthResponse>(sub => {
              sub.next(res);
              sub.complete();
            });
          }
          return this.getProfile().pipe(
            tap((user) => {
              localStorage.setItem('cached_user', JSON.stringify(user));
              this.userSubject.next(user);
            }),
            map((user) => ({ access_token: res.access_token, user }))
          );
        })
      );
  }

  linkGoogleAccount(idToken: string): Observable<UserProfile> {
    return this.http
      .post<UserProfile>(
        `${this.apiUrl}/link-google`,
        { idToken },
        { headers: this.getAuthHeaders() }
      )
      .pipe(
        tap((user) => {
          this.userSubject.next(user);
        })
      );
  }

  logoutAllDevices(): Observable<{ loggedOut: boolean }> {
    return this.http.post<{ loggedOut: boolean }>(
      `${this.apiUrl}/logout-all`,
      {},
      { headers: this.getAuthHeaders() }
    );
  }

  deleteAccount(): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`${this.apiUrl}/me`, {
      headers: this.getAuthHeaders(),
    });
  }

  resendVerificationEmail(email: string): Observable<{ sent: boolean; message: string }> {
    return this.http.post<{ sent: boolean; message: string }>(
      `${this.apiUrl}/resend-verification`,
      { email }
    );
  }

  verifyEmail(token: string): Observable<{ verified: boolean; message: string }> {
    return this.http.get<{ verified: boolean; message: string }>(
      `${this.apiUrl}/verify-email?token=${encodeURIComponent(token)}`
    );
  }

  addFriend(username: string) {
    return this.http.post<{ success: boolean }>(`${this.apiUrl}/friends/add`, { username }, { headers: this.getAuthHeaders() });
  }

  removeFriend(username: string) {
    return this.http.post<{ success: boolean }>(`${this.apiUrl}/friends/remove`, { username }, { headers: this.getAuthHeaders() });
  }

  listFriends() {
    return this.http.get<any[]>(`${this.apiUrl}/friends`, { headers: this.getAuthHeaders() });
  }

  sendFriendRequest(username: string) {
    return this.http.post<{ success: boolean }>(`${this.apiUrl}/friend-requests/send`, { username }, { headers: this.getAuthHeaders() });
  }

  respondToFriendRequest(requestId: string, accept: boolean) {
    return this.http.post<{ success: boolean }>(`${this.apiUrl}/friend-requests/respond`, { requestId, accept }, { headers: this.getAuthHeaders() });
  }

  cancelFriendRequest(requestId: string) {
    return this.http.post<{ success: boolean }>(`${this.apiUrl}/friend-requests/cancel`, { requestId }, { headers: this.getAuthHeaders() });
  }

  listIncomingFriendRequests() {
    return this.http.get<any[]>(`${this.apiUrl}/friend-requests/incoming`, { headers: this.getAuthHeaders() });
  }

  listOutgoingFriendRequests() {
    return this.http.get<any[]>(`${this.apiUrl}/friend-requests/outgoing`, { headers: this.getAuthHeaders() });
  }

  searchUsers(username: string) {
    return this.http.get<any[]>(`${this.apiUrl}/users/search?username=${encodeURIComponent(username)}`);
  }

  inviteToGroupChat(chatId: string, friendId: string) {
    return this.http.post<{ success: boolean }>(`${this.apiUrl}/chats/${chatId}/invite`, { friendId }, { headers: this.getAuthHeaders() });
  }

  removeFromGroupChat(chatId: string, targetId: string) {
    return this.http.post<{ success: boolean }>(`${this.apiUrl}/chats/${chatId}/remove`, { targetId }, { headers: this.getAuthHeaders() });
  }

  get currentUser(): UserProfile | null {
    return this.userSubject.value;
  }

  getUserId(): string | null {
    return this.currentUser?.id || null;
  }
}
