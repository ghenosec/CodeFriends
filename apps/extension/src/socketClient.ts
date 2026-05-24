import * as vscode from 'vscode';
import { io, Socket } from 'socket.io-client';
import { PresencePayload } from '@codefriends/shared';
import { AuthService } from './authService';
import { getApiUrl } from './config';

export class SocketClient {
  private socket: Socket | undefined;
  private readonly onRealtimeEventEmitter = new vscode.EventEmitter<void>();
  readonly onRealtimeEvent = this.onRealtimeEventEmitter.event;

  constructor(private readonly auth: AuthService) {}

  async connect(): Promise<void> {
    const token = await this.auth.getToken();

    if (!token) {
      this.disconnect();
      return;
    }

    if (this.socket?.connected) {
      return;
    }

    this.socket = io(`${getApiUrl()}/presence`, {
      auth: { token },
      transports: ['websocket']
    });

    const refreshEvents = [
      'presence:changed',
      'friend:online',
      'friend:offline',
      'friend:request:received',
      'friend:request:accepted'
    ];

    for (const event of refreshEvents) {
      this.socket.on(event, () => this.onRealtimeEventEmitter.fire());
    }

    this.socket.on('connect_error', (error) => {
      console.error('CodeFriends socket error', error.message);
    });
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = undefined;
  }

  async updatePresence(payload: PresencePayload): Promise<void> {
    await this.connect();
    this.socket?.emit('presence:update', payload);
  }

  async markIdle(): Promise<void> {
    await this.connect();
    this.socket?.emit('presence:idle');
  }

  markOffline(): void {
    this.socket?.emit('presence:offline');
    this.disconnect();
  }
}
