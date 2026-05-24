import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { JwtUser } from '../auth/auth.types';
import { FriendsService } from '../friends/friends.service';
import { PresenceService } from '../presence/presence.service';
import { UpdatePresenceDto } from '../presence/dto/update-presence.dto';
import { RealtimeService } from './realtime.service';

type AuthenticatedSocket = Socket & {
  data: {
    userId?: string;
    username?: string;
  };
};

@WebSocketGateway({
  namespace: '/presence',
  cors: {
    origin: true,
    credentials: true
  }
})
export class PresenceGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly friendsService: FriendsService,
    private readonly presenceService: PresenceService,
    private readonly realtime: RealtimeService
  ) {}

  afterInit(server: Server): void {
    this.realtime.setServer(server);
  }

  async handleConnection(client: AuthenticatedSocket): Promise<void> {
    try {
      const token = this.extractToken(client);
      const payload = await this.jwtService.verifyAsync<JwtUser>(token);

      client.data.userId = payload.sub;
      client.data.username = payload.username;
      client.join(this.realtime.userRoom(payload.sub));

      const connectionCount = this.realtime.addConnection(payload.sub);
      if (connectionCount === 1) {
        await this.presenceService.markOnline(payload.sub);
      }
    } catch {
      client.emit('error', { message: 'Autenticacao WebSocket invalida.' });
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: AuthenticatedSocket): Promise<void> {
    const userId = client.data.userId;
    if (!userId) {
      return;
    }

    const remainingConnections = this.realtime.removeConnection(userId);
    if (remainingConnections === 0) {
      await this.presenceService.markOffline(userId);
    }
  }

  @SubscribeMessage('presence:update')
  updatePresence(@ConnectedSocket() client: AuthenticatedSocket, @MessageBody() payload: UpdatePresenceDto) {
    return this.presenceService.updatePresence(this.requireUserId(client), payload);
  }

  @SubscribeMessage('presence:idle')
  markIdle(@ConnectedSocket() client: AuthenticatedSocket) {
    return this.presenceService.updatePresence(this.requireUserId(client), {
      status: 'idle',
      activityType: 'idle',
      activityText: 'Inativo ha 10 minutos',
      isIdle: true,
      isDebugging: false
    });
  }

  @SubscribeMessage('presence:offline')
  markOffline(@ConnectedSocket() client: AuthenticatedSocket) {
    return this.presenceService.markOffline(this.requireUserId(client));
  }

  @SubscribeMessage('friends:list')
  listFriends(@ConnectedSocket() client: AuthenticatedSocket) {
    return this.friendsService.listFriends(this.requireUserId(client));
  }

  @SubscribeMessage('friend:request:send')
  sendFriendRequest(@ConnectedSocket() client: AuthenticatedSocket, @MessageBody() payload: { username: string }) {
    return this.friendsService.sendRequest(this.requireUserId(client), payload);
  }

  @SubscribeMessage('friend:request:accept')
  acceptFriendRequest(@ConnectedSocket() client: AuthenticatedSocket, @MessageBody() payload: { requestId: string }) {
    return this.friendsService.acceptRequest(this.requireUserId(client), payload.requestId);
  }

  private extractToken(client: Socket): string {
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.length > 0) {
      return authToken;
    }

    const authorization = client.handshake.headers.authorization;
    if (typeof authorization === 'string' && authorization.startsWith('Bearer ')) {
      return authorization.slice('Bearer '.length);
    }

    throw new Error('Missing token');
  }

  private requireUserId(client: AuthenticatedSocket): string {
    if (!client.data.userId) {
      throw new Error('Socket sem usuario autenticado.');
    }

    return client.data.userId;
  }
}
