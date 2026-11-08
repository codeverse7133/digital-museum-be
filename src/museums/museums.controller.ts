import { Body, Controller, Get, Param, Post, Patch, Delete, Query } from '@nestjs/common';
import { PlatformService } from '../platform.service';
import { CurrentUser, MuseumRoles, Public } from '../common/decorators';
import { MembershipDto, UpdateMembershipDto } from '../common/dto';

@Controller('museums')
export class MuseumsController {
    constructor(private readonly service: PlatformService) {}
    @Public() @Get() list(@Query() query: any) {
        return this.service.listMuseums(query);
    }
    @Public() @Get(':slug') detail(@Param('slug') slug: string) {
        return this.service.museumBySlug(slug);
    }
    @MuseumRoles('museum_admin') @Get(':museumId/audit-logs') auditLogs(@Param('museumId') id: string) {
        return this.service.listAuditLogs(id);
    }
    @MuseumRoles('museum_admin') @Get(':museumId/members') members(@Param('museumId') id: string) {
        return this.service.listMembers(id);
    }
    @MuseumRoles('museum_admin') @Post(':museumId/members') addMember(
        @Param('museumId') id: string,
        @Body() body: MembershipDto,
        @CurrentUser() user: any,
    ) {
        return this.service.addMember(id, body, user.sub);
    }
    @MuseumRoles('museum_admin') @Patch(':museumId/members/:membershipId') updateMember(
        @Param('museumId') id: string,
        @Param('membershipId') mid: string,
        @Body() body: UpdateMembershipDto,
        @CurrentUser() user: any,
    ) {
        return this.service.updateMember(id, mid, body, user.sub);
    }
    @MuseumRoles('museum_admin') @Delete(':museumId/members/:membershipId') removeMember(
        @Param('museumId') id: string,
        @Param('membershipId') mid: string,
        @CurrentUser() user: any,
    ) {
        return this.service.removeMember(id, mid, user.sub);
    }
}
