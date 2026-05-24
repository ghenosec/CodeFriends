import { Injectable } from '@nestjs/common';
import { Server } from 'socket.io';

@Injectable()
export class RealtimeService {
  private server: Server | null = null;
  private readonly connectionCounts = new Map<string, number>();

  setServer(server: Server): void {
    this.server = server;
  }

  userRoom(userId: string): string {
    return `user:${userId}`;
  }

  addConnection(userId: string): number {
    const nextCount = (this.connectionCounts.get(userId) ?? 0) + 1;
    this.connectionCounts.set(userId, nextCount);
    return nextCount;
  }

  removeConnection(userId: string): number {
    const nextCount = Math.max(0, (this.connectionCounts.get(userId) ?? 1) - 1);

    if (nextCount === 0) {
      this.connectionCounts.delete(userId);
    } else {
      this.connectionCounts.set(userId, nextCount);
    }

    return nextCount;
  }

  emitToUser(userId: string, event: string, payload: unknown): void {
    this.server?.to(this.userRoom(userId)).emit(event, payload);
  }

  emitToUsers(userIds: string[], event: string, payload: unknown): void {
    for (const userId of userIds) {
      this.emitToUser(userId, event, payload);
    }
  }
}
