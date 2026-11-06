import { Body, Controller, Get, Param, Post, Query, UploadedFile, UseInterceptors, Res } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { PlatformService } from '../platform.service';
import { CurrentUser, MuseumRoles, Public } from '../common/decorators';
import { CreateMediaDto } from '../common/dto';

@Controller()
export class MediaController {
    constructor(private readonly service: PlatformService) {}
    @MuseumRoles('museum_admin', 'editor')
    @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 250 * 1024 * 1024 } }))
    @Post('museums/:museumId/media/upload')
    upload(@Param('museumId') m: string, @UploadedFile() file: any, @Body('mediaType') mediaType: string, @CurrentUser() u: any) {
        return this.service.storeUploadedMedia(m, file, mediaType, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/media/upload-url') createUpload(
        @Param('museumId') m: string,
        @Body() b: CreateMediaDto,
        @CurrentUser() u: any,
    ) {
        return this.service.createMedia(m, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Get('museums/:museumId/media') list(@Param('museumId') m: string, @Query() q: any) {
        return this.service.listMedia(m, q);
    }
    @Public() @Get('media/:id/file') async file(@Param('id') id: string, @Res() res: Response) {
        return res.sendFile(await this.service.mediaFilePath(id));
    }
    @Public() @Get('media/:id') detail(@Param('id') id: string) {
        return this.service.mediaDetail(id);
    }
}
