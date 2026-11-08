import {
    IsEmail,
    IsIn,
    IsInt,
    IsNumber,
    IsOptional,
    IsString,
    IsUUID,
    Max,
    MaxLength,
    Min,
    MinLength,
    IsUrl,
    ValidateIf,
    IsArray,
    ValidateNested,
    IsDateString,
    IsBoolean,
} from 'class-validator';
import { Type } from 'class-transformer';

export class RegisterDto {
    @IsEmail() email: string;
    @IsString() @MinLength(10) @MaxLength(128) password: string;
    @IsString() @MinLength(2) @MaxLength(150) displayName: string;
}
export class LoginDto {
    @IsEmail() email: string;
    @IsString() password: string;
}
export class UpdateProfileDto {
    @IsOptional() @IsString() @MinLength(2) @MaxLength(150) displayName?: string;
}
export class CreateMuseumDto {
    @IsString() @MaxLength(200) name: string;
    @IsString() @MaxLength(220) slug: string;
    @IsOptional() @IsString() description?: string;
    @IsOptional() @IsString() address?: string;
    @IsOptional() @IsEmail() contactEmail?: string;
    @IsOptional() @IsUrl() websiteUrl?: string;
}
export class UpdateMuseumDto {
    @IsOptional() @IsString() @MaxLength(200) name?: string;
    @IsOptional() @IsString() @MaxLength(220) slug?: string;
    @IsOptional() @IsString() description?: string;
    @IsOptional() @IsString() address?: string;
    @IsOptional() @IsEmail() contactEmail?: string;
    @IsOptional() @IsUrl() websiteUrl?: string;
}
export class CreateArtifactDto {
    @IsString() @MaxLength(250) title: string;
    @IsString() @MaxLength(270) slug: string;
    @IsString() description: string;
    @IsOptional() @IsString() @MaxLength(500) summary?: string;
    @IsOptional() @IsString() accessionNumber?: string;
    @IsOptional() @IsString() historicalPeriod?: string;
    @IsOptional() @IsString() dateDisplay?: string;
    @IsOptional() @IsString() material?: string;
    @IsOptional() @IsString() dimensions?: string;
    @IsOptional() @IsString() originLocation?: string;
    @IsOptional() @IsString() provenance?: string;
    @IsOptional() @IsString() category?: string;
}
export class UpdateArtifactDto {
    @IsOptional() @IsString() @MaxLength(250) title?: string;
    @IsOptional() @IsString() @MaxLength(270) slug?: string;
    @IsOptional() @IsString() description?: string;
    @IsOptional() @IsString() @MaxLength(500) summary?: string;
    @IsOptional() @IsString() accessionNumber?: string;
    @IsOptional() @IsString() historicalPeriod?: string;
    @IsOptional() @IsString() dateDisplay?: string;
    @IsOptional() @IsString() material?: string;
    @IsOptional() @IsString() dimensions?: string;
    @IsOptional() @IsString() originLocation?: string;
    @IsOptional() @IsString() provenance?: string;
    @IsOptional() @IsString() category?: string;
}
export class CreateCollectionDto {
    @IsString() @MaxLength(220) title: string;
    @IsString() @MaxLength(240) slug: string;
    @IsOptional() @IsString() description?: string;
}
export class UpdateCollectionDto {
    @IsOptional() @IsString() @MaxLength(220) title?: string;
    @IsOptional() @IsString() @MaxLength(240) slug?: string;
    @IsOptional() @IsString() description?: string;
}
export class CreateExhibitionDto {
    @IsString() @MaxLength(250) title: string;
    @IsString() @MaxLength(270) slug: string;
    @IsOptional() @IsString() description?: string;
    @IsOptional() @IsDateString() startsAt?: string;
    @IsOptional() @IsDateString() endsAt?: string;
}
export class UpdateExhibitionDto {
    @IsOptional() @IsString() @MaxLength(250) title?: string;
    @IsOptional() @IsString() @MaxLength(270) slug?: string;
    @IsOptional() @IsString() description?: string;
    @IsOptional() @IsDateString() startsAt?: string;
    @IsOptional() @IsDateString() endsAt?: string;
}
export class ArtifactLinkDto {
    @IsUUID() artifactId: string;
    @Type(() => Number) @IsInt() @Min(0) displayOrder: number;
    @IsOptional() @IsString() sectionTitle?: string;
    @IsOptional() @IsString() curatorNote?: string;
}
export class LinkArtifactsDto {
    @IsArray() @ValidateNested({ each: true }) @Type(() => ArtifactLinkDto) artifacts: ArtifactLinkDto[];
}
export class LinkMediaDto {
    @IsUUID() mediaAssetId: string;
    @IsOptional() @IsIn(['cover', 'gallery', 'model3d', 'document', 'video']) role?: string;
    @IsOptional() @Type(() => Number) @IsInt() @Min(0) displayOrder?: number;
    @IsOptional() @IsString() altText?: string;
}
export class CreateContentSourceDto {
    @IsString() @MaxLength(300) title: string;
    @IsOptional() @IsString() creator?: string;
    @IsOptional() @IsString() publisher?: string;
    @IsOptional() @IsUrl() sourceUrl?: string;
    @IsOptional() @IsString() publicationDate?: string;
    @IsOptional() @IsString() accessedAt?: string;
    @IsOptional() @IsString() referenceNote?: string;
    @IsOptional() @IsIn(['book', 'archive', 'paper', 'website', 'catalog', 'interview', 'other']) sourceType?: string;
}
export class WorkflowNoteDto {
    @IsOptional() @IsString() @MaxLength(2000) note?: string;
}
export class MembershipDto {
    @IsUUID() userId: string;
    @IsIn(['museum_admin', 'editor', 'reviewer']) role: string;
    @IsOptional() @IsIn(['invited', 'active', 'revoked']) status?: string;
}
export class UpdateMembershipDto {
    @IsOptional() @IsIn(['museum_admin', 'editor', 'reviewer']) role?: string;
    @IsOptional() @IsIn(['invited', 'active', 'revoked']) status?: string;
}
export class CreateTourDto {
    @IsString() @MaxLength(250) title: string;
    @IsString() @MaxLength(270) slug: string;
    @IsOptional() @IsString() description?: string;
}
export class UpdateTourDto {
    @IsOptional() @IsString() @MaxLength(250) title?: string;
    @IsOptional() @IsString() @MaxLength(270) slug?: string;
    @IsOptional() @IsString() description?: string;
}
export class CreateSceneDto {
    @IsString() @MaxLength(200) title: string;
    @IsOptional() @IsString() description?: string;
    @IsOptional() @IsUUID() panoramaMediaId?: string;
    @IsOptional() @IsUUID() thumbnailMediaId?: string;
    @Type(() => Number) @IsOptional() @IsNumber() initialYaw?: number;
    @Type(() => Number) @IsOptional() @IsNumber() initialPitch?: number;
    @Type(() => Number) @IsInt() @Min(0) displayOrder: number;
    @IsOptional() @IsBoolean() isStartScene?: boolean;
}
export class CreateHotspotDto {
    @IsIn(['scene', 'artifact', 'info']) type: string;
    @IsString() @MaxLength(150) label: string;
    @Type(() => Number) @IsNumber() @Min(-90) @Max(90) pitch: number;
    @Type(() => Number) @IsNumber() @Min(-360) @Max(360) yaw: number;
    @ValidateIf((o) => o.type === 'scene') @IsUUID() targetSceneId?: string;
    @ValidateIf((o) => o.type === 'artifact') @IsUUID() targetArtifactId?: string;
    @ValidateIf((o) => o.type === 'info') @IsString() infoText?: string;
    @Type(() => Number) @IsOptional() @IsInt() @Min(0) displayOrder?: number;
}
export class CreateNarrationDto {
    @IsOptional() @IsUUID() artifactId?: string;
    @IsOptional() @IsUUID() sceneId?: string;
    @IsOptional() @IsString() title?: string;
    @IsString() textContent: string;
    @IsOptional() @IsString() language?: string;
    @IsOptional() @IsString() voiceId?: string;
    @IsOptional() @Type(() => Number) @IsNumber() @Min(0.5) @Max(2) speakingRate?: number;
}
export class UpdateNarrationDto {
    @IsOptional() @IsString() @MaxLength(200) title?: string;
    @IsOptional() @IsString() @MinLength(1) textContent?: string;
    @IsOptional() @IsString() @MaxLength(15) language?: string;
    @IsOptional() @IsString() @MaxLength(120) voiceId?: string;
    @IsOptional() @Type(() => Number) @IsNumber() @Min(0.5) @Max(2) speakingRate?: number;
}
export class CreateMediaDto {
    @IsString() originalName: string;
    @IsString() mimeType: string;
    @IsIn(['image', 'video', 'audio', 'panorama', 'model3d', 'document']) mediaType: string;
    @Type(() => Number) @IsInt() @Min(0) fileSize: number;
    @IsOptional() @Type(() => Number) @IsInt() width?: number;
    @IsOptional() @Type(() => Number) @IsInt() height?: number;
}

