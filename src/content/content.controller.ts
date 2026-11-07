import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { PlatformService } from '../platform.service';
import { CurrentUser, MuseumRoles, Public } from '../common/decorators';
import {
    CreateArtifactDto,
    UpdateArtifactDto,
    CreateCollectionDto,
    UpdateCollectionDto,
    CreateExhibitionDto,
    UpdateExhibitionDto,
    LinkArtifactsDto,
    WorkflowNoteDto,
    LinkMediaDto,
    CreateContentSourceDto,
} from '../common/dto';

@Controller()
export class ContentController {
    constructor(private readonly service: PlatformService) {}
    @Public() @Get('artifacts') artifacts(@Query() q: any) {
        return this.service.publicArtifacts(q);
    }
    @Public() @Get('museums/:museumId/artifacts') museumArtifacts(@Param('museumId') m: string, @Query() q: any) {
        return this.service.publicArtifacts(q, m);
    }
    @MuseumRoles('museum_admin', 'editor') @Get('museums/:museumId/manage/artifacts') manageArtifacts(@Param('museumId') m: string, @Query() q: any) {
        return this.service.manageArtifacts(q, m);
    }
    @Public() @Get('artifacts/slug/:slug') artifactBySlug(@Param('slug') slug: string) {
        return this.service.artifactBySlug(slug);
    }
    @Public() @Get('artifacts/:id') artifact(@Param('id') id: string) {
        return this.service.artifactDetail(id);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/artifacts') createArtifact(
        @Param('museumId') m: string,
        @Body() b: CreateArtifactDto,
        @CurrentUser() u: any,
    ) {
        return this.service.createArtifact(m, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Patch('museums/:museumId/artifacts/:id') updateArtifact(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @Body() b: UpdateArtifactDto,
        @CurrentUser() u: any,
    ) {
        return this.service.updateArtifact(m, id, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/artifacts/:id/media') linkMedia(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @Body() b: LinkMediaDto,
        @CurrentUser() u: any,
    ) {
        return this.service.linkArtifactMedia(m, id, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/artifacts/:id/sources') addSource(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @Body() b: CreateContentSourceDto,
        @CurrentUser() u: any,
    ) {
        return this.service.createContentSource(m, id, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Delete('museums/:museumId/artifacts/:id') archiveArtifact(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @CurrentUser() u: any,
    ) {
        return this.service.archiveArtifact(m, id, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/artifacts/:id/submit') submit(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @CurrentUser() u: any,
    ) {
        return this.service.workflowArtifact(m, id, 'submit', undefined, u.sub);
    }
    @MuseumRoles('museum_admin', 'reviewer') @Post('museums/:museumId/artifacts/:id/approve') approve(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @CurrentUser() u: any,
    ) {
        return this.service.workflowArtifact(m, id, 'approve', undefined, u.sub);
    }
    @MuseumRoles('museum_admin', 'reviewer') @Post('museums/:museumId/artifacts/:id/request-changes') requestChanges(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @Body() b: WorkflowNoteDto,
        @CurrentUser() u: any,
    ) {
        return this.service.workflowArtifact(m, id, 'request-changes', b.note, u.sub);
    }
    @MuseumRoles('museum_admin') @Post('museums/:museumId/artifacts/:id/publish') publish(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @CurrentUser() u: any,
    ) {
        return this.service.workflowArtifact(m, id, 'publish', undefined, u.sub);
    }

    @Public() @Get('collections') collections(@Query() q: any) {
        return this.service.publicCollections(undefined, q);
    }
    @Public() @Get('museums/:museumId/collections') museumCollections(@Param('museumId') m: string, @Query() q: any) {
        return this.service.publicCollections(m, q);
    }
    @Public() @Get('collections/slug/:slug') collectionBySlug(@Param('slug') slug: string) {
        return this.service.collectionBySlug(slug);
    }
    @Public() @Get('collections/:id') collection(@Param('id') id: string) {
        return this.service.collectionDetail(id);
    }
    @MuseumRoles('museum_admin', 'editor') @Get('museums/:museumId/manage/collections') manageCollections(@Param('museumId') m: string) {
        return this.service.listManagedCollections(m, {});
    }
    @MuseumRoles('museum_admin', 'editor') @Delete('museums/:museumId/collections/:id') archiveCollection(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @CurrentUser() u: any,
    ) {
        return this.service.archiveCollection(m, id, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/collections') createCollection(
        @Param('museumId') m: string,
        @Body() b: CreateCollectionDto,
        @CurrentUser() u: any,
    ) {
        return this.service.createCollection(m, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Patch('museums/:museumId/collections/:id') updateCollection(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @Body() b: UpdateCollectionDto,
        @CurrentUser() u: any,
    ) {
        return this.service.updateCollection(m, id, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/collections/:id/submit') submitCollection(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @CurrentUser() u: any,
    ) {
        return this.service.workflowCollection(m, id, 'submit', u.sub);
    }
    @MuseumRoles('museum_admin') @Post('museums/:museumId/collections/:id/publish') publishCollection(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @CurrentUser() u: any,
    ) {
        return this.service.workflowCollection(m, id, 'publish', u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Put('museums/:museumId/collections/:id/artifacts') linkCollectionArtifacts(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @Body() b: LinkArtifactsDto,
        @CurrentUser() u: any,
    ) {
        return this.service.replaceCollectionArtifacts(m, id, b.artifacts, u.sub);
    }

    @Public() @Get('exhibitions') exhibitions(@Query() q: any) {
        return this.service.publicExhibitions(q);
    }
    @Public() @Get('exhibitions/slug/:slug') exhibitionBySlug(@Param('slug') slug: string) {
        return this.service.exhibitionBySlug(slug);
    }
    @Public() @Get('exhibitions/:id') exhibition(@Param('id') id: string) {
        return this.service.exhibitionDetail(id);
    }
    @Public() @Get('museums/:museumId/exhibitions') museumExhibitions(@Param('museumId') m: string, @Query() q: any) {
        return this.service.publicExhibitions(q, m);
    }
    @MuseumRoles('museum_admin', 'editor') @Get('museums/:museumId/manage/exhibitions') manageExhibitions(@Param('museumId') m: string) {
        return this.service.listManagedExhibitions(m, {});
    }
    @MuseumRoles('museum_admin', 'editor') @Delete('museums/:museumId/exhibitions/:id') archiveExhibition(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @CurrentUser() u: any,
    ) {
        return this.service.archiveExhibition(m, id, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/exhibitions') createExhibition(
        @Param('museumId') m: string,
        @Body() b: CreateExhibitionDto,
        @CurrentUser() u: any,
    ) {
        return this.service.createExhibition(m, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Patch('museums/:museumId/exhibitions/:id') updateExhibition(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @Body() b: UpdateExhibitionDto,
        @CurrentUser() u: any,
    ) {
        return this.service.updateExhibition(m, id, b, u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Post('museums/:museumId/exhibitions/:id/submit') submitExhibition(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @CurrentUser() u: any,
    ) {
        return this.service.workflowExhibition(m, id, 'submit', u.sub);
    }
    @MuseumRoles('museum_admin') @Post('museums/:museumId/exhibitions/:id/publish') publishExhibition(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @CurrentUser() u: any,
    ) {
        return this.service.workflowExhibition(m, id, 'publish', u.sub);
    }
    @MuseumRoles('museum_admin', 'editor') @Put('museums/:museumId/exhibitions/:id/artifacts') linkExhibitionArtifacts(
        @Param('museumId') m: string,
        @Param('id') id: string,
        @Body() b: LinkArtifactsDto,
        @CurrentUser() u: any,
    ) {
        return this.service.replaceExhibitionArtifacts(m, id, b.artifacts, u.sub);
    }
}
