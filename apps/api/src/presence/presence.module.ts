import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RealtimeModule } from '../gateway/realtime.module';
import { PresenceController } from './presence.controller';
import { PresenceService } from './presence.service';

@Module({
  imports: [AuthModule, RealtimeModule],
  controllers: [PresenceController],
  providers: [PresenceService],
  exports: [PresenceService]
})
export class PresenceModule {}
