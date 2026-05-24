import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { toFriendRequestSummary, toFriendSummary } from '../common/presenters';
import { RealtimeService } from '../gateway/realtime.service';
import { PrismaService } from '../prisma/prisma.service';
import { SendFriendRequestDto } from './dto/send-friend-request.dto';

@Injectable()
export class FriendsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService
  ) {}

  async sendRequest(senderId: string, dto: SendFriendRequestDto) {
    const receiver = await this.prisma.user.findUnique({
      where: { username: dto.username.trim() }
    });

    if (!receiver) {
      throw new NotFoundException('Usuario nao encontrado.');
    }

    if (receiver.id === senderId) {
      throw new BadRequestException('Voce nao pode adicionar a si mesmo.');
    }

    const existingFriendship = await this.prisma.friendship.findUnique({
      where: {
        userId_friendId: {
          userId: senderId,
          friendId: receiver.id
        }
      }
    });

    if (existingFriendship) {
      throw new ConflictException('Esse usuario ja esta na sua lista de amigos.');
    }

    const duplicateRequest = await this.prisma.friendRequest.findFirst({
      where: {
        status: 'pending',
        OR: [
          { senderId, receiverId: receiver.id },
          { senderId: receiver.id, receiverId: senderId }
        ]
      }
    });

    if (duplicateRequest) {
      throw new ConflictException('Ja existe uma solicitacao pendente entre voces.');
    }

    const request = await this.prisma.friendRequest.create({
      data: {
        senderId,
        receiverId: receiver.id
      },
      include: {
        sender: true,
        receiver: true
      }
    });
    const summary = toFriendRequestSummary(request);

    this.realtime.emitToUser(receiver.id, 'friend:request:received', summary);
    return summary;
  }

  async listRequests(userId: string) {
    const [incoming, outgoing] = await Promise.all([
      this.prisma.friendRequest.findMany({
        where: { receiverId: userId, status: 'pending' },
        orderBy: { createdAt: 'desc' },
        include: { sender: true, receiver: true }
      }),
      this.prisma.friendRequest.findMany({
        where: { senderId: userId, status: 'pending' },
        orderBy: { createdAt: 'desc' },
        include: { sender: true, receiver: true }
      })
    ]);

    return {
      incoming: incoming.map(toFriendRequestSummary),
      outgoing: outgoing.map(toFriendRequestSummary)
    };
  }

  async acceptRequest(userId: string, requestId: string) {
    const request = await this.prisma.friendRequest.findFirst({
      where: {
        id: requestId,
        receiverId: userId,
        status: 'pending'
      },
      include: { sender: true, receiver: true }
    });

    if (!request) {
      throw new NotFoundException('Solicitacao pendente nao encontrada.');
    }

    const accepted = await this.prisma.$transaction(async (tx) => {
      const updatedRequest = await tx.friendRequest.update({
        where: { id: requestId },
        data: { status: 'accepted' },
        include: { sender: true, receiver: true }
      });

      await tx.friendship.createMany({
        data: [
          { userId: request.senderId, friendId: request.receiverId },
          { userId: request.receiverId, friendId: request.senderId }
        ],
        skipDuplicates: true
      });

      return updatedRequest;
    });
    const summary = toFriendRequestSummary(accepted);

    this.realtime.emitToUser(request.senderId, 'friend:request:accepted', summary);
    this.realtime.emitToUser(request.senderId, 'presence:changed', { userId });
    this.realtime.emitToUser(userId, 'presence:changed', { userId: request.senderId });

    return summary;
  }

  async rejectRequest(userId: string, requestId: string) {
    const request = await this.prisma.friendRequest.findFirst({
      where: {
        id: requestId,
        receiverId: userId,
        status: 'pending'
      },
      include: { sender: true, receiver: true }
    });

    if (!request) {
      throw new NotFoundException('Solicitacao pendente nao encontrada.');
    }

    const rejected = await this.prisma.friendRequest.update({
      where: { id: requestId },
      data: { status: 'rejected' },
      include: { sender: true, receiver: true }
    });

    return toFriendRequestSummary(rejected);
  }

  async listFriends(userId: string) {
    const friendships = await this.prisma.friendship.findMany({
      where: { userId },
      orderBy: { friend: { username: 'asc' } },
      include: {
        friend: {
          include: { presence: true }
        }
      }
    });

    return friendships.map((friendship) => toFriendSummary(friendship.friend, friendship.friend.presence));
  }

  async removeFriend(userId: string, friendId: string) {
    await this.prisma.friendship.deleteMany({
      where: {
        OR: [
          { userId, friendId },
          { userId: friendId, friendId: userId }
        ]
      }
    });

    return { ok: true };
  }
}
