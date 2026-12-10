import { 
    Injectable,
    Logger,
    NotFoundException,
    OnModuleInit,
    BadRequestException,
    ConflictException,
    ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import { SendFriendRequestDto, FriendshipDto } from './friends.dto.js';
import { PublicUserDto  } from '../users/users.dto.js';
import { FriendshipStatus } from '../generated/prisma/enums.js';
import { withAvatarUrl } from '../users/avatar.utils.js';
import { Prisma } from '../generated/prisma/client.js';

const PUBLIC_USER_SELECT = {
  id: true,
  userName: true,
  bio: true,
  createdAt: true,
  avatarUrl: true,
  totalScore: true,
  gamesPlayed: true,
} as const;

const FRIENDSHIP_INCLUDE = {
   user: { select: PUBLIC_USER_SELECT },
   friend: { select: PUBLIC_USER_SELECT } 
} as const;

@Injectable()
export class FriendsService {
    private readonly logger = new Logger(FriendsService.name);
    
    constructor(private readonly prisma: PrismaService) {}
    
    
    async sendRequest(userId: number, friendId: number): Promise<FriendshipDto> {
        if (userId === friendId) {
            throw new BadRequestException;
        }
        const user = await this.prisma.user.findUnique({
            where: { id: friendId },
        });
        if (!user) {
            throw new NotFoundException();
        }
        
        const existingFriend = await this.prisma.friendship.findFirst({
            where: {OR:[ { userId: userId, friendId: friendId }, {
                userId: friendId, friendId: userId }],
            }
        });
        if (existingFriend) {
            throw new ConflictException('You are already friends');
        }
        
        const friendship = await this.prisma.friendship.create({
            data: { userId: userId, friendId: friendId, status: 'PENDING'},
            include: FRIENDSHIP_INCLUDE,
        });
        return this.formatFriendship(friendship);
    }
    
    async acceptRequest(userId: number, requestId: number): Promise<{message: string} & FriendshipDto> {
        const request = await this.prisma.friendship.findUnique({
            where: { id: requestId },
            
        });
        if (!request) {
            throw new NotFoundException('No request found');
        }
        if (request.friendId !== userId) {
            throw new ForbiddenException;
        }
        if (request.status !== 'PENDING') {
            throw new BadRequestException();
        }
        
        const accepted = await this.prisma.friendship.update({
            where: { id: requestId },
            data: { status: 'ACCEPTED'},
            include: FRIENDSHIP_INCLUDE,
        });
        
        return { 
            message: `${accepted.user.userName} has been added to your profile`, 
            ...this.formatFriendship(accepted)
        };
    }
    
    async cancelRequest(userId: number, requestId: number) {
        const previous = await this.prisma.friendship.findUnique({
            where: { id: requestId },
        });
        if (!previous) {
            throw new NotFoundException('No request found');
        }
        if (previous.status !== 'PENDING') {
            throw new BadRequestException();
        }
        if (previous.userId !== userId && previous.friendId !== userId) {
            throw new ForbiddenException('Action not allowed');
        }
        
        await this.prisma.friendship.delete({
            where: { id: requestId },
        });
        return { deleted: true };
    }
    
    async removeFriend(userId: number, friendId: number) {
        if (userId === friendId) {
            throw new BadRequestException;
        }
        const existingFriend = await this.prisma.friendship.findFirst({
            where: {OR:[ { userId: userId, friendId: friendId }, {
                userId: friendId, friendId: userId }],
            }
        });
        if (!existingFriend) {
            throw new NotFoundException('Friend not found');
        }

        const remove = await this.prisma.friendship.delete({
            where: { id: existingFriend.id},
        });
        // message: `${friend.displayName} has been removed from your list`
        return {  deleted: true };
        
    }
    
    async allFriends(userId: number) {
        const user = (await this.usersService.getUserbyId(userId));
        return (await user.populate('friends')).friends;
    }
    
    
    private formatFriendship(friendship: Prisma.FriendshipGetPayload<{include: typeof FRIENDSHIP_INCLUDE}>): FriendshipDto{
        return {...friendship,
            user: withAvatarUrl(friendship.user),
            friend: withAvatarUrl(friendship.friend),
        }
    };
   
}