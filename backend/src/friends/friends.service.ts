import { 
    Injectable,
    Logger,
    NotFoundException,
    OnModuleInit,
    BadRequestException,
    ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import { userIdOf, profileOf } from '../events/socket-auth.js';

export type FriendshipStatus = 'PENDING' | 'ACCEPTED' | 'BLOCKED';

export interface Friendship {
    id: number;
    status: FriendshipStatus;
    userId: number;
    friendId: number;
}

const PUBLIC_USER_SELECT = {
  id: true,
  userName: true,
  bio: true,
  createdAt: true,
  avatarUrl: true,
  totalScore: true,
  gamesPlayed: true,
} as const;
 
@Injectable()
export class FriendsService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await mkdir(AVATAR_DIR, { recursive: true });
  }
  
  async sendRequest(userId: number, friendId: number){
    if (userId === friendId) {
        throw new BadRequestException;
    }
    const user = await this.prisma.user.findUnique({
        where: { id: friendId },
    });
    if (!user) {
        throw new NotFoundException;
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
    });
    return {friendship};
  }

  async 

  async addFriend(userId: number, friendId: number) {
      const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: PUBLIC_USER_SELECT,
    });
      const friend = await userIdOf(friendId);
      user.friends.push(friend.id);
      friend.friends.push(user.id);
      await user.save();
      await friend.save();
      return {
          message: `${friend.displayName} has been added to your profile`,
          friendId
        }
    }

    async allFriends(userId: number) {
        const user = (await this.usersService.getUserbyId(userId));
        return (await user.populate('friends')).friends;
    }

    async removeFriend(userId: number, friendId: number) {
        const user = await this.userModel.findByIdAndUpdate(userId, { $pull: { friends: friendId } }, { new: true });
        const friend = await this.userModel.findByIdAndUpdate(friendId, { $pull: { friends: userId } }, { new: true });
        return { message: `${friend.displayName} has been removed from your list`, friendId }
    
    }

    async listOfNonFriends(userId: number) {
        const users = await this.userModel.find({ _id: { $ne: userId } });
        const friends = await this.userModel.findById(userId);
        return users.filter(user => !friends.friends.includes(user._id))


    }
}

