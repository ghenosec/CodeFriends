import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PRESENCE_STATUSES } from '@codefriends/shared';

export class UpdateMeDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(39)
  username?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsIn([...PRESENCE_STATUSES])
  status?: string;
}
