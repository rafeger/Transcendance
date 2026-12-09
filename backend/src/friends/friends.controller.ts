import { FriendsService } from './friends.service.js';
import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
  Req,
  Param,
  ParseIntPipe,
  Patch,
} from '@nestjs/common';
import type { Request } from 'express';
import type { JwtPayload } from '../auth/jwt-auth.guard.js';
import { SendFriendRequestDto, FriendshipDto } from './friends.dto.js';
import { PublicUserDto  } from '../users/users.dto.js';


@Controller('friends')
export class FriendsController {
  constructor(
    private friendsService: FriendsService) {}

  @Post('requests')
  sendRequest(
    @Req() req: Request & { user: JwtPayload }, 
    @Body() dto: SendFriendRequestDto,
  ): Promise<FriendshipDto> {
    return this.friendsService.sendRequest(req.user.sub, dto.friendId);
  }

  @Patch('requests/:id/accept')
  acceptRequest(
    @Param('id', ParseIntPipe) id: number, 
    @Req() req: Request & { user: JwtPayload },
  ): Promise<FriendshipDto> {
    return this.friendsService.acceptRequest(req.user.sub, id);
  }

  @Delete('requests/:id')//refuse demande d'ami recue/annuler une demande d'ami envoye
  cancelRequest(
    @Param('id', ParseIntPipe) id: number, 
    @Req() req: Request & { user: JwtPayload }) {
    return this.friendsService.cancelRequest(req.user.sub, id);
  }

  @Get('requests/received')
  getReceivedRequests(
    @Req() req: Request & { user: JwtPayload }): Promise<FriendshipDto[]>{
    return this.friendsService.getReceivedRequests(req.user.sub);
  }

  @Get('requests/sent')
  getSentRequests(@Req() req: Request & { user: JwtPayload }): Promise<FriendshipDto[]> {
    return this.friendsService.getSentRequests(req.user.sub);
  }

  @Get('all')
  getAllFriends(@Req() req: Request & { user: JwtPayload }): Promise<PublicUserDto[]> {
    return this.friendsService.allFriends(req.user.sub);
  }

  @Get('non-friend')
  getListOfNonFriends(@Req() req: Request & { user: JwtPayload }): Promise<PublicUserDto[]> {
    return this.friendsService.listOfNonFriends(req.user.sub);
  }

  @Delete(':friendId')
  removeFriend(
     @Param('friendId', ParseIntPipe) friendId: number, 
    @Req() req: Request & { user: JwtPayload }) {
    return this.friendsService.removeFriend(req.user.sub, friendId);
  }
  
  }
