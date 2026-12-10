import { Controller, Get, Req, UnauthorizedException, Body, Patch, Param, Query, UseGuards, Post, Put, Delete } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AppService } from './app.service';
import { AuthService } from './auth.service';
import { User } from './entities/user.entity';
import { ChatSession } from './entities/chat-session.entity';
import { AuditLog } from './entities/audit-log.entity';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { LoginDto } from './dto/auth.dto';

function toCSV(rows: any[]): string {
  if (!rows.length) return '';
  const keys = Object.keys(rows[0]);
  const escape = (v: any) => (typeof v === 'string' && (v.includes(',') || v.includes('"') || v.includes('\n')) ? '"' + v.replace(/"/g, '""') + '"' : v);
  const header = keys.join(',');
  const data = rows.map(r => keys.map(k => escape(r[k])).join(',')).join('\n');
  return header + '\n' + data;
}

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly authService: AuthService
  ) {}

  @Get()
  getData() {
    return this.appService.getData();
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('unread-message-count')
  async getUnreadMessageCount(@Req() req: any) {
    return this.authService.getUnreadMessageCount(req.user.userId);
  }
}

@Controller('sys-admin')
export class AdminController {
  constructor(
    @InjectRepository(User) private userRepo: Repository<User>,
    @InjectRepository(ChatSession) private chatRepo: Repository<ChatSession>,
    @InjectRepository(AuditLog) private auditRepo: Repository<AuditLog>,
    private authService: AuthService
  ) {}

  private isAdmin(user: any): boolean {
    return user && user.isAdmin === true && (user.role === 'admin' || user.role === 'staff');
  }

  @Post('login')
  async login(@Body() loginDto: LoginDto) {
    return this.authService.sysAdminLogin(loginDto);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('users')
  async getUsers(
    @Req() req: any,
    @Query('page') page = 1,
    @Query('pageSize') pageSize = 20,
    @Query('search') search = '',
    @Query('role') role = '',
    @Query('status') status = ''
  ) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    const qb = this.userRepo.createQueryBuilder('user');
    if (search) qb.andWhere('user.email ILIKE :search', { search: `%${search}%` });
    if (role) qb.andWhere('user.role = :role', { role });
    if (status) qb.andWhere('user.status = :status', { status });
    qb.orderBy('user.createdAt', 'DESC');
    qb.skip((page - 1) * pageSize).take(pageSize);
    const [users, total] = await qb.getManyAndCount();
    return { users, total, page: Number(page), pageSize: Number(pageSize) };
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('users/:id')
  async getUserById(@Req() req: any, @Param('id') id: string) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) throw new UnauthorizedException('User not found');
    return user;
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('chats')
  async getChats(
    @Req() req: any,
    @Query('page') page = 1,
    @Query('pageSize') pageSize = 20,
    @Query('userId') userId = '',
    @Query('agent') agent = '',
    @Query('date') date = ''
  ) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    const qb = this.chatRepo.createQueryBuilder('chat').leftJoinAndSelect('chat.participants', 'user');
    if (userId) qb.andWhere('user.id = :userId', { userId });
    if (agent) qb.andWhere(`chat.agentNames ILIKE :agent`, { agent: `%${agent}%` });
    if (date) qb.andWhere(`chat.createdAt::date = :date`, { date });
    qb.orderBy('chat.createdAt', 'DESC');
    qb.skip((page - 1) * pageSize).take(pageSize);
    const [chats, total] = await qb.getManyAndCount();
    return { chats, total, page: Number(page), pageSize: Number(pageSize) };
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('chats/:id')
  async getChatById(@Req() req: any, @Param('id') id: string) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    const chat = await this.chatRepo.findOne({ where: { id }, relations: ['participants', 'messages'] });
    if (!chat) throw new UnauthorizedException('Chat not found');
    return chat;
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('audit-logs')
  async getAuditLogs(
    @Req() req: any,
    @Query('page') page = 1,
    @Query('pageSize') pageSize = 50,
    @Query('actor') actor = '',
    @Query('action') action = '',
    @Query('date') date = ''
  ) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    const qb = this.auditRepo.createQueryBuilder('log');
    if (actor) qb.andWhere('log.actorId = :actor', { actor });
    if (action) qb.andWhere('log.action = :action', { action });
    if (date) qb.andWhere(`log.createdAt::date = :date`, { date });
    qb.orderBy('log.createdAt', 'DESC');
    qb.skip((page - 1) * pageSize).take(pageSize);
    const [logs, total] = await qb.getManyAndCount();
    return { logs, total, page: Number(page), pageSize: Number(pageSize) };
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('audit-logs/:id')
  async getAuditLogById(@Req() req: any, @Param('id') id: string) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    const log = await this.auditRepo.findOne({ where: { id } });
    if (!log) throw new UnauthorizedException('Audit log not found');
    return log;
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('users/:id/ban')
  async banUser(@Param('id') id: string, @Req() req: any) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    await this.userRepo.update(id, { status: 'banned' });
    await this.auditRepo.save({ actorId: req.user.id, action: 'ban', targetId: id, details: null });
    return { success: true };
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('users/:id/suspend')
  async suspendUser(@Param('id') id: string, @Req() req: any) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    await this.userRepo.update(id, { status: 'suspended' });
    await this.auditRepo.save({ actorId: req.user.id, action: 'suspend', targetId: id, details: null });
    return { success: true };
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('users/:id/reactivate')
  async reactivateUser(@Param('id') id: string, @Req() req: any) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    await this.userRepo.update(id, { status: 'active' });
    await this.auditRepo.save({ actorId: req.user.id, action: 'reactivate', targetId: id, details: null });
    return { success: true };
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('users/:id/promote')
  async promoteUser(
    @Param('id') id: string,
    @Req() req: any,
    @Body('role') role: 'staff' | 'admin'
  ) {
    if (!req.user || req.user.role !== 'admin') throw new UnauthorizedException('Only admins can promote');
    if (!['staff', 'admin'].includes(role)) throw new UnauthorizedException('Invalid role');
    await this.userRepo.update(id, { role });
    await this.auditRepo.save({ actorId: req.user.id, action: 'promote', targetId: id, details: { newRole: role } });
    return { success: true };
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('users/:id/demote')
  async demoteUser(
    @Param('id') id: string,
    @Req() req: any,
    @Body('role') role: 'user' | 'staff'
  ) {
    if (!req.user || req.user.role !== 'admin') throw new UnauthorizedException('Only admins can demote');
    if (!['user', 'staff'].includes(role)) throw new UnauthorizedException('Invalid role');
    await this.userRepo.update(id, { role });
    await this.auditRepo.save({ actorId: req.user.id, action: 'demote', targetId: id, details: { newRole: role } });
    return { success: true };
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('invite')
  async inviteStaff(
    @Req() req: any,
    @Body('email') email: string,
    @Body('role') role: 'staff' | 'admin'
  ) {
    if (!req.user || req.user.role !== 'admin') throw new UnauthorizedException('Only admins can invite');
    if (!email || !['staff', 'admin'].includes(role)) throw new UnauthorizedException('Invalid invite');
    // TODO: Implement email invite logic
    await this.auditRepo.save({ actorId: req.user.id, action: 'invite', targetId: null, details: { email, role } });
    return { success: true, message: 'Invite sent (stub)' };
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('users/export')
  async exportUsers(
    @Req() req: any,
    @Query('format') format = 'csv',
    @Query('search') search = '',
    @Query('role') role = '',
    @Query('status') status = ''
  ) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    const qb = this.userRepo.createQueryBuilder('user');
    if (search) qb.andWhere('user.email ILIKE :search', { search: `%${search}%` });
    if (role) qb.andWhere('user.role = :role', { role });
    if (status) qb.andWhere('user.status = :status', { status });
    qb.orderBy('user.createdAt', 'DESC');
    const users = await qb.getMany();
    await this.auditRepo.save({ actorId: req.user.id, action: 'export', targetId: null, details: { type: 'users', format } });
    if (format === 'json') return users;
    return {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': 'attachment; filename="users.csv"'
      },
      body: toCSV(users)
    };
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('chats/export')
  async exportChats(
    @Req() req: any,
    @Query('format') format = 'csv',
    @Query('userId') userId = '',
    @Query('agent') agent = '',
    @Query('date') date = ''
  ) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    const qb = this.chatRepo.createQueryBuilder('chat').leftJoinAndSelect('chat.user', 'user');
    if (userId) qb.andWhere('user.id = :userId', { userId });
    if (agent) qb.andWhere(`chat.agentNames ILIKE :agent`, { agent: `%${agent}%` });
    if (date) qb.andWhere(`chat.createdAt::date = :date`, { date });
    qb.orderBy('chat.createdAt', 'DESC');
    const chats = await qb.getMany();
    await this.auditRepo.save({ actorId: req.user.id, action: 'export', targetId: null, details: { type: 'chats', format } });
    if (format === 'json') return chats;
    return {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': 'attachment; filename="chats.csv"'
      },
      body: toCSV(chats)
    };
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('audit-logs/export')
  async exportAuditLogs(
    @Req() req: any,
    @Query('format') format = 'csv',
    @Query('actor') actor = '',
    @Query('action') action = '',
    @Query('date') date = ''
  ) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    const qb = this.auditRepo.createQueryBuilder('log');
    if (actor) qb.andWhere('log.actorId = :actor', { actor });
    if (action) qb.andWhere('log.action = :action', { action });
    if (date) qb.andWhere(`log.createdAt::date = :date`, { date });
    qb.orderBy('log.createdAt', 'DESC');
    const logs = await qb.getMany();
    await this.auditRepo.save({ actorId: req.user.id, action: 'export', targetId: null, details: { type: 'audit-logs', format } });
    if (format === 'json') return logs;
    return {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': 'attachment; filename="audit-logs.csv"'
      },
      body: toCSV(logs)
    };
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('users')
  async addUser(@Req() req: any, @Body() body: any) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    return this.authService.adminCreateUser(req.user.userId, body);
  }

  @UseGuards(AuthGuard('jwt'))
  @Put('users/:id')
  async updateUser(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    return this.authService.adminUpdateUser(req.user.userId, id, body);
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('users/:id')
  async deleteUser(@Req() req: any, @Param('id') id: string) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    return this.authService.adminDeleteUser(req.user.userId, id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('users/:id/verify')
  async verifyUser(@Req() req: any, @Param('id') id: string) {
    if (!this.isAdmin(req.user)) throw new UnauthorizedException();
    return this.authService.adminVerifyUser(req.user.userId, id);
  }
}
