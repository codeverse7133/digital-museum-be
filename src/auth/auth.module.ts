import { Module } from '@nestjs/common';
import { AuthController, ProfileController } from './auth.controller';
@Module({ controllers: [AuthController, ProfileController] })
export class AuthModule {}
