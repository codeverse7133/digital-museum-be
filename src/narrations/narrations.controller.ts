import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { PlatformService } from '../platform.service';
import { CurrentUser, MuseumRoles, Public } from '../common/decorators';
import { CreateNarrationDto, AttachNarrationAudioDto, UpdateNarrationDto } from '../common/dto';

@Controller()
export class NarrationsController {
    constructor(private readonly service: PlatformService) {}
    @Public() @Get('artifacts/:artifactId/narrations') publicList(@Param('artifactId') id: string) {
        return this.service.listNarrationsForArtifact(id);
    }
    @MuseumRoles('museum_admin', 'editor') @Get('museums/:museumId/narrations') list(
        @Param('museumId') m: string,
        @Query('artifactId') artifactId?: string,
    ) {
        return this.service.listMuseumNarrations(m, artifactId);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/narrations') create(
        @Param('museumId') m: string,
        @Body() b: CreateNarrationDto,
        @CurrentUser() u: any,
    ) {
        return this.service.createNarration(m, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Patch('museums/:museumId/narrations/:id') update(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @Body() b: UpdateNarrationDto,
        @CurrentUser() u: any,
    ) {
        return this.service.updateNarration(m, id, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Delete('museums/:museumId/narrations/:id') remove(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @CurrentUser() u: any,
    ) {
        return this.service.deleteNarration(m, id, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/narrations/:id/audio') attachAudio(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @Body() body: AttachNarrationAudioDto,
        @CurrentUser() u: any,
    ) {
        return this.service.attachNarrationAudio(m, id, body.audioMediaId, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Delete('museums/:museumId/narrations/:id/audio') detachAudio(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @CurrentUser() u: any,
    ) {
        return this.service.detachNarrationAudio(m, id, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/narrations/:id/generate-audio') generate(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @CurrentUser() u: any,
    ) {
        return this.service.requestTts(m, id, u.sub);
    }
}
