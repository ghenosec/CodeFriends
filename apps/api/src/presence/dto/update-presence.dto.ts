import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ACTIVITY_TYPES, ActivityType, PRESENCE_STATUSES, PresenceStatus } from '@codefriends/shared';

export class UpdatePresenceDto {
  @IsOptional()
  @IsIn([...PRESENCE_STATUSES])
  status?: PresenceStatus;

  @IsOptional()
  @IsIn([...ACTIVITY_TYPES])
  activityType?: ActivityType;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  activityText?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  language?: string | null;

  @IsOptional()
  @IsBoolean()
  isDebugging?: boolean;

  @IsOptional()
  @IsBoolean()
  isIdle?: boolean;
}
