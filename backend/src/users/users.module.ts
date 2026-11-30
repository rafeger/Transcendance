import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { UsersService } from './users.service.js';
import { UsersController } from './users.controller.js';
import { StatsController } from './stats.controller.js';
import { StatsService } from './stats.service.js';

@Module({
    imports: [PrismaModule],
    controllers: [UsersController, StatsController],
    providers: [UsersService, StatsService],
    exports: [UsersService]
})
export class UsersModule {}