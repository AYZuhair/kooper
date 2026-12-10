import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  OnModuleInit,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './entities/user.entity';
import { Admin } from './entities/admin.entity';
import {
  RegisterDto,
  LoginDto,
  AuthResponseDto,
  ProfileUpdateDto,
} from './dto/auth.dto';
import { OAuth2Client } from 'google-auth-library';
import { ConfigService } from '@nestjs/config';
import { AgentHistory } from './entities/agent-history.entity';
import { ChatSession } from './entities/chat-session.entity';
import { TokenUsage } from './entities/token-usage.entity';
import {
  CreateAgentHistoryDto,
  UpdateAgentHistoryDto,
  AgentHistoryResponseDto,
} from './dto/auth.dto';
import {
  CreateChatSessionDto,
  UpdateChatSessionDto,
  ChatSessionResponseDto,
  ChatMessageDto,
} from './dto/chat.dto';
import { MoreThan, In } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import * as nodemailer from 'nodemailer';
import { FriendRequest } from './entities/friend-request.entity';
import { ILike } from 'typeorm';
import { AuditLog } from './entities/audit-log.entity';
import { Message } from './entities/message.entity';
// import { ChatGateway } from './chat.gateway';

@Injectable()
export class AuthService implements OnModuleInit {
  private googleClient: OAuth2Client;

