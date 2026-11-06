import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email varchar(255) NOT NULL,
        password_hash text NOT NULL, display_name varchar(150) NOT NULL,
        avatar_media_id uuid NULL, status varchar(30) NOT NULL DEFAULT 'active'
          CHECK (status IN ('active','suspended','pending')),
        platform_role varchar(30) NULL CHECK (platform_role IS NULL OR platform_role IN ('platform_admin')),
        email_verified_at timestamptz NULL, CONSTRAINT uq_users_email UNIQUE(email), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE museums (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(200) NOT NULL, slug varchar(220) NOT NULL,
        description text NULL, logo_media_id uuid NULL, cover_media_id uuid NULL, address text NULL,
        contact_email varchar(255) NULL, website_url text NULL,
        status varchar(30) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','suspended')),
        CONSTRAINT uq_museums_slug UNIQUE(slug), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE media_assets (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), museum_id uuid NULL REFERENCES museums(id) ON DELETE RESTRICT,
        uploaded_by uuid NULL REFERENCES users(id) ON DELETE SET NULL, original_name varchar(255) NOT NULL,
        storage_key text NOT NULL, public_url text NULL, mime_type varchar(150) NOT NULL,
        media_type varchar(30) NOT NULL CHECK (media_type IN ('image','video','audio','panorama','model3d','document')),
        file_size bigint NOT NULL CHECK (file_size >= 0), width int NULL, height int NULL,
        duration_seconds numeric(10,2) NULL, status varchar(30) NOT NULL DEFAULT 'uploading'
          CHECK (status IN ('uploading','ready','failed','archived')),
        metadata jsonb NULL, created_at timestamptz NOT NULL DEFAULT now(), CONSTRAINT uq_media_assets_storage_key UNIQUE(storage_key)
      );
      ALTER TABLE users ADD CONSTRAINT fk_users_avatar_media FOREIGN KEY (avatar_media_id) REFERENCES media_assets(id) ON DELETE SET NULL;
      ALTER TABLE museums ADD CONSTRAINT fk_museums_logo_media FOREIGN KEY (logo_media_id) REFERENCES media_assets(id) ON DELETE SET NULL;
      ALTER TABLE museums ADD CONSTRAINT fk_museums_cover_media FOREIGN KEY (cover_media_id) REFERENCES media_assets(id) ON DELETE SET NULL;
      CREATE TABLE museum_memberships (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), museum_id uuid NOT NULL REFERENCES museums(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role varchar(30) NOT NULL CHECK (role IN ('museum_admin','editor','reviewer')),
        status varchar(30) NOT NULL DEFAULT 'invited' CHECK (status IN ('invited','active','revoked')),
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_membership_museum_user UNIQUE(museum_id,user_id)
      );
      CREATE TABLE collections (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), museum_id uuid NOT NULL REFERENCES museums(id) ON DELETE RESTRICT,
        title varchar(220) NOT NULL, slug varchar(240) NOT NULL, description text NULL,
        cover_media_id uuid NULL REFERENCES media_assets(id) ON DELETE SET NULL,
        status varchar(30) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending','published','archived')),
        published_at timestamptz NULL, created_by uuid NULL REFERENCES users(id) ON DELETE SET NULL,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_collections_museum_slug UNIQUE(museum_id,slug), CONSTRAINT uq_collections_id_museum UNIQUE(id,museum_id)
      );
      CREATE INDEX idx_collections_museum_status ON collections(museum_id,status);
      CREATE TABLE artifacts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), museum_id uuid NOT NULL REFERENCES museums(id) ON DELETE RESTRICT,
        accession_number varchar(100) NULL, title varchar(250) NOT NULL, slug varchar(270) NOT NULL,
        summary varchar(500) NULL, description text NOT NULL, historical_period varchar(150) NULL,
        date_display varchar(150) NULL, material varchar(250) NULL, dimensions varchar(250) NULL,
        origin_location varchar(250) NULL, provenance text NULL, category varchar(120) NULL,
        status varchar(30) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending','published','archived')),
        review_note text NULL, published_at timestamptz NULL,
        created_by uuid NULL REFERENCES users(id) ON DELETE SET NULL, updated_by uuid NULL REFERENCES users(id) ON DELETE SET NULL,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_artifacts_museum_slug UNIQUE(museum_id,slug), CONSTRAINT uq_artifacts_id_museum UNIQUE(id,museum_id)
      );
      CREATE UNIQUE INDEX uq_artifacts_museum_accession ON artifacts(museum_id,accession_number) WHERE accession_number IS NOT NULL;
      CREATE INDEX idx_artifacts_museum_status_published ON artifacts(museum_id,status,published_at DESC);
      CREATE TABLE collection_artifacts (
        collection_id uuid NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
        artifact_id uuid NOT NULL REFERENCES artifacts(id) ON DELETE RESTRICT,
        display_order int NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY(collection_id,artifact_id)
      );
      CREATE TABLE exhibitions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), museum_id uuid NOT NULL REFERENCES museums(id) ON DELETE RESTRICT,
        title varchar(250) NOT NULL, slug varchar(270) NOT NULL, description text NULL,
        cover_media_id uuid NULL REFERENCES media_assets(id) ON DELETE SET NULL,
        starts_at timestamptz NULL, ends_at timestamptz NULL,
        status varchar(30) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending','published','archived')),
        published_at timestamptz NULL, created_by uuid NULL REFERENCES users(id) ON DELETE SET NULL,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_exhibitions_museum_slug UNIQUE(museum_id,slug), CONSTRAINT uq_exhibitions_id_museum UNIQUE(id,museum_id),
        CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at >= starts_at)
      );
      CREATE INDEX idx_exhibitions_museum_status ON exhibitions(museum_id,status);
      CREATE TABLE exhibition_artifacts (
        exhibition_id uuid NOT NULL REFERENCES exhibitions(id) ON DELETE CASCADE,
        artifact_id uuid NOT NULL REFERENCES artifacts(id) ON DELETE RESTRICT,
        display_order int NOT NULL DEFAULT 0, section_title varchar(200) NULL, curator_note text NULL,
        PRIMARY KEY(exhibition_id,artifact_id)
      );
      CREATE INDEX idx_media_assets_museum_status ON media_assets(museum_id,status);
      CREATE TABLE artifact_media (
        artifact_id uuid NOT NULL REFERENCES artifacts(id) ON DELETE CASCADE,
        media_asset_id uuid NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
        role varchar(30) NOT NULL CHECK (role IN ('cover','gallery','model3d','document','video')),
        display_order int NOT NULL DEFAULT 0, alt_text text NULL,
        PRIMARY KEY(artifact_id,media_asset_id)
      );
      CREATE TABLE virtual_tours (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), museum_id uuid NOT NULL REFERENCES museums(id) ON DELETE RESTRICT,
        title varchar(250) NOT NULL, slug varchar(270) NOT NULL, description text NULL,
        cover_media_id uuid NULL REFERENCES media_assets(id) ON DELETE SET NULL,
        status varchar(30) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending','published','archived')),
        published_at timestamptz NULL, created_by uuid NULL REFERENCES users(id) ON DELETE SET NULL,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_virtual_tours_museum_slug UNIQUE(museum_id,slug), CONSTRAINT uq_virtual_tours_id_museum UNIQUE(id,museum_id)
      );
      CREATE INDEX idx_virtual_tours_museum_status ON virtual_tours(museum_id,status);
      CREATE TABLE tour_scenes (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tour_id uuid NOT NULL REFERENCES virtual_tours(id) ON DELETE CASCADE,
        title varchar(200) NOT NULL, description text NULL,
        panorama_media_id uuid NULL REFERENCES media_assets(id) ON DELETE SET NULL,
        thumbnail_media_id uuid NULL REFERENCES media_assets(id) ON DELETE SET NULL,
        initial_yaw numeric(8,3) NOT NULL DEFAULT 0, initial_pitch numeric(8,3) NOT NULL DEFAULT 0,
        display_order int NOT NULL, is_start_scene boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_tour_scenes_id_tour UNIQUE(id,tour_id)
      );
      CREATE INDEX idx_tour_scenes_tour_order ON tour_scenes(tour_id,display_order);
      CREATE UNIQUE INDEX uq_tour_scenes_one_start ON tour_scenes(tour_id) WHERE is_start_scene=true;
      CREATE TABLE tour_hotspots (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), scene_id uuid NOT NULL REFERENCES tour_scenes(id) ON DELETE CASCADE,
        type varchar(30) NOT NULL CHECK (type IN ('scene','artifact','info')), label varchar(150) NOT NULL,
        pitch numeric(8,3) NOT NULL CHECK (pitch BETWEEN -90 AND 90), yaw numeric(8,3) NOT NULL CHECK (yaw BETWEEN -360 AND 360),
        target_scene_id uuid NULL REFERENCES tour_scenes(id) ON DELETE RESTRICT,
        target_artifact_id uuid NULL REFERENCES artifacts(id) ON DELETE RESTRICT,
        info_text text NULL, display_order int NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(),
        CHECK ((type='scene' AND target_scene_id IS NOT NULL AND target_artifact_id IS NULL AND info_text IS NULL)
          OR (type='artifact' AND target_artifact_id IS NOT NULL AND target_scene_id IS NULL AND info_text IS NULL)
          OR (type='info' AND info_text IS NOT NULL AND target_scene_id IS NULL AND target_artifact_id IS NULL))
      );
      CREATE INDEX idx_tour_hotspots_scene_order ON tour_hotspots(scene_id,display_order);
      CREATE TABLE narrations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), museum_id uuid NOT NULL REFERENCES museums(id) ON DELETE RESTRICT,
        artifact_id uuid NULL REFERENCES artifacts(id) ON DELETE CASCADE,
        scene_id uuid NULL REFERENCES tour_scenes(id) ON DELETE CASCADE,
        title varchar(200) NULL, text_content text NOT NULL, language varchar(15) NOT NULL DEFAULT 'vi-VN',
        tts_provider varchar(80) NULL, voice_id varchar(120) NULL, speaking_rate numeric(4,2) NOT NULL DEFAULT 1.0,
        text_hash varchar(128) NULL, audio_media_id uuid NULL REFERENCES media_assets(id) ON DELETE SET NULL,
        status varchar(30) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','queued','processing','ready','failed','stale')),
        error_message text NULL, created_by uuid NULL REFERENCES users(id) ON DELETE SET NULL,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
        CHECK ((artifact_id IS NOT NULL)::int + (scene_id IS NOT NULL)::int = 1), CHECK (speaking_rate BETWEEN 0.5 AND 2.0)
      );
      CREATE INDEX idx_narrations_museum_artifact ON narrations(museum_id,artifact_id);
      CREATE TABLE content_sources (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), artifact_id uuid NOT NULL REFERENCES artifacts(id) ON DELETE CASCADE,
        title varchar(300) NOT NULL, creator varchar(200) NULL, publisher varchar(200) NULL, source_url text NULL,
        publication_date date NULL, accessed_at date NULL, reference_note text NULL,
        source_type varchar(50) NOT NULL DEFAULT 'other' CHECK (source_type IN ('book','archive','paper','website','catalog','interview','other')),
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_content_sources_artifact ON content_sources(artifact_id);
      CREATE TABLE favorites (
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        artifact_id uuid NOT NULL REFERENCES artifacts(id) ON DELETE CASCADE,
        created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,artifact_id)
      );
      CREATE INDEX idx_favorites_user_created ON favorites(user_id,created_at DESC);
      CREATE TABLE audit_logs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_user_id uuid NULL REFERENCES users(id) ON DELETE SET NULL,
        museum_id uuid NULL REFERENCES museums(id) ON DELETE SET NULL, action varchar(100) NOT NULL,
        entity_type varchar(80) NOT NULL, entity_id uuid NULL, before_data jsonb NULL, after_data jsonb NULL,
        ip_address inet NULL, created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_audit_logs_museum_created ON audit_logs(museum_id,created_at DESC);
      CREATE TABLE auth_sessions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        refresh_token_hash text NOT NULL, expires_at timestamptz NOT NULL, revoked_at timestamptz NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_auth_sessions_user ON auth_sessions(user_id);

      CREATE FUNCTION dm_check_collection_artifact_museum() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE collection_museum uuid; artifact_museum uuid;
      BEGIN
        SELECT museum_id INTO collection_museum FROM collections WHERE id=NEW.collection_id;
        SELECT museum_id INTO artifact_museum FROM artifacts WHERE id=NEW.artifact_id;
        IF collection_museum IS DISTINCT FROM artifact_museum THEN RAISE EXCEPTION 'Cross-museum collection/artifact link is forbidden' USING ERRCODE='23514'; END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER trg_collection_artifact_museum BEFORE INSERT OR UPDATE ON collection_artifacts FOR EACH ROW EXECUTE FUNCTION dm_check_collection_artifact_museum();

      CREATE FUNCTION dm_check_exhibition_artifact_museum() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE exhibition_museum uuid; artifact_museum uuid;
      BEGIN
        SELECT museum_id INTO exhibition_museum FROM exhibitions WHERE id=NEW.exhibition_id;
        SELECT museum_id INTO artifact_museum FROM artifacts WHERE id=NEW.artifact_id;
        IF exhibition_museum IS DISTINCT FROM artifact_museum THEN RAISE EXCEPTION 'Cross-museum exhibition/artifact link is forbidden' USING ERRCODE='23514'; END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER trg_exhibition_artifact_museum BEFORE INSERT OR UPDATE ON exhibition_artifacts FOR EACH ROW EXECUTE FUNCTION dm_check_exhibition_artifact_museum();

      CREATE FUNCTION dm_check_hotspot_targets() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE source_tour uuid; target_tour uuid; source_museum uuid; artifact_museum uuid;
      BEGIN
        SELECT s.tour_id, t.museum_id INTO source_tour, source_museum FROM tour_scenes s JOIN virtual_tours t ON t.id=s.tour_id WHERE s.id=NEW.scene_id;
        IF NEW.target_scene_id IS NOT NULL THEN
          SELECT tour_id INTO target_tour FROM tour_scenes WHERE id=NEW.target_scene_id;
          IF target_tour IS DISTINCT FROM source_tour THEN RAISE EXCEPTION 'Hotspot scene target must belong to the same tour' USING ERRCODE='23514'; END IF;
        END IF;
        IF NEW.target_artifact_id IS NOT NULL THEN
          SELECT museum_id INTO artifact_museum FROM artifacts WHERE id=NEW.target_artifact_id;
          IF artifact_museum IS DISTINCT FROM source_museum THEN RAISE EXCEPTION 'Hotspot artifact target must belong to the same museum' USING ERRCODE='23514'; END IF;
        END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER trg_hotspot_target_scope BEFORE INSERT OR UPDATE ON tour_hotspots FOR EACH ROW EXECUTE FUNCTION dm_check_hotspot_targets();

      CREATE FUNCTION dm_check_narration_scope() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE owner_museum uuid;
      BEGIN
        IF NEW.artifact_id IS NOT NULL THEN SELECT museum_id INTO owner_museum FROM artifacts WHERE id=NEW.artifact_id;
        ELSE SELECT t.museum_id INTO owner_museum FROM tour_scenes s JOIN virtual_tours t ON t.id=s.tour_id WHERE s.id=NEW.scene_id; END IF;
        IF owner_museum IS DISTINCT FROM NEW.museum_id THEN RAISE EXCEPTION 'Narration museum scope does not match parent' USING ERRCODE='23514'; END IF;
        IF NEW.audio_media_id IS NOT NULL THEN SELECT museum_id INTO owner_museum FROM media_assets WHERE id=NEW.audio_media_id; IF owner_museum IS NOT NULL AND owner_museum IS DISTINCT FROM NEW.museum_id THEN RAISE EXCEPTION 'Narration audio belongs to another museum' USING ERRCODE='23514'; END IF; END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER trg_narration_scope BEFORE INSERT OR UPDATE ON narrations FOR EACH ROW EXECUTE FUNCTION dm_check_narration_scope();

      CREATE FUNCTION dm_check_media_scope() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE artifact_museum uuid; media_museum uuid;
      BEGIN
        SELECT museum_id INTO artifact_museum FROM artifacts WHERE id=NEW.artifact_id;
        SELECT museum_id INTO media_museum FROM media_assets WHERE id=NEW.media_asset_id;
        IF media_museum IS NOT NULL AND media_museum IS DISTINCT FROM artifact_museum THEN RAISE EXCEPTION 'Media asset belongs to another museum' USING ERRCODE='23514'; END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER trg_artifact_media_scope BEFORE INSERT OR UPDATE ON artifact_media FOR EACH ROW EXECUTE FUNCTION dm_check_media_scope();

      CREATE FUNCTION dm_check_tour_scene_media_scope() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE owner_museum uuid; media_museum uuid;
      BEGIN
        SELECT museum_id INTO owner_museum FROM virtual_tours WHERE id=NEW.tour_id;
        IF NEW.panorama_media_id IS NOT NULL THEN SELECT museum_id INTO media_museum FROM media_assets WHERE id=NEW.panorama_media_id; IF media_museum IS NOT NULL AND media_museum IS DISTINCT FROM owner_museum THEN RAISE EXCEPTION 'Scene panorama belongs to another museum' USING ERRCODE='23514'; END IF; END IF;
        IF NEW.thumbnail_media_id IS NOT NULL THEN SELECT museum_id INTO media_museum FROM media_assets WHERE id=NEW.thumbnail_media_id; IF media_museum IS NOT NULL AND media_museum IS DISTINCT FROM owner_museum THEN RAISE EXCEPTION 'Scene thumbnail belongs to another museum' USING ERRCODE='23514'; END IF; END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER trg_tour_scene_media_scope BEFORE INSERT OR UPDATE ON tour_scenes FOR EACH ROW EXECUTE FUNCTION dm_check_tour_scene_media_scope();

      CREATE FUNCTION dm_check_owned_cover_media_scope() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE owner_museum uuid; media_museum uuid; media_id uuid;
      BEGIN
        owner_museum := NEW.museum_id;
        IF TG_TABLE_NAME='collections' THEN media_id := NEW.cover_media_id;
        ELSIF TG_TABLE_NAME='exhibitions' THEN media_id := NEW.cover_media_id;
        ELSIF TG_TABLE_NAME='virtual_tours' THEN media_id := NEW.cover_media_id;
        ELSE RETURN NEW; END IF;
        IF media_id IS NOT NULL THEN SELECT museum_id INTO media_museum FROM media_assets WHERE id=media_id; IF media_museum IS NOT NULL AND media_museum IS DISTINCT FROM owner_museum THEN RAISE EXCEPTION 'Cover media belongs to another museum' USING ERRCODE='23514'; END IF; END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER trg_collection_cover_scope BEFORE INSERT OR UPDATE ON collections FOR EACH ROW EXECUTE FUNCTION dm_check_owned_cover_media_scope();
      CREATE TRIGGER trg_exhibition_cover_scope BEFORE INSERT OR UPDATE ON exhibitions FOR EACH ROW EXECUTE FUNCTION dm_check_owned_cover_media_scope();
      CREATE TRIGGER trg_tour_cover_scope BEFORE INSERT OR UPDATE ON virtual_tours FOR EACH ROW EXECUTE FUNCTION dm_check_owned_cover_media_scope();

      CREATE FUNCTION dm_check_museum_media_scope() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE media_museum uuid;
      BEGIN
        IF NEW.logo_media_id IS NOT NULL THEN SELECT museum_id INTO media_museum FROM media_assets WHERE id=NEW.logo_media_id; IF media_museum IS NOT NULL AND media_museum IS DISTINCT FROM NEW.id THEN RAISE EXCEPTION 'Museum logo media belongs to another museum' USING ERRCODE='23514'; END IF; END IF;
        IF NEW.cover_media_id IS NOT NULL THEN SELECT museum_id INTO media_museum FROM media_assets WHERE id=NEW.cover_media_id; IF media_museum IS NOT NULL AND media_museum IS DISTINCT FROM NEW.id THEN RAISE EXCEPTION 'Museum cover media belongs to another museum' USING ERRCODE='23514'; END IF; END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER trg_museum_media_scope BEFORE INSERT OR UPDATE ON museums FOR EACH ROW EXECUTE FUNCTION dm_check_museum_media_scope();
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS auth_sessions, audit_logs, favorites, content_sources, narrations, tour_hotspots, tour_scenes, virtual_tours, artifact_media, exhibition_artifacts, exhibitions, collection_artifacts, artifacts, collections, museum_memberships, media_assets, museums, users CASCADE;
      DROP FUNCTION IF EXISTS dm_check_museum_media_scope(); DROP FUNCTION IF EXISTS dm_check_owned_cover_media_scope(); DROP FUNCTION IF EXISTS dm_check_tour_scene_media_scope(); DROP FUNCTION IF EXISTS dm_check_media_scope(); DROP FUNCTION IF EXISTS dm_check_narration_scope();
      DROP FUNCTION IF EXISTS dm_check_hotspot_targets(); DROP FUNCTION IF EXISTS dm_check_exhibition_artifact_museum(); DROP FUNCTION IF EXISTS dm_check_collection_artifact_museum();`);
  }
}
