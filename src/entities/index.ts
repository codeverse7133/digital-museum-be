import { Column, CreateDateColumn, Entity, Index, PrimaryColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export abstract class TimestampedEntity {
    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}

@Entity('users')
@Index('uq_users_email', ['email'], { unique: true })
export class User extends TimestampedEntity {
    @PrimaryGeneratedColumn('uuid') id: string;
    @Column({ type: 'varchar', length: 255 }) email: string;
    @Column({ name: 'password_hash', type: 'text', select: false }) passwordHash: string;
    @Column({ name: 'display_name', type: 'varchar', length: 150 }) displayName: string;
    @Column({ name: 'avatar_media_id', type: 'uuid', nullable: true }) avatarMediaId: string | null;
    @Column({ type: 'varchar', length: 30, default: 'active' }) status: string;
    @Column({ name: 'platform_role', type: 'varchar', length: 30, nullable: true }) platformRole: string | null;
    @Column({ name: 'email_verified_at', type: 'timestamptz', nullable: true }) emailVerifiedAt: Date | null;
}

@Entity('museums')
@Index('uq_museums_slug', ['slug'], { unique: true })
export class Museum extends TimestampedEntity {
    @PrimaryGeneratedColumn('uuid') id: string;
    @Column({ length: 200 }) name: string;
    @Column({ length: 220 }) slug: string;
    @Column({ type: 'text', nullable: true }) description: string | null;
    @Column({ name: 'logo_media_id', type: 'uuid', nullable: true }) logoMediaId: string | null;
    @Column({ name: 'cover_media_id', type: 'uuid', nullable: true }) coverMediaId: string | null;
    @Column({ type: 'text', nullable: true }) address: string | null;
    @Column({ name: 'contact_email', type: 'varchar', length: 255, nullable: true }) contactEmail: string | null;
    @Column({ name: 'website_url', type: 'text', nullable: true }) websiteUrl: string | null;
    @Column({ type: 'varchar', length: 30, default: 'draft' }) status: string;
}

@Entity('museum_memberships')
@Index('uq_membership_museum_user', ['museumId', 'userId'], { unique: true })
export class MuseumMembership extends TimestampedEntity {
    @PrimaryGeneratedColumn('uuid') id: string;
    @Column({ name: 'museum_id', type: 'uuid' }) museumId: string;
    @Column({ name: 'user_id', type: 'uuid' }) userId: string;
    @Column({ type: 'varchar', length: 30 }) role: string;
    @Column({ type: 'varchar', length: 30, default: 'invited' }) status: string;
}

@Entity('collections')
@Index('idx_collections_museum_status', ['museumId', 'status'])
@Index('uq_collections_museum_slug', ['museumId', 'slug'], { unique: true })
export class Collection extends TimestampedEntity {
    @PrimaryGeneratedColumn('uuid') id: string;
    @Column({ name: 'museum_id', type: 'uuid' }) museumId: string;
    @Column({ length: 220 }) title: string;
    @Column({ length: 240 }) slug: string;
    @Column({ type: 'text', nullable: true }) description: string | null;
    @Column({ name: 'cover_media_id', type: 'uuid', nullable: true }) coverMediaId: string | null;
    @Column({ type: 'varchar', length: 30, default: 'draft' }) status: string;
    @Column({ name: 'published_at', type: 'timestamptz', nullable: true }) publishedAt: Date | null;
    @Column({ name: 'created_by', type: 'uuid', nullable: true }) createdBy: string | null;
}

@Entity('artifacts')
@Index('uq_artifacts_museum_slug', ['museumId', 'slug'], { unique: true })
@Index('uq_artifacts_museum_accession', ['museumId', 'accessionNumber'], { unique: true, where: 'accession_number IS NOT NULL' })
@Index('idx_artifacts_museum_status_published', ['museumId', 'status', 'publishedAt'])
export class Artifact extends TimestampedEntity {
    @PrimaryGeneratedColumn('uuid') id: string;
    @Column({ name: 'museum_id', type: 'uuid' }) museumId: string;
    @Column({ name: 'accession_number', type: 'varchar', length: 100, nullable: true }) accessionNumber: string | null;
    @Column({ length: 250 }) title: string;
    @Column({ length: 270 }) slug: string;
    @Column({ type: 'varchar', length: 500, nullable: true }) summary: string | null;
    @Column({ type: 'text' }) description: string;
    @Column({ name: 'historical_period', type: 'varchar', length: 150, nullable: true }) historicalPeriod: string | null;
    @Column({ name: 'date_display', type: 'varchar', length: 150, nullable: true }) dateDisplay: string | null;
    @Column({ type: 'varchar', length: 250, nullable: true }) material: string | null;
    @Column({ type: 'varchar', length: 250, nullable: true }) dimensions: string | null;
    @Column({ name: 'origin_location', type: 'varchar', length: 250, nullable: true }) originLocation: string | null;
    @Column({ type: 'text', nullable: true }) provenance: string | null;
    @Column({ type: 'varchar', length: 120, nullable: true }) category: string | null;
    @Column({ type: 'varchar', length: 30, default: 'draft' }) status: string;
    @Column({ name: 'review_note', type: 'text', nullable: true }) reviewNote: string | null;
    @Column({ name: 'published_at', type: 'timestamptz', nullable: true }) publishedAt: Date | null;
    @Column({ name: 'created_by', type: 'uuid', nullable: true }) createdBy: string | null;
    @Column({ name: 'updated_by', type: 'uuid', nullable: true }) updatedBy: string | null;
}

@Entity('collection_artifacts')
export class CollectionArtifact {
    @PrimaryColumn({ name: 'collection_id', type: 'uuid' }) collectionId: string;
    @PrimaryColumn({ name: 'artifact_id', type: 'uuid' }) artifactId: string;
    @Column({ name: 'display_order', type: 'int', default: 0 }) displayOrder: number;
    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('exhibitions')
@Index('idx_exhibitions_museum_status', ['museumId', 'status'])
@Index('uq_exhibitions_museum_slug', ['museumId', 'slug'], { unique: true })
export class Exhibition extends TimestampedEntity {
    @PrimaryGeneratedColumn('uuid') id: string;
    @Column({ name: 'museum_id', type: 'uuid' }) museumId: string;
    @Column({ length: 250 }) title: string;
    @Column({ length: 270 }) slug: string;
    @Column({ type: 'text', nullable: true }) description: string | null;
    @Column({ name: 'cover_media_id', type: 'uuid', nullable: true }) coverMediaId: string | null;
    @Column({ name: 'starts_at', type: 'timestamptz', nullable: true }) startsAt: Date | null;
    @Column({ name: 'ends_at', type: 'timestamptz', nullable: true }) endsAt: Date | null;
    @Column({ type: 'varchar', length: 30, default: 'draft' }) status: string;
    @Column({ name: 'published_at', type: 'timestamptz', nullable: true }) publishedAt: Date | null;
    @Column({ name: 'created_by', type: 'uuid', nullable: true }) createdBy: string | null;
}

@Entity('exhibition_artifacts')
export class ExhibitionArtifact {
    @PrimaryColumn({ name: 'exhibition_id', type: 'uuid' }) exhibitionId: string;
    @PrimaryColumn({ name: 'artifact_id', type: 'uuid' }) artifactId: string;
    @Column({ name: 'display_order', type: 'int', default: 0 }) displayOrder: number;
    @Column({ name: 'section_title', type: 'varchar', length: 200, nullable: true }) sectionTitle: string | null;
    @Column({ name: 'curator_note', type: 'text', nullable: true }) curatorNote: string | null;
}

@Entity('media_assets')
@Index('uq_media_assets_storage_key', ['storageKey'], { unique: true })
@Index('idx_media_assets_museum_status', ['museumId', 'status'])
export class MediaAsset {
    @PrimaryGeneratedColumn('uuid') id: string;
    @Column({ name: 'museum_id', type: 'uuid', nullable: true }) museumId: string | null;
    @Column({ name: 'uploaded_by', type: 'uuid', nullable: true }) uploadedBy: string | null;
    @Column({ name: 'original_name', length: 255 }) originalName: string;
    @Column({ name: 'storage_key', type: 'text' }) storageKey: string;
    @Column({ name: 'public_url', type: 'text', nullable: true }) publicUrl: string | null;
    @Column({ name: 'mime_type', length: 150 }) mimeType: string;
    @Column({ name: 'media_type', length: 30 }) mediaType: string;
    @Column({ name: 'file_size', type: 'bigint' }) fileSize: string;
    @Column({ type: 'int', nullable: true }) width: number | null;
    @Column({ type: 'int', nullable: true }) height: number | null;
    @Column({ name: 'duration_seconds', type: 'numeric', precision: 10, scale: 2, nullable: true }) durationSeconds: string | null;
    @Column({ type: 'varchar', length: 30, default: 'uploading' }) status: string;
    @Column({ type: 'jsonb', nullable: true }) metadata: Record<string, unknown> | null;
    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('artifact_media')
export class ArtifactMedia {
    @PrimaryColumn({ name: 'artifact_id', type: 'uuid' }) artifactId: string;
    @PrimaryColumn({ name: 'media_asset_id', type: 'uuid' }) mediaAssetId: string;
    @Column({ length: 30 }) role: string;
    @Column({ name: 'display_order', type: 'int', default: 0 }) displayOrder: number;
    @Column({ name: 'alt_text', type: 'text', nullable: true }) altText: string | null;
}

@Entity('virtual_tours')
@Index('idx_virtual_tours_museum_status', ['museumId', 'status'])
@Index('uq_virtual_tours_museum_slug', ['museumId', 'slug'], { unique: true })
export class VirtualTour extends TimestampedEntity {
    @PrimaryGeneratedColumn('uuid') id: string;
    @Column({ name: 'museum_id', type: 'uuid' }) museumId: string;
    @Column({ length: 250 }) title: string;
    @Column({ length: 270 }) slug: string;
    @Column({ type: 'text', nullable: true }) description: string | null;
    @Column({ name: 'cover_media_id', type: 'uuid', nullable: true }) coverMediaId: string | null;
    @Column({ type: 'varchar', length: 30, default: 'draft' }) status: string;
    @Column({ name: 'published_at', type: 'timestamptz', nullable: true }) publishedAt: Date | null;
    @Column({ name: 'created_by', type: 'uuid', nullable: true }) createdBy: string | null;
}

@Entity('tour_scenes')
@Index('uq_tour_scenes_one_start', ['tourId'], { unique: true, where: 'is_start_scene = true' })
@Index('idx_tour_scenes_tour_order', ['tourId', 'displayOrder'])
export class TourScene extends TimestampedEntity {
    @PrimaryGeneratedColumn('uuid') id: string;
    @Column({ name: 'tour_id', type: 'uuid' }) tourId: string;
    @Column({ length: 200 }) title: string;
    @Column({ type: 'text', nullable: true }) description: string | null;
    @Column({ name: 'panorama_media_id', type: 'uuid', nullable: true }) panoramaMediaId: string | null;
    @Column({ name: 'thumbnail_media_id', type: 'uuid', nullable: true }) thumbnailMediaId: string | null;
    @Column({ name: 'initial_yaw', type: 'numeric', precision: 8, scale: 3, default: 0 }) initialYaw: string;
    @Column({ name: 'initial_pitch', type: 'numeric', precision: 8, scale: 3, default: 0 }) initialPitch: string;
    @Column({ name: 'display_order', type: 'int' }) displayOrder: number;
    @Column({ name: 'is_start_scene', type: 'boolean', default: false }) isStartScene: boolean;
}

@Entity('tour_hotspots')
@Index('idx_tour_hotspots_scene_order', ['sceneId', 'displayOrder'])
export class TourHotspot {
    @PrimaryGeneratedColumn('uuid') id: string;
    @Column({ name: 'scene_id', type: 'uuid' }) sceneId: string;
    @Column({ length: 30 }) type: string;
    @Column({ length: 150 }) label: string;
    @Column({ type: 'numeric', precision: 8, scale: 3 }) pitch: number;
    @Column({ type: 'numeric', precision: 8, scale: 3 }) yaw: number;
    @Column({ name: 'target_scene_id', type: 'uuid', nullable: true }) targetSceneId: string | null;
    @Column({ name: 'target_artifact_id', type: 'uuid', nullable: true }) targetArtifactId: string | null;
    @Column({ name: 'info_text', type: 'text', nullable: true }) infoText: string | null;
    @Column({ name: 'display_order', type: 'int', default: 0 }) displayOrder: number;
    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('narrations')
@Index('idx_narrations_museum_artifact', ['museumId', 'artifactId'])
export class Narration extends TimestampedEntity {
    @PrimaryGeneratedColumn('uuid') id: string;
    @Column({ name: 'museum_id', type: 'uuid' }) museumId: string;
    @Column({ name: 'artifact_id', type: 'uuid', nullable: true }) artifactId: string | null;
    @Column({ name: 'scene_id', type: 'uuid', nullable: true }) sceneId: string | null;
    @Column({ length: 200, nullable: true, type: 'varchar' }) title: string | null;
    @Column({ name: 'text_content', type: 'text' }) textContent: string;
    @Column({ length: 15, default: 'vi-VN', type: 'varchar' }) language: string;
    @Column({ name: 'tts_provider', length: 80, nullable: true, type: 'varchar' }) ttsProvider: string | null;
    @Column({ name: 'voice_id', length: 120, nullable: true, type: 'varchar' }) voiceId: string | null;
    @Column({ name: 'speaking_rate', type: 'numeric', precision: 4, scale: 2, default: 1 }) speakingRate: string;
    @Column({ name: 'text_hash', length: 128, nullable: true, type: 'varchar' }) textHash: string | null;
    @Column({ name: 'audio_media_id', type: 'uuid', nullable: true }) audioMediaId: string | null;
    @Column({ length: 30, default: 'draft', type: 'varchar' }) status: string;
    @Column({ name: 'error_message', type: 'text', nullable: true }) errorMessage: string | null;
    @Column({ name: 'created_by', type: 'uuid', nullable: true }) createdBy: string | null;
}

@Entity('content_sources')
@Index('idx_content_sources_artifact', ['artifactId'])
export class ContentSource {
    @PrimaryGeneratedColumn('uuid') id: string;
    @Column({ name: 'artifact_id', type: 'uuid' }) artifactId: string;
    @Column({ length: 200, nullable: true, type: 'varchar' }) title: string;
    @Column({ length: 200, nullable: true, type: 'varchar' }) creator: string | null;
    @Column({ length: 200, nullable: true, type: 'varchar' }) publisher: string | null;
    @Column({ name: 'source_url', type: 'text', nullable: true }) sourceUrl: string | null;
    @Column({ name: 'publication_date', type: 'date', nullable: true }) publicationDate: string | null;
    @Column({ name: 'accessed_at', type: 'date', nullable: true }) accessedAt: string | null;
    @Column({ name: 'reference_note', type: 'text', nullable: true }) referenceNote: string | null;
    @Column({ name: 'source_type', length: 50, default: 'other' }) sourceType: string;
    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('favorites')
@Index('idx_favorites_user_created', ['userId', 'createdAt'])
export class Favorite {
    @PrimaryColumn({ name: 'user_id', type: 'uuid' }) userId: string;
    @PrimaryColumn({ name: 'artifact_id', type: 'uuid' }) artifactId: string;
    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('audit_logs')
@Index('idx_audit_logs_museum_created', ['museumId', 'createdAt'])
export class AuditLog {
    @PrimaryGeneratedColumn('uuid') id: string;
    @Column({ name: 'actor_user_id', type: 'uuid', nullable: true }) actorUserId: string | null;
    @Column({ name: 'museum_id', type: 'uuid', nullable: true }) museumId: string | null;
    @Column({ length: 100 }) action: string;
    @Column({ name: 'entity_type', length: 80 }) entityType: string;
    @Column({ name: 'entity_id', type: 'uuid', nullable: true }) entityId: string | null;
    @Column({ name: 'before_data', type: 'jsonb', nullable: true }) beforeData: Record<string, unknown> | null;
    @Column({ name: 'after_data', type: 'jsonb', nullable: true }) afterData: Record<string, unknown> | null;
    @Column({ name: 'ip_address', type: 'inet', nullable: true }) ipAddress: string | null;
    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('auth_sessions')
export class AuthSession {
    @PrimaryGeneratedColumn('uuid') id: string;
    @Column({ name: 'user_id', type: 'uuid' }) userId: string;
    @Column({ name: 'refresh_token_hash', type: 'text' }) refreshTokenHash: string;
    @Column({ name: 'expires_at', type: 'timestamptz' }) expiresAt: Date;
    @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true }) revokedAt: Date | null;
    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

export const ENTITIES = [
    User,
    Museum,
    MuseumMembership,
    Collection,
    Artifact,
    CollectionArtifact,
    Exhibition,
    ExhibitionArtifact,
    MediaAsset,
    ArtifactMedia,
    VirtualTour,
    TourScene,
    TourHotspot,
    Narration,
    ContentSource,
    Favorite,
    AuditLog,
    AuthSession,
];
