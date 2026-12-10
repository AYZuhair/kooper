import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { UseGuards } from '@nestjs/common';
import { WsJwtGuard } from './guards/ws-jwt.guard';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { Message } from './entities/message.entity';
import { AuthService } from './auth.service';

interface ChatMessage {
  id: string;
  agentId: string;
  agentName: string;
  sender: string;
  text: string;
  createdAt: string;
  senderId?: string;
  mediaUrl?: string;
  replyToMessageId?: string;
}

interface JoinChatRoomDto {
  chatId: string;
  token: string;
}

interface SendMessageDto {
  chatId: string;
  message: ChatMessage;
  token: string;
}

@WebSocketGateway({
  cors: {
    origin: (origin, callback) => {
      const serverIp = process.env.SERVER_IP || 'localhost';
      const allowedOrigins = [
        `http://${serverIp}:4200`,
        `http://${serverIp}:3000`,
        'http://localhost:4200',
        'http://localhost:3000'
      ];
      if (!origin || allowedOrigins.indexOf(origin) !== -1) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    transports: ['websocket'],
  },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private userSockets = new Map<string, Socket>();
  private chatRooms = new Map<string, Set<string>>(); // chatId -> Set of userIds

  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
    private httpService: HttpService,
    private authService: AuthService
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth.token || client.handshake.headers.authorization?.replace('Bearer ', '');
      
      if (!token) {
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify(token, {
        secret: this.configService.get('JWT_SECRET'),
      });

      const userId = payload.sub;
      this.userSockets.set(userId, client);
      client.data.userId = userId;

      // Update online status in DB
      await this.authService.setUserOnlineStatus(userId, true);
      await this.broadcastStatusChange(userId, true);

      // Auto-join individual notification channel and all existing chat rooms
      await client.join(`user_${userId}`);
      
      const sessions = await this.authService.getChatSessions({ userId });
      for (const session of sessions) {
        await client.join(session.id);
      }

      console.log(`User ${userId} connected and joined ${sessions.length} rooms`);
    } catch (error) {
      console.error('WebSocket connection error:', error);
      client.disconnect();
    }
  }

  async handleDisconnect(client: Socket) {
    const userId = client.data.userId;
    if (userId) {
      this.userSockets.delete(userId);
      await this.authService.setUserOnlineStatus(userId, false);
      await this.broadcastStatusChange(userId, false);
      console.log(`User ${userId} disconnected`);
    }
  }

  private async broadcastStatusChange(userId: string, isOnline: boolean) {
    try {
      const friends = await this.authService.listFriends({ userId });
      for (const friend of friends) {
        const friendSocket = this.userSockets.get(friend.id);
        if (friendSocket) {
          friendSocket.emit('userStatusChanged', {
            userId: userId,
            online: isOnline
          });
        }
      }
    } catch (err) {
      console.error('Error broadcasting status change:', err);
    }
  }

  @SubscribeMessage('joinChatRoom')
  async handleJoinChatRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: JoinChatRoomDto,
  ) {
    try {
      const payload = this.jwtService.verify(data.token, {
        secret: this.configService.get('JWT_SECRET'),
      });
      const userId = payload.sub;

      // Join the room
      await client.join(data.chatId);
      
      console.log(`User ${userId} joined chat room ${data.chatId}`);
      client.emit('joinedChatRoom', { chatId: data.chatId });
    } catch (error) {
      console.error('Error joining chat room:', error);
      client.emit('error', { message: 'Failed to join chat room' });
    }
  }

  @SubscribeMessage('leaveChatRoom')
  async handleLeaveChatRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { chatId: string },
  ) {
    const userId = client.data.userId;
    if (userId) {
      await client.leave(data.chatId);
      console.log(`User ${userId} left chat room ${data.chatId}`);
    }
  }

  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: SendMessageDto,
  ) {
    try {
      const userId = client.data.userId;
      if (!userId) {
        client.emit('error', { message: 'Session expired or invalid' });
        return;
      }

      const senderId = userId; // Strictly use JWT identity to prevent spoofing

      // Internal check
      const chat = await this.authService.getChatSessionById({ userId }, data.chatId);
      if (!chat) {
        client.emit('error', { message: 'Access denied to chat room' });
        return;
      }

      // Save new message using AuthService
      const savedMsg = await this.authService.saveMessage({
        chatSessionId: data.chatId,
        senderId: senderId,
        content: data.message.text,
        mediaUrl: data.message.mediaUrl,
        replyToMessageId: data.message.replyToMessageId
      });

      // Broadcast formatted DTO
      const messageDto = this.authService.messageToDto(savedMsg);

      // 1. Broadcast to the main chat room ID
      this.server.to(data.chatId).emit('newMessage', {
        chatId: data.chatId,
        message: messageDto,
      });

      // 2. Broadcast to each participant individually (for global notifications on Home/History)
      if (chat.participants && chat.participants.length > 0) {
        chat.participants.forEach(participant => {
          this.server.to(`user_${participant.id}`).emit('newMessage', {
            chatId: data.chatId,
            message: messageDto,
          });
        });
      }
      
      console.log(`Universal broadcast for ${data.chatId} to ${chat.participants.length} participants.`);

      // If this is a group chat and the message is from a person, generate AI response
      if (chat.isGroup && data.message.sender !== 'ai' && chat.agentIds && chat.agentIds.length > 0) {
        this.generateAIResponseForGroupChat(data.chatId, data.message, data.token, chat);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      client.emit('error', { message: 'Failed to send message' });
    }
  }

  private async generateAIResponseForGroupChat(chatId: string, userMessage: ChatMessage, token: string, chat: any) {
    try {
      // Prepare the prompt for AI response
      let prompt = userMessage.text;
      if (userMessage.agentId) {
        // If there's a specific agent, use its prompt template
        const serverIp = this.configService.get('SERVER_IP', 'localhost');
        const agentResponse = await firstValueFrom(
          this.httpService.get(`http://${serverIp}:${this.configService.get('AGENT_SERVICE_PORT', 3001)}/api/agents/${userMessage.agentId}`)
        );
        if (agentResponse.data && agentResponse.data.promptTemplate) {
          prompt = agentResponse.data.promptTemplate.replace(/\{input\}/g, userMessage.text);
        }
      } else {
        // Default AI assistant prompt
        prompt = `You are a helpful, friendly AI assistant in a group chat. Answer the user's questions conversationally. User says: ${userMessage.text}`;
      }

      // Prepare conversation history
      const history = chat.messages.slice(-10).map((m: any) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.sender === 'ai' && m.agentId ? `[Agent Output] ${m.text}` : m.text,
      }));

      const serverIp = this.configService.get('SERVER_IP', 'localhost');
      // Generate AI response via generation service
      const generationResponse = await firstValueFrom(
        this.httpService.post(
          `http://${serverIp}:${this.configService.get('GENERATION_SERVICE_PORT', 3002)}/api/generate`,
          { prompt, history },
          { headers: { Authorization: `Bearer ${token}` } }
        )
      );

      if (generationResponse.data && generationResponse.data.content) {
        const aiMessage: ChatMessage = {
          id: Math.random().toString(36).substring(2, 10) + Date.now().toString(36),
          agentId: userMessage.agentId,
          agentName: userMessage.agentName,
          sender: 'ai',
          senderId: 'ai',
          text: generationResponse.data.content,
          createdAt: new Date().toISOString(),
        };

        // Save AI response using AuthService
        await this.authService.saveAITextMessage({
          chatSessionId: chatId,
          content: aiMessage.text,
        });

        // Broadcast AI response to all users in the chat room
        this.server.to(chatId).emit('newMessage', {
          chatId: chatId,
          message: aiMessage,
        });

        console.log(`AI response sent in group chat ${chatId}`);
      }
    } catch (error) {
      console.error('Error generating AI response for group chat:', error);
    }
  }

  @SubscribeMessage('editMessage')
  async handleEditMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { chatId: string; messageId: string; content: string; token: string },
  ) {
    try {
      const userId = client.data.userId;
      if (!userId) return;

      const chat = await this.authService.getChatSessionById({ userId }, data.chatId);
      if (!chat) return;

      const updatedMessage = await this.authService.editMessage(data.messageId, userId, data.content);
      if (!updatedMessage) {
        client.emit('error', { message: 'Unauthorized or message not found' });
        return;
      }

      this.server.to(data.chatId).emit('messageEdited', {
        chatId: data.chatId,
        messageId: data.messageId,
        content: data.content,
        editHistory: updatedMessage.editHistory
      });
    } catch (error) {
      console.error('Error editing message:', error);
    }
  }

  @SubscribeMessage('deleteMessage')
  async handleDeleteMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { chatId: string; messageId: string; token: string },
  ) {
    try {
      const userId = client.data.userId;
      if (!userId) return;

      const chat = await this.authService.getChatSessionById({ userId }, data.chatId);
      if (!chat) return;

      const deletedMessage = await this.authService.deleteMessage(data.messageId, userId);
      if (!deletedMessage) {
        client.emit('error', { message: 'Unauthorized or message not found' });
        return;
      }

      this.server.to(data.chatId).emit('messageDeleted', {
        chatId: data.chatId,
        messageId: data.messageId
      });
    } catch (error) {
      console.error('Error deleting message:', error);
    }
  }

  @SubscribeMessage('typing')
  async handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { chatId: string; token: string },
  ) {
    try {
      const userId = client.data.userId;
      if (!userId) return;

      const chat = await this.authService.getChatSessionById({ userId }, data.chatId);
      if (!chat) return;

      // Broadcast typing event to everyone in the room except sender
      client.to(data.chatId).emit('typing', {
        chatId: data.chatId,
        userId: userId
      });
    } catch (error) {
      // Ignore errors for typing indicators to keep UI smooth
    }
  }

  @SubscribeMessage('readReceipt')
  async handleReadReceipt(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { chatId: string; messageId: string; token: string },
  ) {
    try {
      const userId = client.data.userId;
      if (!userId) return;

      const chat = await this.authService.getChatSessionById({ userId }, data.chatId);
      if (!chat) return;

      await this.authService.markMessageAsRead(data.messageId, userId);

      this.server.to(data.chatId).emit('readReceipt', {
        chatId: data.chatId,
        messageId: data.messageId,
        userId: userId
      });

      // Special Sync: Also broadcast to the user's personal channel so their other tabs can update badge counts
      this.server.to(`user_${userId}`).emit('readReceipt', {
        chatId: data.chatId,
        messageId: data.messageId,
        userId: userId
      });
    } catch (error) {
      console.error('Error handling read receipt:', error);
    }
  }

  @SubscribeMessage('reactToMessage')
  async handleReactToMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { chatId: string; messageId: string; emoji: string; token: string },
  ) {
    try {
      const userId = client.data.userId;
      if (!userId) return;

      const chat = await this.authService.getChatSessionById({ userId }, data.chatId);
      if (!chat) return;

      const reactedMessage = await this.authService.reactToMessage(data.messageId, userId, data.emoji);
      if (!reactedMessage) return;

      this.server.to(data.chatId).emit('messageReacted', {
        chatId: data.chatId,
        messageId: data.messageId,
        reactions: reactedMessage.reactions
      });
    } catch (error) {
      console.error('Error reacting to message:', error);
    }
  }

  // Method to broadcast messages to specific chat room (called from other services)
  broadcastToChatRoom(chatId: string, event: string, data: any) {
    this.server.to(chatId).emit(event, data);
  }

  // Method to send message to specific user
  sendToUser(userId: string, event: string, data: any) {
    const socket = this.userSockets.get(userId);
    if (socket) {
      socket.emit(event, data);
    }
  }
} 