export class AttachNarrationAudioDto {
    @IsUUID() audioMediaId: string;
}

export class UpdateSceneDto {
    @IsOptional() @IsString() @MaxLength(200) title?: string;
    @IsOptional() @IsString() description?: string;
    @IsOptional() @IsUUID() panoramaMediaId?: string | null;
    @IsOptional() @IsUUID() thumbnailMediaId?: string | null;
    @IsOptional() @Type(() => Number) @IsNumber() initialYaw?: number;
    @IsOptional() @Type(() => Number) @IsNumber() initialPitch?: number;
    @IsOptional() @Type(() => Number) @IsInt() @Min(0) displayOrder?: number;
    @IsOptional() @IsBoolean() isStartScene?: boolean;
}
export class UpdateHotspotDto {
    @IsOptional() @IsIn(['scene', 'artifact', 'info']) type?: string;
    @IsOptional() @IsString() @MaxLength(150) label?: string;
    @IsOptional() @Type(() => Number) @IsNumber() @Min(-90) @Max(90) pitch?: number;
    @IsOptional() @Type(() => Number) @IsNumber() @Min(-360) @Max(360) yaw?: number;
    @IsOptional() @IsUUID() targetSceneId?: string | null;
    @IsOptional() @IsUUID() targetArtifactId?: string | null;
    @IsOptional() @IsString() infoText?: string | null;
    @IsOptional() @Type(() => Number) @IsInt() @Min(0) displayOrder?: number;
}
