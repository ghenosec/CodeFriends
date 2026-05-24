import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequestUser } from '../auth/auth.types';
import { SendFriendRequestDto } from './dto/send-friend-request.dto';
import { FriendsService } from './friends.service';

@Controller('friends')
@UseGuards(JwtAuthGuard)
export class FriendsController {
  constructor(private readonly friendsService: FriendsService) {}

  @Post('request')
  sendRequest(@CurrentUser() user: RequestUser, @Body() dto: SendFriendRequestDto) {
    return this.friendsService.sendRequest(user.userId, dto);
  }

  @Get('requests')
  listRequests(@CurrentUser() user: RequestUser) {
    return this.friendsService.listRequests(user.userId);
  }

  @Post('requests/:id/accept')
  acceptRequest(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.friendsService.acceptRequest(user.userId, id);
  }

  @Post('requests/:id/reject')
  rejectRequest(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.friendsService.rejectRequest(user.userId, id);
  }

  @Get()
  listFriends(@CurrentUser() user: RequestUser) {
    return this.friendsService.listFriends(user.userId);
  }

  @Delete(':id')
  removeFriend(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.friendsService.removeFriend(user.userId, id);
  }
}
