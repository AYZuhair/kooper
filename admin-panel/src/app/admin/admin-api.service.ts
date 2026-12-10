import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly serverIp = process.env['NG_APP_SERVER_IP'] || 'localhost';
  private readonly isProd = this.serverIp.includes('onrender.com');
  private readonly apiUrl = (this.isProd 
    ? `https://${this.serverIp}` 
    : `http://${this.serverIp}:3000`) + '/api/sys-admin';

  constructor(private http: HttpClient) {}

  private get headers() {
    return { headers: new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('access_token')}` }) };
  }

  getUsers(params: any = {}): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/users`, { params, ...this.headers });
  }

  getUserById(id: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/users/${id}`, this.headers);
  }

  getChats(params: any = {}): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/chats`, { params, ...this.headers });
  }

  getChatById(id: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/chats/${id}`, this.headers);
  }

  getAuditLogs(params: any = {}): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/audit-logs`, { params, ...this.headers });
  }

  getAuditLogById(id: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/audit-logs/${id}`, this.headers);
  }

  banUser(id: string): Observable<any> {
    return this.http.patch(`${this.apiUrl}/users/${id}/status`, { status: 'banned' }, this.headers);
  }
  suspendUser(id: string): Observable<any> {
    return this.http.patch(`${this.apiUrl}/users/${id}/status`, { status: 'suspended' }, this.headers);
  }
  reactivateUser(id: string): Observable<any> {
    return this.http.patch(`${this.apiUrl}/users/${id}/status`, { status: 'active' }, this.headers);
  }
  promoteUser(id: string, role: 'staff' | 'admin') {
    return this.http.patch(`${this.apiUrl}/users/${id}/promote`, { role }, this.headers);
  }
  demoteUser(id: string, role: 'user' | 'staff') {
    return this.http.patch(`${this.apiUrl}/users/${id}/demote`, { role }, this.headers);
  }

  addUser(data: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/users`, data, this.headers);
  }

  updateUser(id: string, data: any): Observable<any> {
    return this.http.put(`${this.apiUrl}/users/${id}`, data, this.headers);
  }

  deleteUser(id: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/users/${id}`, this.headers);
  }

  verifyUser(id: string): Observable<any> {
    return this.http.patch(`${this.apiUrl}/users/${id}/verify`, {}, this.headers);
  }

  exportUsers(params: any = {}) {
    return this.http.get(`${this.apiUrl}/users/export`, { params, responseType: 'blob', observe: 'response', headers: this.headers.headers });
  }
  exportChats(params: any = {}) {
    return this.http.get(`${this.apiUrl}/chats/export`, { params, responseType: 'blob', observe: 'response', headers: this.headers.headers });
  }
  exportAuditLogs(params: any = {}) {
    return this.http.get(`${this.apiUrl}/audit-logs/export`, { params, responseType: 'blob', observe: 'response', headers: this.headers.headers });
  }
} 