import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Get,
  Put,
  UseGuards,
  Req,
  Param,
  Delete,
  Query,
  Patch,
  ForbiddenException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import {
  RegisterDto,
  LoginDto,
  AuthResponseDto,
  ProfileUpdateDto,
  CreateAgentHistoryDto,
  UpdateAgentHistoryDto,
} from './dto/auth.dto';
import { CreateChatSessionDto, UpdateChatSessionDto } from './dto/chat.dto';
import { Request } from 'express';
import { AuthGuard } from '@nestjs/passport';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() registerDto: RegisterDto): Promise<AuthResponseDto> {
    return this.authService.register(registerDto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto): Promise<AuthResponseDto> {
    return this.authService.login(loginDto);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('profile')
  async getProfile(@Req() req: Request) {
    return this.authService.getProfile(req.user);
  }

  @UseGuards(AuthGuard('jwt'))
  @Put('profile')
  async updateProfile(
    @Req() req: Request,
    @Body() updateDto: ProfileUpdateDto
  ) {
    return this.authService.updateProfile(req.user, updateDto);
  }

  @Post('google')
  @HttpCode(HttpStatus.OK)
  async googleLogin(
    @Body() body: { idToken: string }
  ): Promise<AuthResponseDto> {
    return this.authService.googleLogin(body.idToken);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('link-google')
  async linkGoogle(@Req() req: Request, @Body() body: { idToken: string }) {
    return this.authService.linkGoogleAccount(req.user, body.idToken);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('history')
  async getHistory(@Req() req: Request) {
    return this.authService.getHistory(req.user);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('history/:id')
  async getHistoryById(@Req() req: Request, @Param('id') id: string) {
    return this.authService.getHistoryById(req.user, id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('history')
  async createHistory(
    @Req() req: Request,
    @Body() body: CreateAgentHistoryDto
  ) {
    return this.authService.createHistory(req.user, body);
  }

  @UseGuards(AuthGuard('jwt'))
  @Put('history/:id')
  async updateHistory(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: UpdateAgentHistoryDto
  ) {
    return this.authService.updateHistory(req.user, id, body);
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('history/:id')
  async deleteHistory(@Req() req: Request, @Param('id') id: string) {
    return this.authService.deleteHistory(req.user, id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('history')
  async clearAllHistory(@Req() req: Request) {
    return this.authService.clearAllAgentHistory(req.user);
  }

  // Chat Session Endpoints
  @UseGuards(AuthGuard('jwt'))
  @Get('chats')
  async getChatSessions(@Req() req: Request) {
    return this.authService.getChatSessions(req.user);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('chats/:id')
  async getChatSessionById(
    @Req() req: Request, 
    @Param('id') id: string,
    @Query('limit') limit?: number,
    @Query('before') before?: string
  ) {
    return this.authService.getChatSessionById(req.user, id, limit, before);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('chats')
  async createChatSession(
    @Req() req: Request,
    @Body() body: CreateChatSessionDto
  ) {
    return this.authService.createChatSession(req.user, body);
  }

  @UseGuards(AuthGuard('jwt'))
  @Put('chats/:id')
  async updateChatSession(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: UpdateChatSessionDto
  ) {
    return this.authService.updateChatSession(req.user, id, body);
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('chats/:id')
  async deleteChatSession(@Req() req: Request, @Param('id') id: string) {
    return this.authService.deleteChatSession(req.user, id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('chats')
  async clearAllChatSessions(@Req() req: Request) {
    return this.authService.clearAllChatSessions(req.user);
  }

  // --- Group Chat Invite/Remove ---
  @UseGuards(AuthGuard('jwt'))
  @Post('chats/:id/invite')
  async inviteToGroupChat(@Req() req: Request, @Param('id') id: string, @Body('friendId') friendId: string) {
    return this.authService.inviteToGroupChat(req.user, id, friendId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('chats/:id/remove')
  async removeFromGroupChat(@Req() req: Request, @Param('id') id: string, @Body('targetId') targetId: string) {
    return this.authService.removeFromGroupChat(req.user, id, targetId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('chats/:id/promote')
  async promoteToAdmin(@Req() req: Request, @Param('id') id: string, @Body('targetId') targetId: string) {
    return this.authService.promoteToAdmin(req.user, id, targetId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('chats/:id/demote')
  async demoteAdmin(@Req() req: Request, @Param('id') id: string, @Body('targetId') targetId: string) {
    return this.authService.demoteAdmin(req.user, id, targetId);
  }

  @Get('verify-email')
  async verifyEmail(@Query('token') token: string) {
    return this.authService.verifyEmail(token);
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('me')
  async deleteAccount(@Req() req: Request) {
    return this.authService.deleteAccount(req.user);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('logout-all')
  async logoutAllDevices(@Req() req: Request) {
    return this.authService.logoutAllDevices(req.user);
  }

  @Post('resend-verification')
  async resendVerification(@Body('email') email: string) {
    return this.authService.resendVerificationEmail(email);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('friends/add')
  async addFriend(@Req() req: Request, @Body('username') username: string) {
    return this.authService.addFriend(req.user, username);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('friends/remove')
  async removeFriend(@Req() req: Request, @Body('username') username: string) {
    return this.authService.removeFriend(req.user, username);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('friends')
  async listFriends(@Req() req: Request) {
    return this.authService.listFriends(req.user);
  }

  // --- Friend Request System ---

  @UseGuards(AuthGuard('jwt'))
  @Post('friend-requests/send')
  async sendFriendRequest(@Req() req: Request, @Body('username') username: string) {
    return this.authService.sendFriendRequest(req.user, username);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('friend-requests/respond')
  async respondToFriendRequest(@Req() req: Request, @Body('requestId') requestId: string, @Body('accept') accept: boolean) {
    return this.authService.respondToFriendRequest(req.user, requestId, accept);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('friend-requests/cancel')
  async cancelFriendRequest(@Req() req: Request, @Body('requestId') requestId: string) {
    return this.authService.cancelFriendRequest(req.user, requestId);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('friend-requests/incoming')
  async listIncomingFriendRequests(@Req() req: Request) {
    return this.authService.listIncomingFriendRequests(req.user);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('friend-requests/outgoing')
  async listOutgoingFriendRequests(@Req() req: Request) {
    return this.authService.listOutgoingFriendRequests(req.user);
  }

  @Get('users/search')
  async searchUsers(@Query('username') username: string) {
    return this.authService.searchUsers(username);
  }
  // --- AI TOKEN USAGE TRACKING ---

  @UseGuards(AuthGuard('jwt'))
  @Get('usage/me')
  async getMyTokenUsage(@Req() req: Request) {
    return this.authService.getUserTokenUsage((req.user as any).userId);
  }

  // Called internally by the Gateway
  @Post('usage/record')
  async recordTokenUsage(@Body() body: { userId: string; agentId: string; agentName: string; agentCategory?: string; promptTokens: number; completionTokens: number }) {
    return this.authService.recordTokenUsage(body.userId, body);
  }

  // Admin Endpoints for Token Limits
  @UseGuards(AuthGuard('jwt'))
  @Patch('sys-admin/users/:id/token-limit')
  async adminSetTokenLimit(@Req() req: Request, @Param('id') targetId: string, @Body() body: { limit: number | null, adjustment?: number }) {
    if ((req.user as any).role !== 'admin' && (req.user as any).role !== 'staff') {
      throw new ForbiddenException('Forbidden');
    }
    return this.authService.adminSetTokenLimit((req.user as any).userId, targetId, body.limit, body.adjustment || 0);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('sys-admin/users/:id/usage')
  async adminGetUserUsage(@Req() req: Request, @Param('id') targetId: string) {
    if ((req.user as any).role !== 'admin' && (req.user as any).role !== 'staff') {
      throw new ForbiddenException('Forbidden');
    }
    return this.authService.getUserTokenUsage(targetId);
  }
}
