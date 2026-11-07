import { Body, Controller, Get, Param, Post, Patch, Delete, Query } from '@nestjs/common';
import { PlatformService } from '../platform.service';
import { CurrentUser, MuseumRoles, Public } from '../common/decorators';
import { CreateHotspotDto, CreateSceneDto, CreateTourDto, UpdateTourDto, UpdateSceneDto, UpdateHotspotDto } from '../common/dto';

@Controller()
export class ToursController {
    constructor(private readonly service: PlatformService) {}
    @Public() @Get('tours') list(@Query() q: any) {
        return this.service.publicTours(q);
    }
    @Public() @Get('tours/slug/:slug') detailBySlug(@Param('slug') slug: string) {
        return this.service.tourBySlug(slug);
    }
    @Public() @Get('tours/:id') detail(@Param('id') id: string) {
        return this.service.tourDetail(id);
    }
    @Public() @Get('museums/:museumId/tours') museumTours(@Param('museumId') m: string, @Query() q: any) {
        return this.service.publicTours(q, m);
    }
    @MuseumRoles('museum_admin', 'editor') @Patch('museums/:museumId/tours/:tourId') updateTour(
        @Param('museumId') m: string,
        @Param('tourId') t: string,
        @Body() b: UpdateTourDto,
        @CurrentUser() u: any,
    ) {
        return this.service.updateTour(m, t, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Delete('museums/:museumId/tours/:tourId') archiveTour(
        @Param('museumId') m: string,
        @Param('tourId') t: string,
        @CurrentUser() u: any,
    ) {
        return this.service.archiveTour(m, t, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Get('museums/:museumId/manage/tours') managedTours(@Param('museumId') m: string) {
        return this.service.listManagedTours(m);
    }
    @MuseumRoles('museum_admin', 'editor') @Get('museums/:museumId/tours/:tourId/scenes') managedScenes(
        @Param('museumId') m: string,
        @Param('tourId') t: string,
    ) {
        return this.service.listManagedTourScenes(m, t);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/tours') create(
        @Param('museumId') m: string,
        @Body() b: CreateTourDto,
        @CurrentUser() u: any,
    ) {
        return this.service.createTour(m, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Patch('museums/:museumId/tours/:tourId/scenes/:sceneId') updateScene(
        @Param('museumId') m: string,
        @Param('tourId') t: string,
        @Param('sceneId') s: string,
        @Body() b: UpdateSceneDto,
        @CurrentUser() u: any,
    ) {
        return this.service.updateScene(m, t, s, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Delete('museums/:museumId/tours/:tourId/scenes/:sceneId') deleteScene(
        @Param('museumId') m: string,
        @Param('tourId') t: string,
        @Param('sceneId') s: string,
        @CurrentUser() u: any,
    ) {
        return this.service.deleteScene(m, t, s, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Patch('museums/:museumId/tours/:tourId/scenes/:sceneId/hotspots/:hotspotId') updateHotspot(
        @Param('museumId') m: string,
        @Param('tourId') t: string,
        @Param('sceneId') s: string,
        @Param('hotspotId') h: string,
        @Body() b: UpdateHotspotDto,
        @CurrentUser() u: any,
    ) {
        return this.service.updateHotspot(m, t, s, h, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Delete('museums/:museumId/tours/:tourId/scenes/:sceneId/hotspots/:hotspotId') deleteHotspot(
        @Param('museumId') m: string,
        @Param('tourId') t: string,
        @Param('sceneId') s: string,
        @Param('hotspotId') h: string,
        @CurrentUser() u: any,
    ) {
        return this.service.deleteHotspot(m, t, s, h, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/tours/:tourId/scenes') createScene(
        @Param('museumId') m: string,
        @Param('tourId') t: string,
        @Body() b: CreateSceneDto,
        @CurrentUser() u: any,
    ) {
        return this.service.createScene(m, t, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/tours/:tourId/scenes/:sceneId/hotspots') createHotspot(
        @Param('museumId') m: string,
        @Param('tourId') t: string,
        @Param('sceneId') s: string,
        @Body() b: CreateHotspotDto,
        @CurrentUser() u: any,
    ) {
        return this.service.createHotspot(m, t, s, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/tours/:tourId/submit') submit(
        @Param('museumId') m: string,
        @Param('tourId') t: string,
        @CurrentUser() u: any,
    ) {
        return this.service.submitTour(m, t, u.sub);
    }
    @MuseumRoles('museum_admin') @Post('museums/:museumId/tours/:tourId/publish') publish(
        @Param('museumId') m: string,
        @Param('tourId') t: string,
        @CurrentUser() u: any,
    ) {
        return this.service.publishTour(m, t, u.sub);
    }
}
