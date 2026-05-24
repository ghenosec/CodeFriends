import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { sanitizePresencePayload } from '@codefriends/shared';
import { toFriendSummary, toPresencePayload } from '../common/presenters';
import { RealtimeService } from '../gateway/realtime.service';
import { PrismaService } from '../prisma/prisma.service';
import { UpdatePresenceDto } from './dto/update-presence.dto';

@Injectable()
export class PresenceService implements OnModuleInit, OnModuleDestroy {
  private stalePresenceTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService
  ) {}

  onModuleInit(): void {
    this.stalePresenceTimer = setInterval(() => {
      void this.markStaleUsersOffline();
    }, 60_000);
  }

  onModuleDestroy(): void {
    if (this.stalePresenceTimer) {
      clearInterval(this.stalePresenceTimer);
    }
  }

  async markOnline(userId: string) {
    return this.updatePresence(userId, {
      status: 'online',
      activityType: 'none',
      activityText: null,
      isDebugging: false,
      isIdle: false
    });
  }

  async updatePresence(userId: string, dto: UpdatePresenceDto) {
    const payload = sanitizePresencePayload(dto);
    const now = new Date();
    const previousPresence = await this.prisma.presence.findUnique({
      where: { userId }
    });

    const presence = await this.prisma.presence.upsert({
      where: { userId },
      create: {
        userId,
        status: payload.status,
        activityType: payload.activityType,
        activityText: payload.activityText,
        language: payload.language,
        isDebugging: payload.isDebugging,
        isIdle: payload.isIdle,
        lastPingAt: now
      },
      update: {
        status: payload.status,
        activityType: payload.activityType,
        activityText: payload.activityText,
        language: payload.language,
        isDebugging: payload.isDebugging,
        isIdle: payload.isIdle,
        lastPingAt: now
      }
    });

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        status: payload.status,
        lastSeenAt: payload.status === 'offline' ? now : undefined
      }
    });

    await this.notifyFriendsAboutPresence(userId, toPresencePayload(presence), previousPresence?.status ?? 'offline');
    return toPresencePayload(presence);
  }

  async markOffline(userId: string) {
    const now = new Date();
    const previousPresence = await this.prisma.presence.findUnique({
      where: { userId }
    });

    const presence = await this.prisma.presence.upsert({
      where: { userId },
      create: {
        userId,
        status: 'offline',
        activityType: 'none',
        activityText: null,
        language: null,
        isDebugging: false,
        isIdle: false,
        lastPingAt: now
      },
      update: {
        status: 'offline',
        activityType: 'none',
        activityText: null,
        language: null,
        isDebugging: false,
        isIdle: false,
        lastPingAt: now
      }
    });

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        status: 'offline',
        lastSeenAt: now
      }
    });

    await this.notifyFriendsAboutPresence(userId, toPresencePayload(presence), previousPresence?.status ?? 'offline');
    return toPresencePayload(presence);
  }

  async listFriendsPresence(userId: string) {
    const friendships = await this.prisma.friendship.findMany({
      where: { userId },
      orderBy: { friend: { username: 'asc' } },
      include: {
        friend: {
          include: {
            presence: true
          }
        }
      }
    });

    return friendships.map((friendship) => toFriendSummary(friendship.friend, friendship.friend.presence));
  }

  private async markStaleUsersOffline(): Promise<void> {
    const staleSince = new Date(Date.now() - 2 * 60_000);
    const stalePresences = await this.prisma.presence.findMany({
      where: {
        status: { not: 'offline' },
        lastPingAt: { lt: staleSince }
      }
    });

    for (const presence of stalePresences) {
      await this.markOffline(presence.userId);
    }
  }

  private async notifyFriendsAboutPresence(userId: string, presence: unknown, previousStatus: string): Promise<void> {
    const friendIds = await this.getFriendIds(userId);
    const payload = {
      userId,
      presence
    };

    this.realtime.emitToUsers(friendIds, 'presence:changed', payload);

    const status = typeof presence === 'object' && presence && 'status' in presence
      ? String((presence as { status: string }).status)
      : 'offline';

    if (previousStatus === 'offline' && status !== 'offline') {
      this.realtime.emitToUsers(friendIds, 'friend:online', payload);
    }

    if (previousStatus !== 'offline' && status === 'offline') {
      this.realtime.emitToUsers(friendIds, 'friend:offline', payload);
    }
  }

  private async getFriendIds(userId: string): Promise<string[]> {
    const friendships = await this.prisma.friendship.findMany({
      where: { userId },
      select: { friendId: true }
    });

    return friendships.map((friendship) => friendship.friendId);
  }
}
