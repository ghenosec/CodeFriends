import { IsString, MaxLength, MinLength } from 'class-validator';

export class SendFriendRequestDto {
  @IsString()
  @MinLength(2)
  @MaxLength(39)
  username!: string;
}
