import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { PlatformService } from '../platform.service';
import { CurrentUser, MuseumRoles, Public } from '../common/decorators';
import { CreateNarrationDto, AttachNarrationAudioDto } from '../common/dto';

@Controller()
export class NarrationsController {
    constructor(private readonly service: PlatformService) {}
    @Public() @Get('artifacts/:artifactId/narrations') publicList(@Param('artifactId') id: string) {
        return this.service.listNarrationsForArtifact(id);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/narrations') create(
        @Param('museumId') m: string,
        @Body() b: CreateNarrationDto,
        @CurrentUser() u: any,
    ) {
        return this.service.createNarration(m, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/narrations/:id/audio') attachAudio(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @Body() body: AttachNarrationAudioDto,
        @CurrentUser() u: any,
    ) {
        return this.service.attachNarrationAudio(m, id, body.audioMediaId, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/narrations/:id/generate-audio') generate(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @CurrentUser() u: any,
    ) {
        return this.service.requestTts(m, id, u.sub);
    }
}
