import { FriendsService } from './friends.service.js';
import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import type { JwtPayload } from '../auth/jwt-auth.guard.js';


@Controller('friends')
export class FriendsController {
  constructor(
    private friendsService: FriendsService) {}

  @Post('requests')
  addNewFriend(
    @Req() req: Request & { user: JwtPayload }, 
    @Body() payload: { userId: number}) {
    return this.friendsService.addFriend(req.user.sub, payload.userId);
  }

  @Get('all')
  getAllFriends(@Req() req: Request & { user: JwtPayload }) {
    return this.friendsService.allFriends(req.user.sub);
  }

  @Get('non-friend')
  getListOfNonFriends(@Req() req: Request & { user: JwtPayload }) {
    return this.friendsService.listOfNonFriends(req.user.sub);
  }

  @Delete('remove')
  removeFriend(
    @Req() req: Request & { user: JwtPayload }, 
    @Body() payload: { userId: number}) {
    return this.friendsService.removeFriend(req.user.sub, payload.userId);
  }
  
  }
