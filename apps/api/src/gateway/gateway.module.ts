import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { FriendsModule } from '../friends/friends.module';
import { PresenceModule } from '../presence/presence.module';
import { RealtimeModule } from './realtime.module';
import { PresenceGateway } from './presence.gateway';

@Module({
  imports: [AuthModule, FriendsModule, PresenceModule, RealtimeModule],
  providers: [PresenceGateway]
})
export class GatewayModule {}
