import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { PlatformService } from '../platform.service';
import { CurrentUser, MuseumRoles, Public } from '../common/decorators';
import { CreateHotspotDto, CreateSceneDto, CreateTourDto } from '../common/dto';

@Controller()
export class ToursController {
  constructor(private readonly service:PlatformService) {}
  @Public() @Get('tours') list(@Query() q:any) { return this.service.publicTours(q); }
  @Public() @Get('tours/slug/:slug') detailBySlug(@Param('slug') slug:string) { return this.service.tourBySlug(slug); }
  @Public() @Get('tours/:id') detail(@Param('id') id:string) { return this.service.tourDetail(id); }
  @Public() @Get('museums/:museumId/tours') museumTours(@Param('museumId') m:string,@Query() q:any) { return this.service.publicTours(q,m); }
  @MuseumRoles('museum_admin','editor') @Post('museums/:museumId/tours') create(@Param('museumId') m:string,@Body() b:CreateTourDto,@CurrentUser() u:any) { return this.service.createTour(m,b,u.sub); }
  @MuseumRoles('museum_admin','editor') @Post('museums/:museumId/tours/:tourId/scenes') createScene(@Param('museumId') m:string,@Param('tourId') t:string,@Body() b:CreateSceneDto,@CurrentUser() u:any) { return this.service.createScene(m,t,b,u.sub); }
  @MuseumRoles('museum_admin','editor') @Post('museums/:museumId/tours/:tourId/scenes/:sceneId/hotspots') createHotspot(@Param('museumId') m:string,@Param('tourId') t:string,@Param('sceneId') s:string,@Body() b:CreateHotspotDto,@CurrentUser() u:any) { return this.service.createHotspot(m,t,s,b,u.sub); }
  @MuseumRoles('museum_admin','editor') @Post('museums/:museumId/tours/:tourId/submit') submit(@Param('museumId') m:string,@Param('tourId') t:string,@CurrentUser() u:any) { return this.service.submitTour(m,t,u.sub); }
  @MuseumRoles('museum_admin') @Post('museums/:museumId/tours/:tourId/publish') publish(@Param('museumId') m:string,@Param('tourId') t:string,@CurrentUser() u:any) { return this.service.publishTour(m,t,u.sub); }
}