  public messageToDto(m: Message): ChatMessageDto {
    return {
      id: m.id,
      agentId: '',
      agentName: '',
      sender: m.sender ? m.sender.id : 'ai',
      senderName: m.sender ? (m.sender.name || m.sender.username || 'User') : 'Kooper AI',
      senderAvatar: m.sender?.profilePicUrl || undefined,
      text: m.content || '',
      createdAt: m.createdAt.toISOString(),
      mediaUrl: m.mediaUrl,
      replyToMessageId: m.replyToMessageId,
      readBy: m.readBy,
      reactions: m.reactions
    };
  }

  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(Admin)
    private adminsRepository: Repository<Admin>,
    @InjectRepository(AgentHistory)
    private historyRepository: Repository<AgentHistory>,
    @InjectRepository(ChatSession)
    private chatSessionRepository: Repository<ChatSession>,
    @InjectRepository(FriendRequest)
    private friendRequestRepository: Repository<FriendRequest>,
    @InjectRepository(AuditLog)
    private auditLogRepository: Repository<AuditLog>,
    @InjectRepository(Message)
    private messageRepository: Repository<Message>,
    @InjectRepository(TokenUsage)
    private tokenUsageRepository: Repository<TokenUsage>,
    private jwtService: JwtService,
    private configService: ConfigService
  ) {
    this.googleClient = new OAuth2Client(
      this.configService.get('GOOGLE_CLIENT_ID')
    );
  }

  async onModuleInit() {
    // Seed the first admin from environment variables. Nothing is seeded if they are not set.
    const username = this.configService.get<string>('ADMIN_USERNAME');
    const password = this.configService.get<string>('ADMIN_PASSWORD');
    if (!username || !password) return;

    const existingAdmin = await this.adminsRepository.findOne({ where: { username } });
    if (!existingAdmin) {
      const admin = this.adminsRepository.create({
        email: this.configService.get<string>('ADMIN_EMAIL') || `${username}@localhost`,
        username,
        passwordHash: await bcrypt.hash(password, 12),
        name: 'Admin',
        role: 'admin'
      });
      await this.adminsRepository.save(admin);
      console.log(`Seeded admin account "${username}" from environment`);
    }
  }

  async register(registerDto: RegisterDto): Promise<AuthResponseDto> {
    const { email, password, name, phone, profilePicUrl, username } = registerDto as any;

    // Check if user already exists
    const existingUser = await this.usersRepository.findOne({
      where: [{ email }, { username }],
    });
    if (existingUser) {
      throw new ConflictException('User with this email or username already exists');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Generate email verification token
    const emailVerificationToken = uuidv4();

    // Create user
    const user = this.usersRepository.create({
      email,
      username,
      password: hashedPassword,
      name,
      phone,
      profilePicUrl,
      emailVerified: false,
      emailVerificationToken,
    });

    const savedUser = await this.usersRepository.save(user);

    // Send verification email (do not block registration if it fails)
    try {
      await this.sendVerificationEmail(savedUser.email, emailVerificationToken);
    } catch (err) {
      console.error('Failed to send verification email:', err);
    }

    return this.createAuthResponse(savedUser);
  }

  async sendVerificationEmail(email: string, token: string) {
    let transporter;
    const smtpHost = process.env.SMTP_HOST;
    const smtpPort = Number(process.env.SMTP_PORT) || 587;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    const smtpSecure = smtpPort === 465;
    if (smtpHost && smtpUser && smtpPass) {
      console.log('[EMAIL] Using SMTP config:', { host: smtpHost, port: smtpPort, user: smtpUser, secure: smtpSecure });
      transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        connectionTimeout: 10000, // 10 seconds max wait for connection (prevents 2 min freezing)
        greetingTimeout: 10000,
        socketTimeout: 15000,
        // Enforce IPv4 on Render to bypass Google's silent dropping of IPv6 cloud packets
        tls: {
          rejectUnauthorized: false
        },
        // Force internal network sockets to use IPv4 instead of IPv6 for Google domains
        // because Google often silently tarpits cloud server IPv6 packets without rejecting them
        pool: false,
        logger: true,
        debug: true,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        }
      } as any);
      // Try to inject IPv4 preference at the TCP level if the host explicitly allows it
      transporter.set('family', 4);
    } else {
      // Fallback to Ethereal for dev
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
      console.log('Ethereal test account created. Preview emails at:', nodemailer.getTestMessageUrl);
    }
    const serverIp = process.env.SERVER_IP || 'localhost';
    const rawFrontendUrl = process.env.FRONTEND_URL || `http://${serverIp}:4200`;
    const frontendUrls = rawFrontendUrl.split(',').map(u => u.trim());
    const isProd = serverIp.includes('onrender.com') || process.env.NODE_ENV === 'production';
    const mainFrontendUrl = isProd
      ? frontendUrls.find(u => u.includes('https://')) || frontendUrls[frontendUrls.length - 1]
      : frontendUrls[0];
    const verifyUrl = `${mainFrontendUrl}/verify-email?token=${token}`;
    try {
      const info = await transporter.sendMail({
        from: process.env.EMAIL_FROM || 'no-reply@kooper.ai',
        to: email,
        subject: 'Verify your email for Kooper AI',
        html: `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#f9fafb;border-radius:12px;text-align:center;">
          <h2 style="color:#2563eb;">Welcome to Kooper AI!</h2>
          <p style="color:#222;font-size:1.1rem;">Please verify your email to activate your account and unlock all features.</p>
          <a href="${verifyUrl}" style="display:inline-block;margin:24px 0;padding:12px 32px;background:#2563eb;color:#fff;border-radius:8px;font-weight:600;text-decoration:none;font-size:1.1rem;">Verify Email</a>
          <p style="color:#666;font-size:0.95rem;">If you did not create an account, you can ignore this email.</p>
        </div>`
      });
      console.log('[EMAIL] Sent verification email to', email, 'info:', info);
      if (nodemailer.getTestMessageUrl && info) {
        console.log('Preview email at:', nodemailer.getTestMessageUrl(info));
      }
    } catch (err) {
      console.error('[EMAIL] Failed to send verification email:', err);
      throw err;
    }
  }

  async login(loginDto: LoginDto): Promise<AuthResponseDto> {
    const { email, password } = loginDto;

    // Find user (email can be username or email)
    const user = await this.usersRepository.findOne({
      where: [
        { email },
        { username: email }
      ]
    });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check if email is verified
    // Allow users created before 2024-06-01 to log in without verification
    const verificationCutoff = new Date('2024-06-01T00:00:00Z');
    if (
      (!user.emailVerified) &&
      user.createdAt &&
      user.createdAt >= verificationCutoff
    ) {
      const partialResponse = await this.createAuthResponse(user);
      return {
        ...partialResponse,
        access_token: null,
      };
    }

    // Update last login
    user.lastLoginAt = new Date();
    await this.usersRepository.save(user);

    return this.createAuthResponse(user);
  }

  async validateToken(token: string): Promise<any> {
    try {
      const payload = this.jwtService.verify(token);
      return payload;
    } catch (error) {
      throw new UnauthorizedException('Invalid token');
    }
  }

  async getProfile(user: any) {
    const found = await this.usersRepository.findOne({
      where: { id: user.userId },
    });
    if (!found) throw new UnauthorizedException('User not found');
    return {
      id: found.id,
      email: found.email,
      name: found.name,
      phone: found.phone,
      theme: found.theme,
      profilePicUrl: found.profilePicUrl,
      language: found.language,
      timezone: found.timezone,
      datetimeFormat: found.datetimeFormat,
      fontSize: found.fontSize,
      uiScaling: found.uiScaling,
      colorBlindMode: found.colorBlindMode,
      notifications: found.notifications,
      twoFactorEnabled: found.twoFactorEnabled,
      username: found.username,
      lastLoginAt: found.lastLoginAt,
      createdAt: found.createdAt,
      updatedAt: found.updatedAt,
      chatPreferences: found.chatPreferences,
      uiIntensity: found.uiIntensity,
    };
  }

  async updateProfile(user: any, updateDto: ProfileUpdateDto) {
    const found = await this.usersRepository.findOne({
      where: { id: user.userId },
    });
    if (!found) throw new UnauthorizedException('User not found');

    // If password is being updated, validate current password
    if (updateDto.password && updateDto.currentPassword) {
      const isCurrentPasswordValid = await bcrypt.compare(
        updateDto.currentPassword,
        found.password
      );
      if (!isCurrentPasswordValid) {
        throw new UnauthorizedException('Current password is incorrect');
      }
      // Hash the new password
      updateDto.password = await bcrypt.hash(updateDto.password, 10);
    }

    // Remove currentPassword from the update data
    const { currentPassword, ...updateData } = updateDto;

    // Deep merge JSON fields to prevent partial updates from wiping existing data
    if (updateData.chatPreferences && found.chatPreferences) {
      updateData.chatPreferences = { ...found.chatPreferences, ...updateData.chatPreferences };
    }
    if (updateData.notifications && found.notifications) {
      updateData.notifications = { ...found.notifications, ...updateData.notifications };
    }

    Object.assign(found, updateData);
    await this.usersRepository.save(found);

    return this.createAuthResponse(found);
  }

  async sysAdminLogin(loginDto: LoginDto): Promise<AuthResponseDto> {
    const { email, password } = loginDto;
    const admin = await this.adminsRepository.findOne({
      where: [{ email }, { username: email }]
    });

    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload = {
      sub: admin.id,
      email: admin.email,
      role: admin.role,
      isAdmin: true
    };

    return {
      access_token: this.jwtService.sign(payload),
      user: admin as any
    };
  }

  private async createAuthResponse(user: User): Promise<AuthResponseDto> {
    const jwtPayload = { email: user.email, sub: user.id, role: user.role, status: user.status };
    const access_token = this.jwtService.sign(jwtPayload);
    return {
      access_token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        phone: user.phone,
        theme: user.theme,
        profilePicUrl: user.profilePicUrl,
        username: user.username,
        language: user.language,
        fontSize: user.fontSize,
        uiScaling: user.uiScaling,
        notifications: user.notifications,
        twoFactorEnabled: user.twoFactorEnabled,
        emailVerified: user.emailVerified,
        chatPreferences: user.chatPreferences,
        uiIntensity: user.uiIntensity,
      },
    };
  }

  async googleLogin(idToken: string): Promise<AuthResponseDto> {
    // Verify Google ID token
    const ticket = await this.googleClient.verifyIdToken({
      idToken,
      audience: this.configService.get('GOOGLE_CLIENT_ID'),
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      throw new UnauthorizedException('Invalid Google token');
    }
    // Find or create user
    let user = await this.usersRepository.findOne({
      where: { email: payload.email },
    });
    if (!user) {
      user = this.usersRepository.create({
        email: payload.email,
        name: payload.name || payload.email.split('@')[0],
        profilePicUrl: payload.picture,
        password: '', // No password for Google users
      });
    }
    // Update last login
    user.lastLoginAt = new Date();
    user = await this.usersRepository.save(user);
    return this.createAuthResponse(user);
  }

  async linkGoogleAccount(userObj: any, idToken: string): Promise<User> {
    // Verify Google ID token
    const ticket = await this.googleClient.verifyIdToken({
      idToken,
      audience: this.configService.get('GOOGLE_CLIENT_ID'),
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      throw new UnauthorizedException('Invalid Google token');
    }
    // Check if another user already has this Google email
    const existing = await this.usersRepository.findOne({
      where: { email: payload.email },
    });
    const current = await this.usersRepository.findOne({
      where: { id: userObj.userId },
    });
    if (!current) throw new UnauthorizedException('User not found');
    if (existing && existing.id !== current.id) {
      throw new ConflictException(
        'Another account is already linked to this Google email'
      );
    }
    // Link Google info to current user
    current.email = payload.email;
    if (payload.name) current.name = payload.name;
    if (payload.picture) current.profilePicUrl = payload.picture;
    await this.usersRepository.save(current);
    return current;
  }

  async getHistory(
    user: any,
    page = 1,
    limit = 20
  ): Promise<AgentHistoryResponseDto[]> {
    const [items] = await this.historyRepository.findAndCount({
      where: { user: { id: user.userId } },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return items.map((h) => ({
      id: h.id,
      agentId: h.agentId,
      agentName: h.agentName,
      agentCategory: h.agentCategory,
      input: h.input,
      output: h.output,
      createdAt: h.createdAt.toISOString(),
      updatedAt: h.updatedAt.toISOString(),
    }));
  }

  async getHistoryById(
    user: any,
    id: string
  ): Promise<AgentHistoryResponseDto> {
    const h = await this.historyRepository.findOne({
      where: { id, user: { id: user.userId } },
    });
    if (!h) throw new UnauthorizedException('History not found');
    return {
      id: h.id,
      agentId: h.agentId,
      agentName: h.agentName,
      agentCategory: h.agentCategory,
      input: h.input,
      output: h.output,
      createdAt: h.createdAt.toISOString(),
      updatedAt: h.updatedAt.toISOString(),
    };
  }

  async createHistory(
    user: any,
    dto: CreateAgentHistoryDto
  ): Promise<AgentHistoryResponseDto> {
    const u = await this.usersRepository.findOne({
      where: { id: user.userId },
    });
    if (!u) throw new UnauthorizedException('User not found');
    const h = this.historyRepository.create({
      user: u,
      agentId: dto.agentId,
      agentName: dto.agentName,
      agentCategory: dto.agentCategory,
      input: dto.input,
      output: dto.output,
    });
    const saved = await this.historyRepository.save(h);
    return {
      id: saved.id,
      agentId: saved.agentId,
      agentName: saved.agentName,
      agentCategory: saved.agentCategory,
      input: saved.input,
      output: saved.output,
      createdAt: saved.createdAt.toISOString(),
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  async updateHistory(
    user: any,
    id: string,
    dto: UpdateAgentHistoryDto
  ): Promise<AgentHistoryResponseDto> {
    const h = await this.historyRepository.findOne({
      where: { id, user: { id: user.userId } },
    });
    if (!h) throw new UnauthorizedException('History not found');
    h.output = dto.output;
    const saved = await this.historyRepository.save(h);
    return {
      id: saved.id,
      agentId: saved.agentId,
      agentName: saved.agentName,
      agentCategory: saved.agentCategory,
      input: saved.input,
      output: saved.output,
      createdAt: saved.createdAt.toISOString(),
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  async deleteHistory(user: any, id: string): Promise<{ deleted: boolean }> {
    const h = await this.historyRepository.findOne({
      where: { id, user: { id: user.userId } },
    });
    if (!h) throw new UnauthorizedException('History not found');
    await this.historyRepository.delete(h.id);
    return { deleted: true };
  }

  async clearAllAgentHistory(user: any): Promise<{ deleted: number }> {
    const result = await this.historyRepository.delete({
      user: { id: user.userId },
    });
    return { deleted: result.affected || 0 };
  }

  // Cleanup: delete all history older than 30 days
  async cleanupOldHistory(): Promise<number> {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const result = await this.historyRepository.delete({
      createdAt: LessThan(cutoff),
    });
    return result.affected || 0;
  }

  // ---- MESSAGE PERSISTENCE METHODS ----

  async saveMessage(data: { chatSessionId: string, senderId: string, content: string, mediaUrl?: string, replyToMessageId?: string }): Promise<Message> {
    const msg = this.messageRepository.create({
      chatSession: { id: data.chatSessionId },
      sender: data.senderId === 'ai' ? null : { id: data.senderId },
      content: data.content,
      type: data.mediaUrl ? this.determineMessageType(data.mediaUrl) : 'text',
      mediaUrl: data.mediaUrl,
      replyToMessageId: data.replyToMessageId,
      createdAt: new Date(),
    });
    const saved = await this.messageRepository.save(msg);
    // Reload with sender relation so messageToDto can extract name/avatar
    return this.messageRepository.findOne({ where: { id: saved.id }, relations: ['sender'] }) as Promise<Message>;
  }

  private determineMessageType(url: string): 'image' | 'video' | 'file' {
    if (url.startsWith('data:image/')) return 'image';
    if (url.startsWith('data:video/')) return 'video';
    const ext = url.split('.').pop()?.toLowerCase();
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext || '')) return 'image';
    if (['mp4', 'mov', 'webm'].includes(ext || '')) return 'video';
    return 'file';
  }

  async saveAITextMessage(data: { chatSessionId: string, content: string, agentId?: string }): Promise<Message> {
    const msg = this.messageRepository.create({
      chatSession: { id: data.chatSessionId },
      sender: null as any, // AI has no sender user
      content: data.content,
      type: 'text',
      createdAt: new Date(),
    });
    return this.messageRepository.save(msg);
  }

  async markMessageAsRead(messageId: string, userId: string): Promise<Message | null> {
    const message = await this.messageRepository.findOne({ where: { id: messageId } });
    if (!message) return null;
    if (!message.readBy) message.readBy = [];
    if (!message.readBy.includes(userId)) {
      message.readBy.push(userId);
      return this.messageRepository.save(message);
    }
    return message;
  }

  async getUnreadMessageCount(userId: string): Promise<number> {
    const qb = this.messageRepository.createQueryBuilder('message')
      .leftJoin('message.chatSession', 'chat')
      .leftJoin('chat.participants', 'participant')
      .leftJoin('message.sender', 'sender')
      .where('participant.id = :userId', { userId })
      .andWhere('sender.id != :userId', { userId })
      .andWhere('(message.readBy IS NULL OR NOT (message.readBy @> :userIdJson))', {
        userIdJson: JSON.stringify([userId])
      });
    
    return qb.getCount();
  }

  async editMessage(messageId: string, userId: string, content: string): Promise<Message | null> {
    const message = await this.messageRepository.findOne({
      where: { id: messageId },
      relations: ['sender'],
    });

    if (!message || message.sender.id !== userId) return null;

    if (!message.editHistory) message.editHistory = [];
    message.editHistory.push({ content: message.content, editedAt: new Date() });

    message.content = content;
    message.isEdited = true;
    return this.messageRepository.save(message);
  }

  async deleteMessage(messageId: string, userId: string): Promise<Message | null> {
    const message = await this.messageRepository.findOne({
      where: { id: messageId },
      relations: ['sender'],
    });

    if (!message || message.sender.id !== userId) return null;

    message.isDeleted = true;
    message.deletedAt = new Date();
    message.content = 'This message was deleted';
    return this.messageRepository.save(message);
  }

  async reactToMessage(messageId: string, userId: string, emoji: string): Promise<Message | null> {
    const message = await this.messageRepository.findOne({ where: { id: messageId } });
    if (!message) return null;

    if (!message.reactions) message.reactions = {};
    if (!message.reactions[emoji]) message.reactions[emoji] = [];

    const userIdx = message.reactions[emoji].indexOf(userId);
    if (userIdx !== -1) {
      message.reactions[emoji].splice(userIdx, 1);
      if (message.reactions[emoji].length === 0) delete message.reactions[emoji];
    } else {
      message.reactions[emoji].push(userId);
    }

    return this.messageRepository.save(message);
  }

  // ---- END MESSAGE PERSISTENCE METHODS ----

  // Chat Session Methods

  async getChatSessions(
    user: any,
    page = 1,
    limit = 20
  ): Promise<ChatSessionResponseDto[]> {
    // Find chat IDs the user belongs to
    const chatSubQuery = await this.chatSessionRepository
      .createQueryBuilder('chat')
      .innerJoin('chat.participants', 'p')
      .where('p.id = :id', { id: user.userId })
      .select('chat.id')
      .getMany();
    const chatIds = chatSubQuery.map(c => c.id);
    console.log("CHAT_IDS_LENGTH:", chatIds.length, "USER_ID:", user.userId);
    if (chatIds.length === 0) return [];

    let items = await this.chatSessionRepository
      .createQueryBuilder('chat')
      .leftJoinAndSelect('chat.participants', 'participant')
      .where('chat.id IN (:...chatIds)', { chatIds })
      .orderBy('chat.updatedAt', 'DESC')
      .getMany();

    for (const chat of items) {
      const lastMsg = await this.messageRepository.find({
        where: { chatSession: { id: chat.id } },
        relations: ['sender'],
        order: { createdAt: 'DESC' },
        take: 1,
      });
      (chat as any).messages = lastMsg.map(m => this.messageToDto(m));
    }

    return items.map((c) => ({
      id: c.id,
      participants: c.participants?.map((p) => ({ id: p.id, username: p.username, name: p.name, profilePicUrl: p.profilePicUrl })) || [],
      isGroup: c.type === 'group',
      groupName: c.groupName,
      groupAvatar: c.groupAvatar,
      agentIds: c.agentIds,
      agentNames: c.agentNames,
      messages: ((c as any).messages || []) as ChatMessageDto[],
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    }));
  }

  async getChatSessionById(
    user: any,
    id: string,
    limit?: number,
    before?: string
  ): Promise<ChatSessionResponseDto> {
    const c = await this.chatSessionRepository.findOne({
      where: { id },
      relations: ['participants'],
    });
    if (!c || !c.participants.some((p) => p.id === user.userId)) throw new NotFoundException('Chat session not found');

    const messageCriteria: any = { chatSession: { id: c.id } };
    if (before) {
      messageCriteria.createdAt = LessThan(new Date(before));
    }

    const messages = await this.messageRepository.find({
      where: messageCriteria,
      relations: ['sender'],
      order: { createdAt: 'DESC' },
      take: limit ? Number(limit) : 1000, // Default large but capped if not specified
    });

    // Re-sort to ASC for the frontend
    messages.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    return {
      id: c.id,
      participants: c.participants?.map((p) => ({ id: p.id, username: p.username, name: p.name, profilePicUrl: p.profilePicUrl })) || [],
      isGroup: c.type === 'group',
      groupName: c.groupName,
      groupAvatar: c.groupAvatar,
      agentIds: c.agentIds,
      agentNames: c.agentNames,
      messages: messages.map(m => this.messageToDto(m)),
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    };
  }

  private mapToChatSessionResponseDto(c: ChatSession, messages: Message[] = []): ChatSessionResponseDto {
    return {
      id: c.id,
      participants: c.participants?.map((p) => ({ id: p.id, username: p.username, name: p.name, profilePicUrl: p.profilePicUrl })) || [],
      isGroup: c.type === 'group' || !!c.groupName,
      groupName: c.groupName,
      groupAvatar: c.groupAvatar,
      agentIds: c.agentIds || [],
      agentNames: c.agentNames || [],
      messages: messages.map(m => this.messageToDto(m)),
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    };
  }

  async createChatSession(
    user: any,
    dto: CreateChatSessionDto
  ): Promise<ChatSessionResponseDto> {
    console.log('createChatSession called with:', { user: user.userId, dto });

    // Always include the creator in participants
    const participantIds = Array.from(new Set([user.userId, ...(dto.participantIds || [])]));
    console.log('participantIds:', participantIds);

    const participants = await this.usersRepository.findBy({ id: In(participantIds) });
    console.log('participants found:', participants.length);

    if (participants.length < 2 && (!dto.agentIds || !dto.agentIds.length)) throw new ConflictException('Must have at least one other participant or agent');
    const isGroup = participants.length > 2 || !!dto.groupName;
    console.log('isGroup:', isGroup, 'participants.length:', participants.length, 'groupName:', dto.groupName);

    // --- DUPLICATE CHECK LOGIC (HARDENED) ---
    let existingChat: ChatSession | undefined;
    if (!isGroup && participantIds.length === 2) {
      // Find all 1:1 chats for this user and check for the specific friend
      const userChats = await this.chatSessionRepository.createQueryBuilder('chat')
        .leftJoinAndSelect('chat.participants', 'participant')
        .where(qb => {
          const subQuery = qb.subQuery()
            .select('c.id')
            .from('chat_sessions', 'c')
            .leftJoin('c.participants', 'p')
            .where('p.id = :userId', { userId: user.userId })
            .getQuery();
          return 'chat.id IN ' + subQuery;
        })
        .getMany();

      existingChat = userChats.find(c => {
        if (c.type === 'group' || c.participants.length !== 2) return false;
        const pIds = c.participants.map(p => p.id);
        return pIds.every(id => participantIds.includes(id));
      });

      if (existingChat) {
        console.log('Existing 1:1 chat found:', existingChat.id);
        return this.mapToChatSessionResponseDto(existingChat);
      }
    }
    // Set creator as first admin
    const creator = await this.usersRepository.findOne({ where: { id: user.userId } });
    const admins = creator ? [creator] : [];
    const c = this.chatSessionRepository.create({
      participants,
      admins,
      type: isGroup ? 'group' : 'direct',
      groupName: dto.groupName,
      groupAvatar: dto.groupAvatar,
      agentIds: dto.agentIds || [],
      agentNames: dto.agentNames || [],
    });
    const saved = await this.chatSessionRepository.save(c);
    // If initial messages are provided, save them
    if (dto.messages && dto.messages.length > 0) {
      for (const m of dto.messages) {
        const msg = this.messageRepository.create({
          chatSession: saved,
          sender: await this.usersRepository.findOne({ where: { id: m.sender } }),
          content: m.text,
          type: 'text',
          createdAt: new Date(m.createdAt),
        });
        await this.messageRepository.save(msg);
      }
    }
    return this.getChatSessionById(user, saved.id);
  }

  async promoteToAdmin(user: any, chatId: string, targetId: string) {
    const chat = await this.chatSessionRepository.findOne({ where: { id: chatId }, relations: ['participants', 'admins'] });
    if (!chat || (chat.type !== 'group')) throw new ConflictException('Not a group chat');
    if (!chat.admins.some((a) => a.id === user.userId)) throw new UnauthorizedException('Only admins can promote');
    const target = await this.usersRepository.findOne({ where: { id: targetId } });
    if (!target) throw new ConflictException('User not found');
    if (chat.admins.some((a) => a.id === targetId)) throw new ConflictException('Already admin');
    chat.admins.push(target);
    await this.chatSessionRepository.save(chat);
    await this.auditLogRepository.save({
      actorId: user.userId,
      action: 'promoteToAdmin',
      targetId: chatId,
      details: { promotedUserId: targetId }
    });
    return { success: true };
  }

  async demoteAdmin(user: any, chatId: string, targetId: string) {
    const chat = await this.chatSessionRepository.findOne({ where: { id: chatId }, relations: ['participants', 'admins'] });
    if (!chat || (chat.type !== 'group')) throw new ConflictException('Not a group chat');
    if (!chat.admins.some((a) => a.id === user.userId)) throw new UnauthorizedException('Only admins can demote');
    if (chat.admins.length === 1 && chat.admins[0].id === targetId) throw new ConflictException('Cannot remove last admin');
    chat.admins = chat.admins.filter((a) => a.id !== targetId);
    await this.chatSessionRepository.save(chat);
    await this.auditLogRepository.save({
      actorId: user.userId,
      action: 'demoteAdmin',
      targetId: chatId,
      details: { demotedUserId: targetId }
    });
    return { success: true };
  }

  async clearChatMessages(user: any, chatId: string): Promise<{ deleted: boolean }> {
    const chat = await this.chatSessionRepository.findOne({ where: { id: chatId }, relations: ['participants'] });
    if (!chat || !chat.participants.some((p) => p.id === user.userId)) throw new UnauthorizedException('Chat session not found');
    await this.messageRepository.delete({ chatSession: { id: chatId } });
    return { deleted: true };
  }

  async clearAllChatSessions(user: any): Promise<{ deleted: number }> {
    // We fetch sessions where the user is a participant
    // Note: TypeORM delete logic for many-to-many can be complex, 
    // but here we just delete sessions where this user is the 'founder' or primary participant if applicable.
    // However, for Kooper, users mainly have their own private agent chats.
    const sessions = await this.chatSessionRepository.find({
      where: { participants: { id: user.userId } },
    });
    if (sessions.length === 0) return { deleted: 0 };
    await this.chatSessionRepository.remove(sessions);
    return { deleted: sessions.length };
  }

  async inviteToGroupChat(user: any, chatId: string, friendId: string) {
    const chat = await this.chatSessionRepository.findOne({ where: { id: chatId }, relations: ['participants', 'admins'] });
    if (!chat || (chat.type !== 'group')) throw new ConflictException('Not a group chat');
    if (!chat.participants.some((p) => p.id === user.userId)) throw new UnauthorizedException('Not a participant');
    if (chat.participants.some((p) => p.id === friendId)) throw new ConflictException('User already in group');
    const friend = await this.usersRepository.findOne({ where: { id: friendId } });
    if (!friend) throw new ConflictException('User not found');
    chat.participants.push(friend);
    await this.chatSessionRepository.save(chat);
    await this.auditLogRepository.save({
      actorId: user.userId,
      action: 'inviteToGroupChat',
      targetId: chatId,
      details: { invitedUserId: friendId }
    });
    return { success: true };
  }

  async removeFromGroupChat(user: any, chatId: string, targetId: string) {
    const chat = await this.chatSessionRepository.findOne({ where: { id: chatId }, relations: ['participants', 'admins'] });
    if (!chat || (chat.type !== 'group')) throw new ConflictException('Not a group chat');
    if (!chat.participants.some((p) => p.id === user.userId)) throw new UnauthorizedException('Not a participant');
    // Only self-removal or admin can remove others
    if (user.userId !== targetId && !chat.admins.some((a) => a.id === user.userId)) throw new UnauthorizedException('Only admins can remove others');
    chat.participants = chat.participants.filter((p) => p.id !== targetId);
    chat.admins = chat.admins.filter((a) => a.id !== targetId); // Remove admin if removed
    await this.chatSessionRepository.save(chat);
    await this.auditLogRepository.save({
      actorId: user.userId,
      action: 'removeFromGroupChat',
      targetId: chatId,
      details: { removedUserId: targetId }
    });
    return { success: true };
  }

  async updateChatSession(
    user: any,
    id: string,
    dto: UpdateChatSessionDto
  ): Promise<ChatSessionResponseDto> {
    const c = await this.chatSessionRepository.findOne({
      where: { id },
      relations: ['participants'],
    });
    if (!c || !c.participants.some((p) => p.id === user.userId)) throw new UnauthorizedException('Chat session not found');
    const oldName = c.groupName;
    const oldAvatar = c.groupAvatar;
    if (dto.groupName && dto.groupName !== c.groupName) c.groupName = dto.groupName;
    if (dto.groupAvatar && dto.groupAvatar !== c.groupAvatar) c.groupAvatar = dto.groupAvatar;
    await this.chatSessionRepository.save(c);
    if (dto.messages && dto.messages.length > 0) {
      for (const m of dto.messages) {
        const exists = await this.messageRepository.findOne({ where: { id: m.id } });
        if (!exists) {
          const msg = this.messageRepository.create({
            id: m.id,
            chatSession: c,
            sender: await this.usersRepository.findOne({ where: { id: m.sender } }),
            content: m.text,
            type: 'text',
            createdAt: new Date(m.createdAt),
          });
          await this.messageRepository.save(msg);
        }
      }
    }

    // Broadcast real-time updates if messages were updated
    // Note: WebSocket broadcasting is handled by ChatGateway directly
    // This prevents circular dependency between AuthService and ChatGateway

    if ((dto.groupName && dto.groupName !== oldName) || (dto.groupAvatar && dto.groupAvatar !== oldAvatar)) {
      await this.auditLogRepository.save({
        actorId: user.userId,
        action: 'updateGroupSettings',
        targetId: id,
        details: { oldName, newName: dto.groupName, oldAvatar, newAvatar: dto.groupAvatar }
      });
    }

    return this.getChatSessionById(user, c.id);
  }

  async deleteChatSession(
    user: any,
    id: string
  ): Promise<{ deleted: boolean }> {
    const c = await this.chatSessionRepository.findOne({
      where: { id },
      relations: ['participants', 'admins'],
    });
    if (!c || !c.participants || !c.participants.some((p) => p.id === user.userId)) throw new UnauthorizedException('Chat session not found');
    // Remove all participants and admins to clean up join tables
    c.participants = [];
    c.admins = [];
    await this.chatSessionRepository.save(c);
    await this.chatSessionRepository.delete(c.id);
    return { deleted: true };
  }

  // Cleanup: delete all chat sessions older than 30 days
  async cleanupOldChatSessions(): Promise<number> {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const result = await this.chatSessionRepository.delete({
      createdAt: LessThan(cutoff),
    });
    return result.affected || 0;
  }

  async verifyEmail(token: string): Promise<{ verified: boolean; message: string }> {
    const user = await this.usersRepository.findOne({ where: { emailVerificationToken: token } });
    if (!user) {
      return { verified: false, message: 'Invalid or expired verification token.' };
    }
    user.emailVerified = true;
    user.emailVerificationToken = null;
    await this.usersRepository.save(user);
    return { verified: true, message: 'Email verified successfully.' };
  }

  async deleteAccount(user: any): Promise<{ deleted: boolean }> {
    const found = await this.usersRepository.findOne({
      where: { id: user.userId },
    });
    if (!found) throw new UnauthorizedException('User not found');
    await this.usersRepository.delete(found.id);
    // Optionally: delete related data (cascade should handle)
    return { deleted: true };
  }

  async logoutAllDevices(user: any): Promise<{ loggedOut: boolean }> {
    // TODO: Implement JWT blacklist or token versioning for real logout-all
    // For now, this is a stub that always returns success
    return { loggedOut: true };
  }

  async resendVerificationEmail(email: string): Promise<{ sent: boolean; message: string }> {
    const user = await this.usersRepository.findOne({ where: { email } });
    if (!user) return { sent: false, message: 'User not found.' };
    if (user.emailVerified) return { sent: false, message: 'Email already verified.' };
    user.emailVerificationToken = uuidv4();
    await this.usersRepository.save(user);
    await this.sendVerificationEmail(user.email, user.emailVerificationToken);
    return { sent: true, message: 'Verification email sent.' };
  }

  async addFriend(userObj: any, friendUsername: string) {
    if (!friendUsername) throw new Error('Username required');
    const user = await this.usersRepository.findOne({ where: { id: userObj.userId }, relations: ['friends'] });
    if (!user) throw new UnauthorizedException('User not found');
    if (user.username === friendUsername) throw new ConflictException('Cannot add yourself as a friend');
    const friend = await this.usersRepository.findOne({ where: { username: friendUsername } });
    if (!friend) throw new ConflictException('User not found');
    if (user.friends.some(f => f.id === friend.id)) throw new ConflictException('Already friends');
    user.friends.push(friend);
    await this.usersRepository.save(user);
    return { success: true };
  }

  async removeFriend(userObj: any, friendUsername: string) {
    if (!friendUsername) throw new Error('Username required');
    const user = await this.usersRepository.findOne({ where: { id: userObj.userId }, relations: ['friends'] });
    if (!user) throw new UnauthorizedException('User not found');
    const friend = await this.usersRepository.findOne({ where: { username: friendUsername } });
    if (!friend) throw new ConflictException('User not found');
    user.friends = user.friends.filter(f => f.id !== friend.id);
    await this.usersRepository.save(user);
    return { success: true };
  }

  async setUserOnlineStatus(userId: string, isOnline: boolean) {
    await this.usersRepository.update(userId, { isOnline });
  }

  async listFriends(userObj: any) {
    const user = await this.usersRepository.findOne({ where: { id: userObj.userId }, relations: ['friends'] });
    if (!user) throw new UnauthorizedException('User not found');
    return user.friends.map(f => ({
      id: f.id,
      username: f.username,
      name: f.name,
      email: f.email,
      profilePicUrl: f.profilePicUrl,
      online: f.isOnline
    }));
  }

  // --- Friend Request System ---

  async sendFriendRequest(userObj: any, toUsername: string) {
    if (!toUsername) throw new ConflictException('Username required');
    const fromUser = await this.usersRepository.findOne({ where: { id: userObj.userId } });
    if (!fromUser) throw new UnauthorizedException('User not found');
    if (fromUser.username === toUsername) throw new ConflictException('Cannot send request to yourself');
    const toUser = await this.usersRepository.findOne({ where: { username: toUsername } });
    if (!toUser) throw new ConflictException('User not found');
    // Already friends?
    const areFriends = await this.usersRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.friends', 'friend')
      .where('user.id = :id', { id: fromUser.id })
      .andWhere('friend.id = :fid', { fid: toUser.id })
      .getOne();
    if (areFriends) throw new ConflictException('Already friends');
    // Existing pending request?
    const existing = await this.friendRequestRepository.findOne({
      where: [
        { fromUser: { id: fromUser.id }, toUser: { id: toUser.id }, status: 'pending' },
        { fromUser: { id: toUser.id }, toUser: { id: fromUser.id }, status: 'pending' },
      ],
    });
    if (existing) throw new ConflictException('Pending request already exists');
    // Create request
    const req = this.friendRequestRepository.create({ fromUser, toUser, status: 'pending' });
    await this.friendRequestRepository.save(req);
    return { success: true };
  }

  async respondToFriendRequest(userObj: any, requestId: string, accept: boolean) {
    const user = await this.usersRepository.findOne({ where: { id: userObj.userId } });
    if (!user) throw new UnauthorizedException('User not found');
    const req = await this.friendRequestRepository.findOne({ where: { id: requestId }, relations: ['fromUser', 'toUser'] });
    if (!req) throw new ConflictException('Request not found');
    if (req.toUser.id !== user.id) throw new UnauthorizedException('Not your request');
    if (req.status !== 'pending') throw new ConflictException('Request already handled');
    if (accept) {
      // Add each other as friends
      const from = await this.usersRepository.findOne({ where: { id: req.fromUser.id }, relations: ['friends'] });
      const to = await this.usersRepository.findOne({ where: { id: req.toUser.id }, relations: ['friends'] });
      if (!from || !to) throw new ConflictException('User not found');
      from.friends.push(to);
      to.friends.push(from);
      await this.usersRepository.save(from);
      await this.usersRepository.save(to);
      req.status = 'accepted';
    } else {
      req.status = 'declined';
    }
    await this.friendRequestRepository.save(req);
    return { success: true };
  }

  async cancelFriendRequest(userObj: any, requestId: string) {
    const user = await this.usersRepository.findOne({ where: { id: userObj.userId } });
    if (!user) throw new UnauthorizedException('User not found');
    const req = await this.friendRequestRepository.findOne({ where: { id: requestId }, relations: ['fromUser'] });
    if (!req) throw new ConflictException('Request not found');
    if (req.fromUser.id !== user.id) throw new UnauthorizedException('Not your request');
    if (req.status !== 'pending') throw new ConflictException('Request already handled');
    req.status = 'declined';
    await this.friendRequestRepository.save(req);
    return { success: true };
  }

  async listIncomingFriendRequests(userObj: any) {
    const user = await this.usersRepository.findOne({ where: { id: userObj.userId } });
    if (!user) throw new UnauthorizedException('User not found');
    const requests = await this.friendRequestRepository.find({
      where: { toUser: { id: user.id }, status: 'pending' },
      relations: ['fromUser'],
      order: { createdAt: 'DESC' },
    });
    return requests.map(r => ({
      id: r.id,
      from: { id: r.fromUser.id, username: r.fromUser.username, name: r.fromUser.name, profilePicUrl: r.fromUser.profilePicUrl },
      createdAt: r.createdAt,
    }));
  }

  async listOutgoingFriendRequests(userObj: any) {
    const user = await this.usersRepository.findOne({ where: { id: userObj.userId } });
    if (!user) throw new UnauthorizedException('User not found');
    const requests = await this.friendRequestRepository.find({
      where: { fromUser: { id: user.id }, status: 'pending' },
      relations: ['toUser'],
      order: { createdAt: 'DESC' },
    });
    return requests.map(r => ({
      id: r.id,
      to: { id: r.toUser.id, username: r.toUser.username, name: r.toUser.name, profilePicUrl: r.toUser.profilePicUrl },
      createdAt: r.createdAt,
    }));
  }

  async searchUsers(query: string) {
    if (!query || query.length < 2) return [];
    const users = await this.usersRepository.find({
      where: [
        { username: query },
        { username: ILike(`%${query}%`) },
      ],
      take: 10,
    });
    return users.map(u => ({ id: u.id, username: u.username, name: u.name, profilePicUrl: u.profilePicUrl }));
  }

  // ---- ADMIN ENDPOINTS ----
  async adminCreateUser(adminId: string, data: any): Promise<User> {
    const existing = await this.usersRepository.findOne({ where: [{ email: data.email }, { username: data.username }] });
    if (existing) throw new ConflictException('User with this email or username already exists');
    const password = await bcrypt.hash(data.password || 'password123', 10);
    const user = new User();
    Object.assign(user, data);
    user.password = password;
    user.emailVerified = data.emailVerified !== undefined ? data.emailVerified : true;
    user.emailVerificationToken = uuidv4();
    const saved = await this.usersRepository.save(user);
    await this.auditLogRepository.save({ actorId: adminId, action: 'adminCreateUser', targetId: saved.id, details: { email: data.email } });
    return saved;
  }

  async adminUpdateUser(adminId: string, targetId: string, data: any): Promise<User> {
    const user = await this.usersRepository.findOne({ where: { id: targetId } });
    if (!user) throw new ConflictException('User not found');
    if (data.email) user.email = data.email;
    if (data.username) user.username = data.username;
    if (data.name) user.name = data.name;
    if (data.role) user.role = data.role;
    if (data.status) user.status = data.status;
    if (data.password) user.password = await bcrypt.hash(data.password, 10);
    const saved = await this.usersRepository.save(user);
    await this.auditLogRepository.save({ actorId: adminId, action: 'adminUpdateUser', targetId: saved.id, details: data });
    return saved;
  }

  async adminDeleteUser(adminId: string, targetId: string): Promise<{ deleted: boolean }> {
    const user = await this.usersRepository.findOne({ where: { id: targetId } });
    if (!user) throw new ConflictException('User not found');
    await this.usersRepository.remove(user); // hard delete
    await this.auditLogRepository.save({ actorId: adminId, action: 'adminDeleteUser', targetId, details: null });
    return { deleted: true };
  }

  async adminVerifyUser(adminId: string, targetId: string): Promise<User> {
    const user = await this.usersRepository.findOne({ where: { id: targetId } });
    if (!user) throw new ConflictException('User not found');
    user.emailVerified = true;
    const saved = await this.usersRepository.save(user);
    await this.auditLogRepository.save({ actorId: adminId, action: 'adminVerifyUser', targetId, details: null });
    return saved;
  }

  // ---- AI TOKEN USAGE TRACKING ----

  private getWeekStart(date = new Date()): Date {
    const d = new Date(date);
    d.setUTCHours(0, 0, 0, 0);
    const day = d.getUTCDay();
    const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
    return new Date(d.setUTCDate(diff));
  }

  async recordTokenUsage(userId: string, data: { agentId: string, agentName: string, agentCategory?: string, promptTokens: number, completionTokens: number }) {
    if (!data.promptTokens && !data.completionTokens) return;

    const user = await this.usersRepository.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const usage = this.tokenUsageRepository.create({
      user,
      agentId: data.agentId || 'assistant',
      agentName: data.agentName || 'Co-pilot',
      agentCategory: data.agentCategory || null,
      promptTokens: data.promptTokens || 0,
      completionTokens: data.completionTokens || 0,
      totalTokens: (data.promptTokens || 0) + (data.completionTokens || 0),
      weekStart: this.getWeekStart(),
    });

    await this.tokenUsageRepository.save(usage);
    return usage;
  }

  async getUserTokenUsage(userId: string) {
    const user = await this.usersRepository.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const weekStart = this.getWeekStart();
    const records = await this.tokenUsageRepository.find({
      where: { user: { id: userId }, weekStart },
      order: { createdAt: 'DESC' }
    });

    // Calculate limit
    const baseLimit = user.tokenLimitOverride !== null && user.tokenLimitOverride !== undefined
      ? user.tokenLimitOverride
      : 100000;
    const limit = baseLimit + (user.tokenLimitAdjustment || 0);

    // Group by agent
    const agentStats = new Map<string, { name: string, category: string, tokens: number, invocations: number }>();
    let totalUsed = 0;

    for (const record of records) {
      if (!agentStats.has(record.agentId)) {
        agentStats.set(record.agentId, {
          name: record.agentName,
          category: record.agentCategory || 'assistant',
          tokens: 0,
          invocations: 0
        });
      }
      const stat = agentStats.get(record.agentId)!;
      stat.tokens += record.totalTokens;
      stat.invocations += 1;
      totalUsed += record.totalTokens;
    }

    return {
      limit,
      totalUsed,
      weekStart,
      nextReset: new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000),
      agents: Array.from(agentStats.entries()).map(([id, stats]) => ({
        id,
        ...stats,
        percentage: totalUsed > 0 ? (stats.tokens / totalUsed) * 100 : 0
      }))
    };
  }

  async adminSetTokenLimit(adminId: string, targetId: string, limit: number | null, adjustment: number = 0) {
    const user = await this.usersRepository.findOne({ where: { id: targetId } });
    if (!user) throw new NotFoundException('User not found');

    user.tokenLimitOverride = limit;
    user.tokenLimitAdjustment = adjustment;
    await this.usersRepository.save(user);

    await this.auditLogRepository.save({
      actorId: adminId,
      action: 'adminSetTokenLimit',
      targetId,
      details: { limit, adjustment }
    });

    return { success: true, limit, adjustment };
  }
}

