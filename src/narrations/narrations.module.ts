import { Module } from '@nestjs/common';
import { NarrationsController } from './narrations.controller';
@Module({controllers:[NarrationsController]}) export class NarrationsModule {}
