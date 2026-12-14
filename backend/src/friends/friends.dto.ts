import { 
    IsInt,
    IsPositive,
} from 'class-validator';
import { Type } from 'class-transformer';
import { FriendshipStatus } from '../generated/prisma/client.js';
import { PublicUserDto } from '../users/users.dto.js';

export class SendFriendRequestDto {
    @IsInt()
    @IsPositive()
    @Type(() => Number)
    friendId: number;
}

export class FriendshipDto {
    id: number;
    status: FriendshipStatus;
    createdAt: Date;
    userId: number;
    friendId: number;
    user?: PublicUserDto;
    friend?: PublicUserDto;
}