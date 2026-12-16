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
import { EventsGateway } from '../events/events.gateway.js';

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

// Verrou Postgres sur une paire d'utilisateurs, dans les deux sens (A→B et
// B→A prennent le même), libéré automatiquement à la fin de la transaction.
// $executeRaw : pg_advisory_xact_lock renvoie « void », que $queryRaw ne
// sait pas lire.
function lockPair(
    tx: Prisma.TransactionClient,
    a: number,
    b: number,
): Promise<number> {
    return tx.$executeRaw`SELECT pg_advisory_xact_lock(${Math.min(a, b)}::int4, ${Math.max(a, b)}::int4)`;
}

@Injectable()
export class FriendsService {
    private readonly logger = new Logger(FriendsService.name);
    
    constructor(
        private readonly prisma: PrismaService,
        private readonly eventsGateway: EventsGateway,
    ) {}
    
    
    async sendRequest(userId: number, friendId: number): Promise<FriendshipDto> {
        if (userId === friendId) {
            throw new BadRequestException();
        }

        const user = await this.prisma.user.findUnique({
            where: { id: friendId },
        });
        if (!user) {
            throw new NotFoundException('User not found');
        }
        
        // Vérification et création dans une transaction verrouillée sur la
        // paire (test de charge) : sans verrou, deux demandes croisées A→B
        // et B→A envoyées au même instant passent toutes les deux la
        // vérification et créent deux lignes, et la même demande envoyée
        // deux fois finit en erreur 500 (contrainte d'unicité). Avec le
        // verrou, la seconde attend la fin de la première, voit sa demande
        // et répond 409.
        const friendship = await this.prisma.$transaction(async (tx) => {
            await lockPair(tx, userId, friendId);
            const existingFriend = await tx.friendship.findFirst({
                where: {OR:[ { userId: userId, friendId: friendId }, {
                    userId: friendId, friendId: userId }],
                }
            });
            if (existingFriend) {
                const message = existingFriend.status === 'PENDING'
                ? 'A friend request is already pending'
                : 'You are already friends'
                throw new ConflictException(message);
            }
            return tx.friendship.create({
                data: { userId: userId, friendId: friendId, status: 'PENDING'},
                include: FRIENDSHIP_INCLUDE,
            });
        });

        const formattedFriendship = this.formatFriendship(friendship);

        this.eventsGateway.emitToUser(friendId, 'friend:request_received', formattedFriendship);
        return formattedFriendship;
    }
    
    async acceptRequest(userId: number, requestId: number): Promise<{message: string} & FriendshipDto> {
        // La demande ne passe en ACCEPTED que si elle est encore PENDING et
        // adressée à ce joueur, en une seule requête : de deux acceptations
        // simultanées, une seule réussit (une seule notification), et une
        // demande annulée au même instant n'est jamais acceptée.
        const { count } = await this.prisma.friendship.updateMany({
            where: { id: requestId, friendId: userId, status: 'PENDING' },
            data: { status: 'ACCEPTED' },
        });
        if (count === 0) {
            // rien n'a changé : mêmes réponses qu'avant selon l'état de la demande
            const request = await this.prisma.friendship.findUnique({
                where: { id: requestId },
            });
            if (!request) {
                throw new NotFoundException('No request found');
            }
            if (request.friendId !== userId) {
                throw new ForbiddenException;
            }
            throw new BadRequestException(); // plus PENDING
        }

        const accepted = await this.prisma.friendship.findUnique({
            where: { id: requestId },
            include: FRIENDSHIP_INCLUDE,
        });
        if (!accepted) {
            throw new NotFoundException('No request found'); // retirée juste après
        }

        const formattedFriendship = this.formatFriendship(accepted);

         this.eventsGateway.emitToUser(accepted.userId, 'friend:request_accepted', { 
            message: `${accepted.friend.userName} accepted your friend request`, 
            ...formattedFriendship
        });

        this.eventsGateway.bindFriendship(accepted.userId, accepted.friendId);

        return { 
            message: `${accepted.user.userName} has been added to your profile`, 
            ...formattedFriendship
        };
    }
    
    async cancelRequest(userId: number, requestId: number) {
        // Supprimée seulement si elle est encore PENDING, en une seule
        // requête : une demande acceptée au même instant n'est pas effacée.
        const { count } = await this.prisma.friendship.deleteMany({
            where: {
                id: requestId,
                status: 'PENDING',
                OR: [{ userId: userId }, { friendId: userId }],
            },
        });
        if (count === 0) {
            // rien n'a été supprimé : mêmes réponses qu'avant selon l'état
            const previous = await this.prisma.friendship.findUnique({
                where: { id: requestId },
            });
            if (!previous) {
                throw new NotFoundException('No request found');
            }
            if (previous.status !== 'PENDING') {
                throw new BadRequestException();
            }
            throw new ForbiddenException('Action not allowed');
        }
        return { deleted: true };
    }
    
    async removeFriend(userId: number, friendId: number) {
        if (userId === friendId) {
            throw new BadRequestException;
        }
        const existingFriend = await this.prisma.friendship.findFirst({
            where: {
                status: "ACCEPTED",
                OR:[ { userId: userId, friendId: friendId }, {
                userId: friendId, friendId: userId }],
            }
        });
        if (!existingFriend) {
            throw new NotFoundException('Friend not found');
        }

        // les deux amis se retirent au même instant : un seul effacement
        // réussit, l'autre répond 404 comme si l'amitié n'existait déjà plus
        const { count } = await this.prisma.friendship.deleteMany({
            where: { id: existingFriend.id },
        });
        if (count === 0) {
            throw new NotFoundException('Friend not found');
        }
        
        // message: `${friend.displayName} has been removed from your list`
        // On notifie l'ami supprimé (friendId) pour que sa liste se mette à jour en direct
        this.eventsGateway.emitToUser(friendId, 'friend:removed', {
            friendshipId: existingFriend.id,
            removedByUserId: userId,
        });

        this.eventsGateway.unbindFriendship(userId, friendId);

        return {  deleted: true };
    }

    async getReceivedRequests(userId: number): Promise<FriendshipDto[]> {
        const findRequest = await this.prisma.friendship.findMany({
                where: { 
                    friendId: userId,
                    status: 'PENDING',
                },
                orderBy: { createdAt: 'desc'},//affiche plus recent first
                include: FRIENDSHIP_INCLUDE,
            });

        return findRequest.map(this.formatFriendship.bind(this));
    }

    async getSentRequests(userId: number): Promise<FriendshipDto[]> {
        const findRequest = await this.prisma.friendship.findMany({
                where: { 
                    userId: userId,
                    status: 'PENDING',
                },
                orderBy: { createdAt: 'desc'},
                include: FRIENDSHIP_INCLUDE,
            });

        return findRequest.map(this.formatFriendship.bind(this));
    }

    async allFriends(userId: number): Promise<PublicUserDto[]> {

        const demand = await this.prisma.friendship.findMany({
            where: {
                status: "ACCEPTED",
                OR:[ { userId: userId }, { friendId: userId }],
            },
            include: FRIENDSHIP_INCLUDE,
            orderBy: { createdAt: 'desc'},
        });

        return demand.map(
            (f) => withAvatarUrl(f.userId === userId ? f.friend : f.user)
            );    
    }

    private formatFriendship(friendship: Prisma.FriendshipGetPayload<{include: typeof FRIENDSHIP_INCLUDE}>): FriendshipDto{
        return {...friendship,
            user: withAvatarUrl(friendship.user),
            friend: withAvatarUrl(friendship.friend),
        }
    };
   
}