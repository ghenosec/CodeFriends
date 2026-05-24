import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { toPublicUser } from '../common/presenters';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateMeDto } from './dto/update-me.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId }
    });

    return toPublicUser(user);
  }

  async updateMe(userId: string, dto: UpdateMeDto) {
    try {
      const user = await this.prisma.user.update({
        where: { id: userId },
        data: {
          username: dto.username,
          name: dto.name,
          status: dto.status
        }
      });

      return toPublicUser(user);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Este username ja esta em uso.');
      }

      throw error;
    }
  }

  async searchByUsername(currentUserId: string, username: string) {
    const users = await this.prisma.user.findMany({
      where: {
        id: { not: currentUserId },
        username: {
          contains: username,
          mode: 'insensitive'
        }
      },
      orderBy: { username: 'asc' },
      take: 10
    });

    return users.map(toPublicUser);
  }
}
