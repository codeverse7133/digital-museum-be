import { Body, Controller, ForbiddenException, Post, Patch, Param, Get } from '@nestjs/common';
import { CurrentUser } from '../common/decorators';
import { CreateMuseumDto, UpdateMuseumDto } from '../common/dto';
import { PlatformService } from '../platform.service';
@Controller('admin/museums')
export class PlatformAdminMuseumsController {
    constructor(private readonly service: PlatformService) {}
    @Get() list(@CurrentUser() user: any) {
        this.assertAdmin(user);
        return this.service.listManagedMuseums(user.sub, {});
    }
    @Post() create(@Body() body: CreateMuseumDto, @CurrentUser() user: any) {
        this.assertAdmin(user);
        return this.service.createMuseum(body, user.sub);
    }
    @Patch(':id') update(@Param('id') id: string, @Body() body: UpdateMuseumDto, @CurrentUser() user: any) {
        this.assertAdmin(user);
        return this.service.updateMuseum(id, body, user.sub);
    }
    @Post(':id/activate') activate(@Param('id') id: string, @CurrentUser() user: any) {
        this.assertAdmin(user);
        return this.service.setMuseumStatus(id, 'active', user.sub);
    }
    @Post(':id/suspend') suspend(@Param('id') id: string, @CurrentUser() user: any) {
        this.assertAdmin(user);
        return this.service.setMuseumStatus(id, 'suspended', user.sub);
    }
    private assertAdmin(user: any) {
        if (user.platformRole !== 'platform_admin') throw new ForbiddenException('Platform admin required');
    }
}

@Controller('admin/audit-logs')
export class PlatformAdminAuditController {
    constructor(private readonly service: PlatformService) {}
    @Get() list(@CurrentUser() user: any) {
        if (user.platformRole !== 'platform_admin') throw new ForbiddenException('Platform admin required');
        return this.service.listAuditLogs();
    }
}
