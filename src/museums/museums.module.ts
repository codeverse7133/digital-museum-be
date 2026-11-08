import { Module } from '@nestjs/common';
import { MuseumsController } from './museums.controller';
import { PlatformAdminMuseumsController, PlatformAdminAuditController } from './platform-admin.controller';
@Module({ controllers: [MuseumsController, PlatformAdminMuseumsController, PlatformAdminAuditController] })
export class MuseumsModule {}
