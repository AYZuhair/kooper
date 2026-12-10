import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ConfigService } from '@nestjs/config';
import { io, Socket as ClientSocket } from 'socket.io-client';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class ChatProxyGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private userSockets = new Map<string, ClientSocket>();

  constructor(private configService: ConfigService) {}

  handleConnection(client: Socket) {
    console.log(`Gateway Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Gateway Client disconnected: ${client.id}`);
    const internalSocket = this.userSockets.get(client.id);
    if (internalSocket) {
      internalSocket.disconnect();
      this.userSockets.delete(client.id);
    }
  }

  @SubscribeMessage('joinChatRoom')
  handleJoinChatRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { chatId: string; token: string },
  ) {
    this.getInternalSocket(client, data.token).emit('joinChatRoom', data);
  }

  @SubscribeMessage('leaveChatRoom')
  handleLeaveChatRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { chatId: string },
  ) {
    const internalSocket = this.userSockets.get(client.id);
    if (internalSocket) {
      internalSocket.emit('leaveChatRoom', data);
    }
  }

  @SubscribeMessage('sendMessage')
  handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { chatId: string; message: any; token: string },
  ) {
    this.getInternalSocket(client, data.token).emit('sendMessage', data);
  }

  @SubscribeMessage('typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { chatId: string; token: string },
  ) {
    this.getInternalSocket(client, data.token).emit('typing', data);
  }

  @SubscribeMessage('readReceipt')
  handleReadReceipt(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { chatId: string; messageId: string; token: string },
  ) {
    this.getInternalSocket(client, data.token).emit('readReceipt', data);
  }

  private getInternalSocket(client: Socket, token: string): ClientSocket {
    let internalSocket = this.userSockets.get(client.id);
    
    if (!internalSocket || !internalSocket.connected) {
      const serverIp = 'localhost'; // Both services are in the same container
      const authServiceUrl = `http://${serverIp}:${this.configService.get('AUTH_SERVICE_PORT', 3003)}`;
      
      internalSocket = io(authServiceUrl, {
        auth: { token },
        transports: ['websocket', 'polling'],
      });

      // Forward events from internal auth-service back to the original client
      internalSocket.on('newMessage', (data) => client.emit('newMessage', data));
      internalSocket.on('typing', (data) => client.emit('typing', data));
      internalSocket.on('readReceipt', (data) => client.emit('readReceipt', data));
      internalSocket.on('messageEdited', (data) => client.emit('messageEdited', data));
      internalSocket.on('messageDeleted', (data) => client.emit('messageDeleted', data));
      internalSocket.on('messageReacted', (data) => client.emit('messageReacted', data));
      internalSocket.on('userStatusChanged', (data) => client.emit('userStatusChanged', data));

      this.userSockets.set(client.id, internalSocket);
    }
    
    return internalSocket;
  }
}
