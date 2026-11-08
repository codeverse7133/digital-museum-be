import {
    ConflictException,
    Injectable,
    NotFoundException,
    UnauthorizedException,
    BadRequestException,
    NotImplementedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { DataSource, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { extname, join, resolve, sep } from 'path';
import { unlink } from 'fs/promises';
import { assertEquirectangularRatio, readImageDimensions } from './media/image-dimensions';
import { assertHotspotTarget, assertSingleNarrationTarget, transitionArtifactStatus } from './common/workflow';
import { TtsService } from './narrations/tts.service';
import {
    Artifact,
    ArtifactMedia,
    AuditLog,
    AuthSession,
    Collection,
    CollectionArtifact,
    ContentSource,
    Exhibition,
    ExhibitionArtifact,
    Favorite,
    MediaAsset,
    Museum,
    MuseumMembership,
    Narration,
    TourHotspot,
    TourScene,
    User,
    VirtualTour,
} from './entities';

@Injectable()
export class PlatformService {
    constructor(
        private readonly db: DataSource,
        private readonly jwt: JwtService,
        private readonly config: ConfigService,
        private readonly tts: TtsService,
    ) {}
    private repo(entity: any): Repository<any> {
        return this.db.getRepository(entity);
    }
    private page(query: any) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        return { page, limit, skip: (page - 1) * limit };
    }
    private paged<T>(data: T[], total: number, page: number, limit: number) {
        return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
    }
    private async audit(input: Partial<AuditLog>) {
        await this.repo(AuditLog).save(this.repo(AuditLog).create(input));
    }
    private tokenHash(token: string) {
        return createHash('sha256').update(token).digest('hex');
    }
    private safeUser(user: User) {
        return { id: user.id, email: user.email, displayName: user.displayName, status: user.status, platformRole: user.platformRole };
    }

    async register(input: { email: string; password: string; displayName: string }) {
        const users = this.repo(User);
        if (await users.findOne({ where: { email: input.email.toLowerCase() } })) throw new ConflictException('Email already registered');
        const user = users.create({
            email: input.email.toLowerCase(),
            passwordHash: await bcrypt.hash(input.password, 12),
            displayName: input.displayName,
            status: 'active',
        });
        const saved = await users.save(user);
        return { data: this.safeUser(saved) };
    }
    async login(input: { email: string; password: string }) {
        const user = await this.repo(User)
            .createQueryBuilder('u')
            .addSelect('u.passwordHash')
            .where('u.email = :email', { email: input.email.toLowerCase() })
            .getOne();
        if (!user || user.status !== 'active' || !(await bcrypt.compare(input.password, user.passwordHash)))
            throw new UnauthorizedException('AUTH_INVALID_CREDENTIALS');
        return this.issueTokens(user);
    }
    private async issueTokens(user: User) {
        const accessToken = await this.jwt.signAsync(
            { sub: user.id, email: user.email, platformRole: user.platformRole },
            { secret: this.config.get('JWT_ACCESS_SECRET'), expiresIn: this.config.get('JWT_ACCESS_TTL', '15m') as any },
        );
        const refreshToken = await this.jwt.signAsync(
            { sub: user.id, typ: 'refresh', nonce: randomBytes(16).toString('hex') },
            { secret: this.config.get('JWT_REFRESH_SECRET'), expiresIn: `${Number(this.config.get('JWT_REFRESH_TTL_DAYS', 30))}d` as any },
        );
        const expiresAt = new Date(Date.now() + Number(this.config.get('JWT_REFRESH_TTL_DAYS', 30)) * 86400000);
        await this.repo(AuthSession).save(
            this.repo(AuthSession).create({ userId: user.id, refreshTokenHash: this.tokenHash(refreshToken), expiresAt, revokedAt: null }),
        );
        return { data: { user: this.safeUser(user) }, accessToken, refreshToken };
    }
    async refresh(refreshToken: string) {
        if (!refreshToken) throw new UnauthorizedException('Refresh token required');
        let payload: any;
        try {
            payload = await this.jwt.verifyAsync(refreshToken, { secret: this.config.get('JWT_REFRESH_SECRET') });
        } catch {
            throw new UnauthorizedException('AUTH_TOKEN_EXPIRED');
        }
        if (payload.typ !== 'refresh') throw new UnauthorizedException('Invalid refresh token');
        const sessions = this.repo(AuthSession);
        const session = await sessions
            .createQueryBuilder('s')
            .where('s.user_id = :userId AND s.refresh_token_hash = :hash AND s.revoked_at IS NULL', {
                userId: payload.sub,
                hash: this.tokenHash(refreshToken),
            })
            .getOne();
        if (!session || session.expiresAt <= new Date()) throw new UnauthorizedException('Refresh session revoked or expired');
        const revoked = await sessions
            .createQueryBuilder()
            .update()
            .set({ revokedAt: new Date() })
            .where('id = :id AND revoked_at IS NULL', { id: session.id })
            .execute();
        if (!revoked.affected) throw new UnauthorizedException('Refresh token has already been used');
        const user = await this.repo(User).findOne({ where: { id: payload.sub, status: 'active' } });
        if (!user) throw new UnauthorizedException('User unavailable');
        return this.issueTokens(user);
    }
    async logout(refreshToken?: string) {
        if (refreshToken)
            await this.repo(AuthSession)
                .createQueryBuilder()
                .update()
                .set({ revokedAt: new Date() })
                .where('refresh_token_hash = :hash AND revoked_at IS NULL', { hash: this.tokenHash(refreshToken) })
                .execute();
        return { data: { loggedOut: true } };
    }
    async me(userId: string) {
        const user = await this.repo(User).findOne({ where: { id: userId } });
        if (!user) throw new NotFoundException();
        return { data: this.safeUser(user) };
    }
    async myMuseums(userId: string) {
        const data = await this.repo(MuseumMembership)
            .createQueryBuilder('mm')
            .innerJoin(Museum, 'm', 'm.id = mm.museum_id')
            .select('m.id', 'id')
            .addSelect('m.name', 'name')
            .addSelect('m.slug', 'slug')
            .addSelect('m.address', 'address')
            .addSelect('mm.role', 'role')
            .where('mm.user_id = :userId AND mm.status = :status AND m.status = :museumStatus', { userId, status: 'active', museumStatus: 'active' })
            .orderBy('m.name', 'ASC')
            .getRawMany();
        return { data };
    }
    async updateProfile(userId: string, input: any) {
        await this.repo(User).update(userId, { displayName: input.displayName });
        return this.me(userId);
    }

    async listMuseums(query: any) {
        const { page, limit, skip } = this.page(query);
        const [data, total] = await this.repo(Museum).findAndCount({ where: { status: 'active' }, order: { name: 'ASC' }, skip, take: limit });
        return this.paged(data, total, page, limit);
    }
    async museumBySlug(slug: string) {
        const museum = await this.repo(Museum).findOne({ where: { slug, status: 'active' } });
        if (!museum) throw new NotFoundException();
        return { data: museum };
    }
    async createMuseum(input: any, actorId: string) {
        const saved = await this.repo(Museum).save(this.repo(Museum).create({ ...input, status: 'draft' }));
        await this.audit({
            actorUserId: actorId,
            museumId: saved.id,
            action: 'museum.created',
            entityType: 'museum',
            entityId: saved.id,
            afterData: { name: saved.name, slug: saved.slug },
        });
        return { data: saved };
    }
    async updateMuseum(id: string, input: any, actorId: string) {
        const repo = this.repo(Museum);
        const museum = await repo.findOne({ where: { id } });
        if (!museum) throw new NotFoundException();
        const before = { name: museum.name, slug: museum.slug, status: museum.status };
        Object.assign(museum, input);
        const saved = await repo.save(museum);
        await this.audit({
            actorUserId: actorId,
            museumId: id,
            action: 'museum.updated',
            entityType: 'museum',
            entityId: id,
            beforeData: before,
            afterData: { name: saved.name, slug: saved.slug, status: saved.status },
        });
        return { data: saved };
    }
    async setMuseumStatus(id: string, status: 'active' | 'suspended', actorId: string) {
        const repo = this.repo(Museum);
        const museum = await repo.findOne({ where: { id } });
        if (!museum) throw new NotFoundException();
        const before = { status: museum.status };
        museum.status = status;
        await repo.save(museum);
        await this.audit({
            actorUserId: actorId,
            museumId: id,
            action: `museum.${status}`,
            entityType: 'museum',
            entityId: id,
            beforeData: before,
            afterData: { status },
        });
        return { data: museum };
    }
    async listAuditLogs(museumId?: string) {
        return { data: await this.repo(AuditLog).find({ where: museumId ? { museumId } : {}, order: { createdAt: 'DESC' }, take: 200 }) };
    }
    async listMembers(museumId: string) {
        return { data: await this.repo(MuseumMembership).find({ where: { museumId }, order: { createdAt: 'DESC' } }) };
    }
    async addMember(museumId: string, input: any, actorId: string) {
        if (!(await this.repo(User).exists({ where: { id: input.userId } }))) throw new NotFoundException('User not found');
        const repo = this.repo(MuseumMembership);
        const exists = await repo.findOne({ where: { museumId, userId: input.userId } });
        if (exists) throw new ConflictException('Membership already exists');
        const saved = await repo.save(repo.create({ museumId, userId: input.userId, role: input.role, status: input.status || 'active' }));
        await this.audit({
            actorUserId: actorId,
            museumId,
            action: 'membership.created',
            entityType: 'museum_membership',
            entityId: saved.id,
            afterData: { userId: saved.userId, role: saved.role, status: saved.status },
        });
        return { data: saved };
    }
    async updateMember(museumId: string, id: string, input: any, actorId: string) {
        const repo = this.repo(MuseumMembership);
        const item = await repo.findOne({ where: { id, museumId } });
        if (!item) throw new NotFoundException();
        const before = { role: item.role, status: item.status };
        Object.assign(item, input);
        await repo.save(item);
        await this.audit({
            actorUserId: actorId,
            museumId,
            action: 'membership.updated',
            entityType: 'museum_membership',
            entityId: id,
            beforeData: before,
            afterData: { role: item.role, status: item.status },
        });
        return { data: item };
    }
    async removeMember(museumId: string, id: string, actorId: string) {
        const repo = this.repo(MuseumMembership);
        const item = await repo.findOne({ where: { id, museumId } });
        if (!item) throw new NotFoundException();
        item.status = 'revoked';
        await repo.save(item);
        await this.audit({ actorUserId: actorId, museumId, action: 'membership.revoked', entityType: 'museum_membership', entityId: id });
        return { data: { revoked: true } };
    }

    async manageArtifacts(query: any, museumId: string) {
        const { page, limit, skip } = this.page(query);
        const qb = this.repo(Artifact).createQueryBuilder('a').where('a.museum_id = :museumId', { museumId });
        if (query.keyword) qb.andWhere('(a.title ILIKE :kw OR a.accession_number ILIKE :kw OR a.summary ILIKE :kw)', { kw: `%${query.keyword}%` });
        if (query.status) qb.andWhere('a.status = :status', { status: query.status });
        const [data, total] = await qb.orderBy('a.updatedAt', 'DESC').skip(skip).take(limit).getManyAndCount();
        return this.paged(data, total, page, limit);
    }

    async publicArtifacts(query: any, museumId?: string) {
        const { page, limit, skip } = this.page(query);
        const qb = this.repo(Artifact)
            .createQueryBuilder('a')
            .innerJoin('museums', 'm', 'm.id=a.museum_id')
            .where('a.status = :status AND m.status = :museumStatus', { status: 'published', museumStatus: 'active' });
        if (museumId) qb.andWhere('a.museum_id = :museumId', { museumId });
        if (query.keyword) qb.andWhere('(a.title ILIKE :kw OR a.summary ILIKE :kw OR a.description ILIKE :kw)', { kw: `%${query.keyword}%` });
        if (query.category) qb.andWhere('a.category = :category', { category: query.category });
        if (query.historicalPeriod) qb.andWhere('a.historical_period ILIKE :period', { period: `%${query.historicalPeriod}%` });
        const [data, total] = await qb.orderBy('a.publishedAt', 'DESC').skip(skip).take(limit).getManyAndCount();
        return this.paged(data, total, page, limit);
    }
    async artifactBySlug(slug: string) {
        const item = await this.repo(Artifact)
            .createQueryBuilder('a')
            .innerJoin('museums', 'm', 'm.id=a.museum_id')
            .where('a.slug=:slug AND a.status=:s AND m.status=:ms', { slug, s: 'published', ms: 'active' })
            .getOne();
        if (!item) throw new NotFoundException();
        return this.artifactDetail(item.id);
    }
    async artifactDetail(id: string) {
        const artifact = await this.repo(Artifact)
            .createQueryBuilder('a')
            .innerJoinAndSelect('museums', 'm', 'm.id=a.museum_id')
            .where('a.id=:id AND a.status=:published AND m.status=:active', { id, published: 'published', active: 'active' })
            .getOne();
        if (!artifact) throw new NotFoundException();
        const [links, narrations, sources] = await Promise.all([
            this.repo(ArtifactMedia).find({ where: { artifactId: id }, order: { displayOrder: 'ASC' } }),
            this.repo(Narration).find({ where: { artifactId: id }, order: { createdAt: 'ASC' } }),
            this.repo(ContentSource).find({ where: { artifactId: id } }),
        ]);
        const mediaIds = [...links.map((x) => x.mediaAssetId), ...narrations.map((x) => x.audioMediaId).filter(Boolean)];
        const media = mediaIds.length ? await this.repo(MediaAsset).find({ where: mediaIds.map((mediaId) => ({ id: mediaId })) }) : [];
        const museum = await this.repo(Museum).findOne({ where: { id: artifact.museumId } });
        return {
            data: {
                ...artifact,
                museum,
                media: links
                    .map((link) => ({ ...link, asset: media.find((m) => m.id === link.mediaAssetId) }))
                    .filter((x) => x.asset?.status === 'ready'),
                narrations: narrations.map((n) => ({ ...n, audioMedia: media.find((m) => m.id === n.audioMediaId && m.status === 'ready') || null })),
                sources,
            },
        };
    }
    async createArtifact(museumId: string, input: any, actorId: string) {
        const repo = this.repo(Artifact);
        const saved = await repo.save(
            repo.create({ ...input, museumId, status: 'published', publishedAt: new Date(), createdBy: actorId, updatedBy: actorId }),
        );
        await this.audit({
            actorUserId: actorId,
            museumId,
            action: 'artifact.created',
            entityType: 'artifact',
            entityId: saved.id,
            afterData: { title: saved.title, status: saved.status },
        });
        return { data: saved };
    }
    async updateArtifact(museumId: string, id: string, input: any, actorId: string) {
        const repo = this.repo(Artifact);
        const item = await repo.findOne({ where: { id, museumId } });
        if (!item) throw new NotFoundException();
        const before = { title: item.title, status: item.status };
        Object.assign(item, input, { updatedBy: actorId });
        if (item.status === 'archived') throw new BadRequestException('Archived artifacts cannot be edited');
        await repo.save(item);
        await this.audit({
            actorUserId: actorId,
            museumId,
            action: 'artifact.updated',
            entityType: 'artifact',
            entityId: id,
            beforeData: before,
            afterData: { title: item.title, status: item.status },
        });
        return { data: item };
    }
    async workflowArtifact(museumId: string, id: string, action: string, note: string | undefined, actorId: string) {
        const repo = this.repo(Artifact);
        const item = await repo.findOne({ where: { id, museumId } });
        if (!item) throw new NotFoundException();
        const before = { status: item.status, reviewNote: item.reviewNote };
        let transition: { status: 'draft' | 'pending' | 'published' | 'archived'; reviewNote: string | null };
        try {
            transition = transitionArtifactStatus(item.status as any, action as any, note);
        } catch (error) {
            throw new BadRequestException((error as Error).message);
        }
        if (action === 'approve') item.reviewNote = null;
        item.status = transition.status;
        item.reviewNote = transition.reviewNote;
        if (action === 'publish') {
            if (!item.title || !item.description) throw new BadRequestException('Artifact title and description are required');
            item.publishedAt = new Date();
        }
        await repo.save(item);
        await this.audit({
            actorUserId: actorId,
            museumId,
            action: `artifact.${action}`,
            entityType: 'artifact',
            entityId: id,
            beforeData: before,
            afterData: { status: item.status, reviewNote: item.reviewNote },
        });
        return { data: item };
    }
    async archiveArtifact(museumId: string, id: string, actorId: string) {
        const repo = this.repo(Artifact);
        const item = await repo.findOne({ where: { id, museumId } });
        if (!item) throw new NotFoundException();
        item.status = 'archived';
        item.publishedAt = null;
        await repo.save(item);
        await this.audit({ actorUserId: actorId, museumId, action: 'artifact.archived', entityType: 'artifact', entityId: id });
        return { data: { archived: true } };
    }

    async workflowCollection(museumId: string, id: string, action: 'submit' | 'publish', actorId: string) {
        const repo = this.repo(Collection);
        const item = await repo.findOne({ where: { id, museumId } });
        if (!item) throw new NotFoundException();
        if (action === 'submit' && item.status !== 'draft') throw new BadRequestException('Only draft collections can be submitted');
        if (action === 'publish' && item.status !== 'pending') throw new BadRequestException('Collection must be pending before publish');
        const before = { status: item.status };
        item.status = action === 'submit' ? 'pending' : 'published';
        if (action === 'publish') item.publishedAt = new Date();
        await repo.save(item);
        await this.audit({
            actorUserId: actorId,
            museumId,
            action: `collection.${action}`,
            entityType: 'collection',
            entityId: id,
            beforeData: before,
            afterData: { status: item.status },
        });
        return { data: item };
    }
    async publicCollections(museumId: string | undefined, query: any) {
        const { page, limit, skip } = this.page(query);
        const qb = this.repo(Collection)
            .createQueryBuilder('c')
            .innerJoin('museums', 'm', 'm.id=c.museum_id')
            .where('c.status=:s AND m.status=:ms', { s: 'published', ms: 'active' });
        if (museumId) qb.andWhere('c.museum_id=:museumId', { museumId });
        const [data, total] = await qb.orderBy('c.publishedAt', 'DESC').skip(skip).take(limit).getManyAndCount();
        return this.paged(data, total, page, limit);
    }
    async collectionBySlug(slug: string) {
        const item = await this.repo(Collection)
            .createQueryBuilder('c')
            .innerJoin('museums', 'm', 'm.id=c.museum_id')
            .where('c.slug=:slug AND c.status=:s AND m.status=:ms', { slug, s: 'published', ms: 'active' })
            .getOne();
        if (!item) throw new NotFoundException();
        return this.collectionDetail(item.id);
    }
    async collectionDetail(id: string) {
        const item = await this.repo(Collection)
            .createQueryBuilder('c')
            .innerJoin('museums', 'm', 'm.id=c.museum_id')
            .where('c.id=:id AND c.status=:s AND m.status=:ms', { id, s: 'published', ms: 'active' })
            .getOne();
        if (!item) throw new NotFoundException();
        const links = await this.repo(CollectionArtifact).find({ where: { collectionId: id }, order: { displayOrder: 'ASC' } });
        const artifacts = links.length ? await this.repo(Artifact).find({ where: links.map((x) => ({ id: x.artifactId })) }) : [];
        return {
            data: {
                ...item,
                artifacts: links
                    .map((x) => ({ ...x, artifact: artifacts.find((a) => a.id === x.artifactId) }))
                    .filter((x) => x.artifact?.status === 'published'),
            },
        };
    }
    async createCollection(museumId: string, input: any, actorId: string) {
        const repo = this.repo(Collection);
        const saved = await repo.save(repo.create({ ...input, museumId, status: 'draft', createdBy: actorId }));
        await this.audit({ actorUserId: actorId, museumId, action: 'collection.created', entityType: 'collection', entityId: saved.id });
        return { data: saved };
    }
    async updateCollection(museumId: string, id: string, input: any, actorId?: string) {
        const repo = this.repo(Collection);
        const item = await repo.findOne({ where: { id, museumId } });
        if (!item) throw new NotFoundException();
        const before = { title: item.title, slug: item.slug, status: item.status };
        Object.assign(item, input);
        if (item.status === 'published') item.status = 'pending';
        const saved = await repo.save(item);
        await this.audit({
            actorUserId: actorId || null,
            museumId,
            action: 'collection.updated',
            entityType: 'collection',
            entityId: id,
            beforeData: before,
            afterData: { title: saved.title, slug: saved.slug, status: saved.status },
        });
        return { data: saved };
    }
    async replaceCollectionArtifacts(museumId: string, id: string, links: any[], actorId: string) {
        const collection = await this.repo(Collection).findOne({ where: { id, museumId } });
        if (!collection) throw new NotFoundException();
        const artifactIds = links.map((x) => x.artifactId);
        const artifacts = artifactIds.length ? await this.repo(Artifact).find({ where: artifactIds.map((id) => ({ id, museumId })) }) : [];
        if (artifacts.length !== new Set(artifactIds).size) throw new BadRequestException('All artifacts must belong to the same museum');
        await this.db.transaction(async (manager) => {
            await manager.delete(CollectionArtifact, { collectionId: id });
            if (links.length)
                await manager.insert(
                    CollectionArtifact,
                    links.map((x) => ({ collectionId: id, artifactId: x.artifactId, displayOrder: x.displayOrder ?? 0 })),
                );
        });
        await this.audit({
            actorUserId: actorId,
            museumId,
            action: 'collection.artifacts_replaced',
            entityType: 'collection',
            entityId: id,
            afterData: { artifactIds },
        });
        return { data: { collectionId: id, artifactIds } };
    }

    async listManagedCollections(museumId: string, query: any) {
        const { page, limit, skip } = this.page(query);
        const qb = this.repo(Collection).createQueryBuilder('c').where('c.museum_id = :museumId', { museumId });
        if (query.keyword) qb.andWhere('(c.title ILIKE :kw OR c.summary ILIKE :kw)', { kw: `%${query.keyword}%` });
        if (query.status) qb.andWhere('c.status = :status', { status: query.status });
        const [data, total] = await qb.orderBy('c.updatedAt', 'DESC').skip(skip).take(limit).getManyAndCount();
        return this.paged(data, total, page, limit);
    }

    async archiveCollection(museumId: string, id: string, actorId: string) {
        const repo = this.repo(Collection);
        const item = await repo.findOne({ where: { id, museumId } });
        if (!item) throw new NotFoundException();
        item.status = 'archived';
        await repo.save(item);
        await this.audit({ actorUserId: actorId, museumId, action: 'collection.archived', entityType: 'collection', entityId: id });
        return { data: { archived: true } };
    }

    async listManagedExhibitions(museumId: string, query: any) {
        const { page, limit, skip } = this.page(query);
        const qb = this.repo(Exhibition).createQueryBuilder('e').where('e.museum_id = :museumId', { museumId });
        if (query.keyword) qb.andWhere('(e.title ILIKE :kw OR e.summary ILIKE :kw)', { kw: `%${query.keyword}%` });
        if (query.status) qb.andWhere('e.status = :status', { status: query.status });
        const [data, total] = await qb.orderBy('e.updatedAt', 'DESC').skip(skip).take(limit).getManyAndCount();
        return this.paged(data, total, page, limit);
    }

    async archiveExhibition(museumId: string, id: string, actorId: string) {
        const repo = this.repo(Exhibition);
        const item = await repo.findOne({ where: { id, museumId } });
        if (!item) throw new NotFoundException();
        item.status = 'archived';
        await repo.save(item);
        await this.audit({ actorUserId: actorId, museumId, action: 'exhibition.archived', entityType: 'exhibition', entityId: id });
        return { data: { archived: true } };
    }

    async listManagedMuseums(userId: string, query: any) {
        const { page, limit, skip } = this.page(query);
        const qb = this.repo(Museum)
            .createQueryBuilder('m')
            .innerJoin('museum_memberships', 'mm', 'mm.museum_id=m.id')
            .where('mm.user_id=:userId AND mm.status=:ms AND m.status!=:archived', { userId, ms: 'active', archived: 'archived' });
        if (query.keyword) qb.andWhere('(m.name ILIKE :kw OR m.slug ILIKE :kw OR m.address ILIKE :kw)', { kw: `%${query.keyword}%` });
        const [data, total] = await qb.orderBy('m.updatedAt', 'DESC').skip(skip).take(limit).getManyAndCount();
        return this.paged(data, total, page, limit);
    }

    async updateTour(museumId: string, id: string, input: any, actorId: string) {
        const repo = this.repo(VirtualTour);
        const item = await repo.findOne({ where: { id, museumId } });
        if (!item) throw new NotFoundException();
        const before = { title: item.title, status: item.status };
        Object.assign(item, input);
        if (item.status === 'published') item.status = 'pending';
        const saved = await repo.save(item);
        await this.audit({
            actorUserId: actorId || null,
            museumId,
            action: 'tour.updated',
            entityType: 'virtual_tour',
            entityId: id,
            beforeData: before,
            afterData: { title: saved.title, status: saved.status },
        });
        return { data: saved };
    }

    async archiveTour(museumId: string, id: string, actorId: string) {
        const repo = this.repo(VirtualTour);
        const item = await repo.findOne({ where: { id, museumId } });
        if (!item) throw new NotFoundException();
        item.status = 'archived';
        await repo.save(item);
        await this.audit({ actorUserId: actorId, museumId, action: 'tour.archived', entityType: 'virtual_tour', entityId: id });
        return { data: { archived: true } };
    }

    async workflowExhibition(museumId: string, id: string, action: 'submit' | 'publish', actorId: string) {
        const repo = this.repo(Exhibition);
        const item = await repo.findOne({ where: { id, museumId } });
        if (!item) throw new NotFoundException();
        if (action === 'submit' && item.status !== 'draft') throw new BadRequestException('Only draft exhibitions can be submitted');
        if (action === 'publish' && item.status !== 'pending') throw new BadRequestException('Exhibition must be pending before publish');
        const before = { status: item.status };
        item.status = action === 'submit' ? 'pending' : 'published';
        if (action === 'publish') item.publishedAt = new Date();
        await repo.save(item);
        await this.audit({
            actorUserId: actorId,
            museumId,
            action: `exhibition.${action}`,
            entityType: 'exhibition',
            entityId: id,
            beforeData: before,
            afterData: { status: item.status },
        });
        return { data: item };
    }
    async publicExhibitions(query: any, museumId?: string) {
        const { page, limit, skip } = this.page(query);
        const qb = this.repo(Exhibition)
            .createQueryBuilder('e')
            .innerJoin('museums', 'm', 'm.id=e.museum_id')
            .where('e.status=:s AND m.status=:ms', { s: 'published', ms: 'active' });
        if (museumId) qb.andWhere('e.museum_id=:museumId', { museumId });
        const [data, total] = await qb.orderBy('e.publishedAt', 'DESC').skip(skip).take(limit).getManyAndCount();
        return this.paged(data, total, page, limit);
    }
    async exhibitionBySlug(slug: string) {
        const item = await this.repo(Exhibition)
            .createQueryBuilder('e')
            .innerJoin('museums', 'm', 'm.id=e.museum_id')
            .where('e.slug=:slug AND e.status=:s AND m.status=:ms', { slug, s: 'published', ms: 'active' })
            .getOne();
        if (!item) throw new NotFoundException();
        return this.exhibitionDetail(item.id);
    }
    async exhibitionDetail(id: string) {
        const item = await this.repo(Exhibition)
            .createQueryBuilder('e')
            .innerJoin('museums', 'm', 'm.id=e.museum_id')
            .where('e.id=:id AND e.status=:s AND m.status=:ms', { id, s: 'published', ms: 'active' })
            .getOne();
        if (!item) throw new NotFoundException();
        const links = await this.repo(ExhibitionArtifact).find({ where: { exhibitionId: id }, order: { displayOrder: 'ASC' } });
        const artifacts = links.length ? await this.repo(Artifact).find({ where: links.map((x) => ({ id: x.artifactId })) }) : [];
        return {
            data: {
                ...item,
                artifacts: links
                    .map((x) => ({ ...x, artifact: artifacts.find((a) => a.id === x.artifactId) }))
                    .filter((x) => x.artifact?.status === 'published'),
            },
        };
    }
    async createExhibition(museumId: string, input: any, actorId: string) {
        const repo = this.repo(Exhibition);
        const saved = await repo.save(repo.create({ ...input, museumId, status: 'draft', createdBy: actorId }));
        await this.audit({ actorUserId: actorId, museumId, action: 'exhibition.created', entityType: 'exhibition', entityId: saved.id });
        return { data: saved };
    }
    async updateExhibition(museumId: string, id: string, input: any, actorId?: string) {
        const repo = this.repo(Exhibition);
        const item = await repo.findOne({ where: { id, museumId } });
        if (!item) throw new NotFoundException();
        const before = { title: item.title, slug: item.slug, status: item.status };
        Object.assign(item, input);
        if (item.status === 'published') item.status = 'pending';
        const saved = await repo.save(item);
        await this.audit({
            actorUserId: actorId || null,
            museumId,
            action: 'exhibition.updated',
            entityType: 'exhibition',
            entityId: id,
            beforeData: before,
            afterData: { title: saved.title, slug: saved.slug, status: saved.status },
        });
        return { data: saved };
    }
    async replaceExhibitionArtifacts(museumId: string, id: string, links: any[], actorId: string) {
        const item = await this.repo(Exhibition).findOne({ where: { id, museumId } });
        if (!item) throw new NotFoundException();
        const ids = links.map((x) => x.artifactId);
        const arts = ids.length ? await this.repo(Artifact).find({ where: ids.map((aid) => ({ id: aid, museumId })) }) : [];
        if (arts.length !== new Set(ids).size) throw new BadRequestException('All artifacts must belong to the same museum');
        await this.db.transaction(async (m) => {
            await m.delete(ExhibitionArtifact, { exhibitionId: id });
            if (links.length)
                await m.insert(
                    ExhibitionArtifact,
                    links.map((x) => ({
                        exhibitionId: id,
                        artifactId: x.artifactId,
                        displayOrder: x.displayOrder ?? 0,
                        sectionTitle: x.sectionTitle ?? null,
                        curatorNote: x.curatorNote ?? null,
                    })),
                );
        });
        await this.audit({
            actorUserId: actorId,
            museumId,
            action: 'exhibition.artifacts_replaced',
            entityType: 'exhibition',
            entityId: id,
            afterData: { artifactIds: ids },
        });
        return { data: { exhibitionId: id, artifactIds: ids } };
    }

    async storeUploadedMedia(museumId: string, file: any, mediaType: string, actorId: string) {
        if (!file?.buffer?.length) throw new BadRequestException('MEDIA_FILE_REQUIRED');
        const max = mediaType === 'panorama' || mediaType === 'model3d' ? 250 * 1024 * 1024 : 50 * 1024 * 1024;
        if (file.size > max) throw new BadRequestException('MEDIA_SIZE_EXCEEDED');
        const b = file.buffer;
        let effectiveMime =
            mediaType === 'model3d' && file.mimetype === 'application/octet-stream' && b.subarray(0, 4).toString() === 'glTF'
                ? 'model/gltf-binary'
                : mediaType === 'model3d' && file.mimetype === 'application/json'
                  ? 'model/gltf+json'
                  : file.mimetype;
        if (mediaType === 'audio') {
            const audioFileExtension = extname(file.originalname).toLowerCase();
            if (!effectiveMime || effectiveMime === 'application/octet-stream') {
                effectiveMime =
                    audioFileExtension === '.mp3'
                        ? 'audio/mpeg'
                        : audioFileExtension === '.wav'
                          ? 'audio/wav'
                          : ['.ogg', '.oga'].includes(audioFileExtension)
                            ? 'audio/ogg'
                            : effectiveMime;
            }
            // Browsers/OSes report several aliases for the same audio container.
            effectiveMime =
                {
                    'audio/mp3': 'audio/mpeg',
                    'audio/x-mpeg': 'audio/mpeg',
                    'audio/x-mp3': 'audio/mpeg',
                    'audio/wave': 'audio/wav',
                    'audio/x-wav': 'audio/wav',
                    'audio/vnd.wave': 'audio/wav',
                    'audio/x-ogg': 'audio/ogg',
                    'application/ogg': 'audio/ogg',
                }[effectiveMime] || effectiveMime;
        }
        const allowed: Record<string, string[]> = {
            image: ['image/jpeg', 'image/png', 'image/webp'],
            video: ['video/mp4', 'video/webm'],
            audio: ['audio/mpeg', 'audio/wav', 'audio/ogg'],
            panorama: ['image/jpeg', 'image/png', 'image/webp'],
            model3d: ['model/gltf-binary', 'model/gltf+json'],
            document: ['application/pdf'],
        };
        if (!allowed[mediaType]?.includes(effectiveMime)) throw new BadRequestException('MEDIA_TYPE_NOT_ALLOWED');
        const signatureOk =
            effectiveMime === 'image/jpeg'
                ? b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
                : effectiveMime === 'image/png'
                  ? b.subarray(0, 4).toString('hex') === '89504e47'
                  : effectiveMime === 'image/webp'
                    ? b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP'
                    : effectiveMime === 'audio/wav'
                      ? b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WAVE'
                      : effectiveMime === 'audio/ogg'
                        ? b.subarray(0, 4).toString() === 'OggS'
                        : effectiveMime === 'audio/mpeg'
                          ? b.subarray(0, 3).toString() === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)
                          : effectiveMime === 'video/mp4'
                            ? b.subarray(4, 8).toString() === 'ftyp'
                            : effectiveMime === 'video/webm'
                              ? b.subarray(0, 4).toString('hex') === '1a45dfa3'
                              : effectiveMime === 'model/gltf-binary'
                                ? b.subarray(0, 4).toString() === 'glTF'
                                : effectiveMime === 'model/gltf+json'
                                  ? b.toString('utf8', 0, 32).trimStart().startsWith('{')
                                  : effectiveMime === 'application/pdf'
                                    ? b.subarray(0, 4).toString() === '%PDF'
                                    : true;
        if (!signatureOk) throw new BadRequestException('MEDIA_FILE_SIGNATURE_INVALID');
        const imageDimensions = mediaType === 'panorama' ? readImageDimensions(b, effectiveMime) : null;
        if (mediaType === 'panorama') {
            if (!imageDimensions) throw new BadRequestException('PANORAMA_DIMENSIONS_UNREADABLE');
            try {
                assertEquirectangularRatio(imageDimensions);
            } catch (error) {
                throw new BadRequestException((error as Error).message);
            }
        }
        const ext =
            extname(file.originalname)
                .toLowerCase()
                .replace(/[^.a-z0-9]/g, '') || '.bin';
        const storageKey = `${museumId}/${randomBytes(20).toString('hex')}${ext}`;
        const root = resolve(process.env.MEDIA_STORAGE_DIR || 'uploads');
        const target = resolve(root, storageKey);
        if (!target.startsWith(root + sep)) throw new BadRequestException('MEDIA_PATH_INVALID');
        await mkdir(join(root, museumId), { recursive: true });
        await writeFile(target, b, { flag: 'wx' });
        try {
            const saved = await this.repo(MediaAsset).save(
                this.repo(MediaAsset).create({
                    museumId,
                    uploadedBy: actorId,
                    originalName: file.originalname.slice(0, 255),
                    storageKey,
                    publicUrl: null,
                    mimeType: effectiveMime,
                    mediaType,
                    fileSize: String(file.size),
                    width: imageDimensions?.width ?? null,
                    height: imageDimensions?.height ?? null,
                    metadata: imageDimensions
                        ? { aspectRatio: Number((imageDimensions.width / imageDimensions.height).toFixed(5)), projection: 'equirectangular' }
                        : null,
                    status: 'ready',
                }),
            );
            saved.publicUrl = `${(process.env.PUBLIC_API_URL || `http://localhost:${process.env.PORT || 4000}/${(process.env.API_PREFIX || 'api/v1').replace(/^\/+|\/+$/g, '')}`).replace(/\/$/, '')}/media/${saved.id}/file`;
            await this.repo(MediaAsset).save(saved);
            await this.audit({
                actorUserId: actorId,
                museumId,
                action: 'media.uploaded',
                entityType: 'media_asset',
                entityId: saved.id,
                afterData: { mediaType, mimeType: effectiveMime, fileSize: file.size },
            });
            return { data: saved };
        } catch (error) {
            await unlink(target).catch(() => undefined);
            throw error;
        }
    }
    async mediaFilePath(id: string) {
        const item: any = await this.mediaDetail(id);
        const root = resolve(process.env.MEDIA_STORAGE_DIR || 'uploads');
        const target = resolve(root, item.storageKey);
        if (!target.startsWith(root + sep)) throw new NotFoundException();
        return target;
    }
    async attachNarrationAudio(museumId: string, id: string, audioMediaId: string, actorId: string) {
        const narration = await this.repo(Narration).findOne({ where: { id, museumId } });
        if (!narration) throw new NotFoundException();
        const media = await this.repo(MediaAsset).findOne({ where: { id: audioMediaId, museumId, status: 'ready', mediaType: 'audio' } });
        if (!media) throw new BadRequestException('Audio media must be ready and belong to this museum');
        narration.audioMediaId = media.id;
        narration.status = 'ready';
        narration.errorMessage = null;
        const saved = await this.repo(Narration).save(narration);
        await this.audit({
            actorUserId: actorId,
            museumId,
            action: 'narration.audio_attached',
            entityType: 'narration',
            entityId: id,
            afterData: { audioMediaId },
        });
        return { data: saved };
    }
    async detachNarrationAudio(museumId: string, id: string, actorId: string) {
        const narration = await this.repo(Narration).findOne({ where: { id, museumId } });
        if (!narration) throw new NotFoundException();
        const previousAudioMediaId = narration.audioMediaId;
        narration.audioMediaId = null;
        narration.ttsProvider = null;
        narration.status = 'draft';
        narration.errorMessage = null;
        const saved = await this.repo(Narration).save(narration);
        await this.audit({
            actorUserId: actorId,
            museumId,
            action: 'narration.audio_detached',
            entityType: 'narration',
            entityId: id,
            beforeData: { audioMediaId: previousAudioMediaId },
        });
        return { data: saved };
    }
    async createMedia(_museumId: string, _input: any, _actorId: string) {
        throw new NotImplementedException('SIGNED_UPLOAD_NOT_CONFIGURED: use POST /museums/:museumId/media/upload for local storage uploads.');
    }

    async linkArtifactMedia(museumId: string, artifactId: string, input: any, actorId: string) {
        const artifact = await this.repo(Artifact).findOne({ where: { id: artifactId, museumId } });
        if (!artifact) throw new NotFoundException();
        const media = await this.repo(MediaAsset).findOne({ where: { id: input.mediaAssetId, status: 'ready' } });
        if (!media || (media.museumId && media.museumId !== museumId)) throw new BadRequestException('Media must be ready and belong to this museum');
        const link = await this.repo(ArtifactMedia).save(
            this.repo(ArtifactMedia).create({
                artifactId,
                mediaAssetId: media.id,
                role: input.role || 'gallery',
                displayOrder: input.displayOrder || 0,
                altText: input.altText || null,
            }),
        );
        await this.audit({
            actorUserId: actorId,
            museumId,
            action: 'artifact.media_linked',
            entityType: 'artifact',
            entityId: artifactId,
            afterData: { mediaAssetId: media.id },
        });
        return { data: link };
    }
    async createContentSource(museumId: string, artifactId: string, input: any, actorId: string) {
        const artifact = await this.repo(Artifact).findOne({ where: { id: artifactId, museumId } });
        if (!artifact) throw new NotFoundException();
        const source = await this.repo(ContentSource).save(this.repo(ContentSource).create({ ...input, artifactId }));
        await this.audit({ actorUserId: actorId, museumId, action: 'artifact.source_created', entityType: 'content_source', entityId: source.id });
        return { data: source };
    }
    async listMedia(museumId: string, query: any) {
        const { page, limit, skip } = this.page(query);
        const [data, total] = await this.repo(MediaAsset).findAndCount({ where: { museumId }, order: { createdAt: 'DESC' }, skip, take: limit });
        return this.paged(data, total, page, limit);
    }
    async mediaDetail(id: string) {
        const item = await this.repo(MediaAsset).findOne({ where: { id, status: 'ready' } });
        if (!item) throw new NotFoundException();
        if (item.museumId) {
            const artifactVisible = await this.repo(ArtifactMedia)
                .createQueryBuilder('am')
                .innerJoin(Artifact, 'a', 'a.id=am.artifact_id')
                .innerJoin(Museum, 'm', 'm.id=a.museum_id')
                .where('am.media_asset_id=:id AND a.status=:s AND m.status=:ms', { id, s: 'published', ms: 'active' })
                .getCount();
            const tourVisible = await this.repo(TourScene)
                .createQueryBuilder('s')
                .innerJoin(VirtualTour, 't', 't.id=s.tour_id')
                .innerJoin(Museum, 'm', 'm.id=t.museum_id')
                .where('(s.panorama_media_id=:id OR s.thumbnail_media_id=:id) AND t.status=:s1 AND m.status=:ms', {
                    id,
                    s1: 'published',
                    ms: 'active',
                })
                .getCount();
            const narrationVisible = await this.repo(Narration)
                .createQueryBuilder('n')
                .leftJoin(Artifact, 'a', 'a.id=n.artifact_id')
                .leftJoin(TourScene, 's', 's.id=n.scene_id')
                .leftJoin(VirtualTour, 't', 't.id=s.tour_id')
                .innerJoin(Museum, 'm', 'm.id=n.museum_id')
                .where(
                    'n.audio_media_id=:id AND n.status=:ready AND m.status=:active AND ((a.id IS NOT NULL AND a.status=:published) OR (t.id IS NOT NULL AND t.status=:published))',
                    { id, ready: 'ready', active: 'active', published: 'published' },
                )
                .getCount();
            if (!artifactVisible && !tourVisible && !narrationVisible) throw new NotFoundException();
        }
        return { data: item };
    }

    async publicTours(query: any, museumId?: string) {
        const { page, limit, skip } = this.page(query);
        const qb = this.repo(VirtualTour)
            .createQueryBuilder('t')
            .innerJoin('museums', 'm', 'm.id=t.museum_id')
            .where('t.status=:s AND m.status=:ms', { s: 'published', ms: 'active' });
        if (museumId) qb.andWhere('t.museum_id=:museumId', { museumId });
        const [data, total] = await qb.orderBy('t.publishedAt', 'DESC').skip(skip).take(limit).getManyAndCount();
        return this.paged(data, total, page, limit);
    }
    async tourBySlug(slug: string) {
        const item = await this.repo(VirtualTour)
            .createQueryBuilder('t')
            .innerJoin('museums', 'm', 'm.id=t.museum_id')
            .where('t.slug=:slug AND t.status=:s AND m.status=:ms', { slug, s: 'published', ms: 'active' })
            .getOne();
        if (!item) throw new NotFoundException();
        return this.tourDetail(item.id);
    }
    async tourDetail(id: string) {
        const tour = await this.repo(VirtualTour)
            .createQueryBuilder('t')
            .innerJoin('museums', 'm', 'm.id=t.museum_id')
            .where('t.id=:id AND t.status=:s AND m.status=:ms', { id, s: 'published', ms: 'active' })
            .getOne();
        if (!tour) throw new NotFoundException();
        const scenes = await this.repo(TourScene).find({ where: { tourId: id }, order: { displayOrder: 'ASC' } });
        const sceneIds = scenes.map((x) => x.id);
        const hotspots = sceneIds.length
            ? await this.repo(TourHotspot).find({ where: sceneIds.map((sceneId) => ({ sceneId })), order: { displayOrder: 'ASC' } })
            : [];
        const targetIds = hotspots.filter((h) => h.type === 'artifact' && h.targetArtifactId).map((h) => h.targetArtifactId!);
        const visibleArtifacts = targetIds.length
            ? await this.repo(Artifact)
                  .createQueryBuilder('a')
                  .innerJoin('museums', 'm', 'm.id=a.museum_id')
                  .where('a.id IN (:...ids) AND a.status=:s AND m.status=:ms', { ids: targetIds, s: 'published', ms: 'active' })
                  .getMany()
            : [];
        const visibleIds = new Set(visibleArtifacts.map((a) => a.id));
        const narrationRows = scenes.length
            ? await this.repo(Narration).find({ where: scenes.map((s) => ({ sceneId: s.id, status: 'ready' })) })
            : [];
        const mediaIds = [...scenes.flatMap((s) => [s.panoramaMediaId, s.thumbnailMediaId]), ...narrationRows.map((n) => n.audioMediaId)].filter(
            Boolean,
        );
        const media = mediaIds.length
            ? await this.repo(MediaAsset).find({ where: mediaIds.map((mediaId) => ({ id: mediaId, status: 'ready' })) })
            : [];
        return {
            data: {
                ...tour,
                scenes: scenes.map((s) => ({
                    ...s,
                    panoramaMedia: media.find((m) => m.id === s.panoramaMediaId) || null,
                    thumbnailMedia: media.find((m) => m.id === s.thumbnailMediaId) || null,
                    narrations: narrationRows
                        .filter((n) => n.sceneId === s.id)
                        .map((n) => ({ ...n, audioMedia: media.find((m) => m.id === n.audioMediaId) || null })),
                    hotspots: hotspots.filter((h) => h.sceneId === s.id && (h.type !== 'artifact' || visibleIds.has(h.targetArtifactId || ''))),
                })),
            },
        };
    }
    async createTour(museumId: string, input: any, actorId: string) {
        const repo = this.repo(VirtualTour);
        const saved = await repo.save(repo.create({ ...input, museumId, status: 'draft', createdBy: actorId }));
        await this.audit({ actorUserId: actorId, museumId, action: 'tour.created', entityType: 'virtual_tour', entityId: saved.id });
        return { data: saved };
    }
    async listManagedTours(museumId: string) {
        const tours = await this.repo(VirtualTour).find({ where: { museumId }, order: { updatedAt: 'DESC' } });
        return {
            data: await Promise.all(
                tours.map(async (tour) => ({
                    ...tour,
                    scenes: await this.repo(TourScene).find({ where: { tourId: tour.id }, order: { displayOrder: 'ASC' } }),
                })),
            ),
        };
    }
    async listManagedTourScenes(museumId: string, tourId: string) {
        const tour = await this.repo(VirtualTour).findOne({ where: { id: tourId, museumId } });
        if (!tour) throw new NotFoundException();
        const scenes = await this.repo(TourScene).find({ where: { tourId }, order: { displayOrder: 'ASC' } });
        return {
            data: await Promise.all(
                scenes.map(async (scene) => ({
                    ...scene,
                    hotspots: await this.repo(TourHotspot).find({ where: { sceneId: scene.id }, order: { displayOrder: 'ASC' } }),
                })),
            ),
        };
    }
    async createScene(museumId: string, tourId: string, input: any, actorId: string) {
        const runner = this.db.createQueryRunner();
        await runner.connect();
        await runner.startTransaction();
        try {
            const tour = await runner.manager
                .getRepository(VirtualTour)
                .createQueryBuilder('t')
                .setLock('pessimistic_write')
                .where('t.id=:tourId AND t.museum_id=:museumId', { tourId, museumId })
                .getOne();
            if (!tour) throw new NotFoundException();
            for (const mediaId of [input.panoramaMediaId, input.thumbnailMediaId].filter(Boolean)) {
                const media = await runner.manager.getRepository(MediaAsset).findOne({ where: { id: mediaId, status: 'ready' } });
                if (!media || (media.museumId && media.museumId !== museumId))
                    throw new BadRequestException('Scene media must be ready and belong to this museum');
            }
            const sceneRepo = runner.manager.getRepository(TourScene);
            const isStartScene = Boolean(input.isStartScene);
            // Clear the existing start scene BEFORE inserting the new one; the partial unique index is immediate.
            if (isStartScene) await sceneRepo.update({ tourId }, { isStartScene: false });
            const saved: any = await sceneRepo.save(sceneRepo.create({ ...input, isStartScene, tourId }));
            await runner.commitTransaction();
            await this.audit({ actorUserId: actorId, museumId, action: 'tour.scene_created', entityType: 'tour_scene', entityId: saved.id });
            return { data: saved };
        } catch (error) {
            if (runner.isTransactionActive) await runner.rollbackTransaction();
            throw error;
        } finally {
            await runner.release();
        }
    }
    async updateScene(museumId: string, tourId: string, sceneId: string, input: any, actorId: string) {
        const runner = this.db.createQueryRunner();
        await runner.connect();
        await runner.startTransaction();
        try {
            const tour = await runner.manager
                .getRepository(VirtualTour)
                .createQueryBuilder('t')
                .setLock('pessimistic_write')
                .where('t.id=:tourId AND t.museum_id=:museumId', { tourId, museumId })
                .getOne();
            const repo = runner.manager.getRepository(TourScene);
            const scene = await repo.findOne({ where: { id: sceneId, tourId } });
            if (!tour || !scene) throw new NotFoundException();
            for (const mediaId of [input.panoramaMediaId, input.thumbnailMediaId].filter(Boolean)) {
                const media = await runner.manager.getRepository(MediaAsset).findOne({ where: { id: mediaId, status: 'ready' } });
                if (!media || (media.museumId && media.museumId !== museumId))
                    throw new BadRequestException('Scene media must be ready and belong to this museum');
            }
            if (input.isStartScene === true) await repo.update({ tourId }, { isStartScene: false });
            Object.assign(scene, input);
            const saved = await repo.save(scene);
            await runner.commitTransaction();
            await this.audit({ actorUserId: actorId, museumId, action: 'tour.scene_updated', entityType: 'tour_scene', entityId: sceneId });
            return { data: saved };
        } catch (error) {
            if (runner.isTransactionActive) await runner.rollbackTransaction();
            throw error;
        } finally {
            await runner.release();
        }
    }
    async deleteScene(museumId: string, tourId: string, sceneId: string, actorId: string) {
        const tour = await this.repo(VirtualTour).findOne({ where: { id: tourId, museumId } });
        const scene = await this.repo(TourScene).findOne({ where: { id: sceneId, tourId } });
        if (!tour || !scene) throw new NotFoundException();
        const references = await this.repo(TourHotspot).count({ where: { targetSceneId: sceneId } });
        if (references) throw new BadRequestException('Scene is targeted by one or more hotspots; remove those links first');
        const wasStart = scene.isStartScene;
        await this.db.transaction(async (manager) => {
            await manager.getRepository(TourHotspot).delete({ sceneId });
            await manager.getRepository(TourScene).delete({ id: sceneId, tourId });
            if (wasStart) {
                const next = await manager.getRepository(TourScene).findOne({ where: { tourId }, order: { displayOrder: 'ASC' } });
                if (next) await manager.getRepository(TourScene).update({ id: next.id }, { isStartScene: true });
            }
        });
        await this.audit({ actorUserId: actorId, museumId, action: 'tour.scene_deleted', entityType: 'tour_scene', entityId: sceneId });
        return { data: { deleted: true, id: sceneId } };
    }
    async updateHotspot(museumId: string, tourId: string, sceneId: string, hotspotId: string, input: any, actorId: string) {
        const tour = await this.repo(VirtualTour).findOne({ where: { id: tourId, museumId } });
        const scene = await this.repo(TourScene).findOne({ where: { id: sceneId, tourId } });
        const repo = this.repo(TourHotspot);
        const item = await repo.findOne({ where: { id: hotspotId, sceneId } });
        if (!tour || !scene || !item) throw new NotFoundException();
        const next = { ...item, ...input };
        if (next.type === 'scene') {
            next.targetArtifactId = null;
            next.infoText = null;
        } else if (next.type === 'artifact') {
            next.targetSceneId = null;
            next.infoText = null;
        } else if (next.type === 'info') {
            next.targetSceneId = null;
            next.targetArtifactId = null;
        }
        try {
            assertHotspotTarget(next.type, next.targetSceneId, next.targetArtifactId, next.infoText);
        } catch (error) {
            throw new BadRequestException((error as Error).message);
        }
        if (next.type === 'scene' && !(await this.repo(TourScene).findOne({ where: { id: next.targetSceneId, tourId } })))
            throw new BadRequestException('Target scene must belong to the same tour');
        if (next.type === 'artifact' && !(await this.repo(Artifact).findOne({ where: { id: next.targetArtifactId, museumId } })))
            throw new BadRequestException('Target artifact must belong to the same museum');
        const saved = await repo.save(Object.assign(item, next));
        await this.audit({ actorUserId: actorId, museumId, action: 'tour.hotspot_updated', entityType: 'tour_hotspot', entityId: hotspotId });
        return { data: saved };
    }
    async deleteHotspot(museumId: string, tourId: string, sceneId: string, hotspotId: string, actorId: string) {
        const tour = await this.repo(VirtualTour).findOne({ where: { id: tourId, museumId } });
        const scene = await this.repo(TourScene).findOne({ where: { id: sceneId, tourId } });
        const item = await this.repo(TourHotspot).findOne({ where: { id: hotspotId, sceneId } });
        if (!tour || !scene || !item) throw new NotFoundException();
        await this.repo(TourHotspot).delete({ id: hotspotId, sceneId });
        await this.audit({ actorUserId: actorId, museumId, action: 'tour.hotspot_deleted', entityType: 'tour_hotspot', entityId: hotspotId });
        return { data: { deleted: true, id: hotspotId } };
    }
    async createHotspot(museumId: string, tourId: string, sceneId: string, input: any, actorId: string) {
        try {
            assertHotspotTarget(input.type, input.targetSceneId, input.targetArtifactId, input.infoText);
        } catch (error) {
            throw new BadRequestException((error as Error).message);
        }
        const tour = await this.repo(VirtualTour).findOne({ where: { id: tourId, museumId } });
        const scene = await this.repo(TourScene).findOne({ where: { id: sceneId, tourId } });
        if (!tour || !scene) throw new NotFoundException();
        if (input.type === 'scene') {
            const target = await this.repo(TourScene).findOne({ where: { id: input.targetSceneId, tourId } });
            if (!target) throw new BadRequestException('Target scene must belong to the same tour');
        }
        if (input.type === 'artifact') {
            const artifact = await this.repo(Artifact).findOne({ where: { id: input.targetArtifactId, museumId } });
            if (!artifact) throw new BadRequestException('Target artifact must belong to the same museum');
        }
        const saved = await this.repo(TourHotspot).save(this.repo(TourHotspot).create({ ...input, sceneId }));
        await this.audit({ actorUserId: actorId, museumId, action: 'tour.hotspot_created', entityType: 'tour_hotspot', entityId: saved.id });
        return { data: saved };
    }
    async submitTour(museumId: string, id: string, actorId: string) {
        const tour = await this.repo(VirtualTour).findOne({ where: { id, museumId } });
        if (!tour) throw new NotFoundException();
        if (tour.status !== 'draft') throw new BadRequestException('Only draft tours can be submitted');
        tour.status = 'pending';
        await this.repo(VirtualTour).save(tour);
        await this.audit({ actorUserId: actorId, museumId, action: 'tour.submitted', entityType: 'virtual_tour', entityId: id });
        return { data: tour };
    }
    async publishTour(museumId: string, id: string, actorId: string) {
        const tour = await this.repo(VirtualTour).findOne({ where: { id, museumId } });
        if (!tour) throw new NotFoundException();
        if (tour.status !== 'pending') throw new BadRequestException('Tour must be pending before publish');
        const scenes = await this.repo(TourScene).find({ where: { tourId: id } });
        if (!scenes.length || !scenes.some((s) => s.isStartScene))
            throw new BadRequestException('Published tour requires at least one scene and a start scene');
        const sceneIds = scenes.map((s) => s.id);
        const hotspots = sceneIds.length
            ? await this.repo(TourHotspot).find({ where: sceneIds.map((sceneId) => ({ sceneId, type: 'artifact' })) })
            : [];
        if (hotspots.length) {
            const ids = hotspots.map((h) => h.targetArtifactId).filter(Boolean);
            const count = await this.repo(Artifact).count({ where: ids.map((aid) => ({ id: aid, museumId, status: 'published' })) });
            if (count !== new Set(ids).size) throw new BadRequestException('Every artifact hotspot must target a published artifact in this museum');
        }
        tour.status = 'published';
        tour.publishedAt = new Date();
        await this.repo(VirtualTour).save(tour);
        await this.audit({ actorUserId: actorId, museumId, action: 'tour.published', entityType: 'virtual_tour', entityId: id });
        return { data: tour };
    }

    private narrationHash(input: { textContent: string; language?: string | null; voiceId?: string | null; speakingRate?: number | string | null }) {
        return createHash('sha256')
            .update(
                JSON.stringify({
                    text: input.textContent,
                    language: input.language || 'vi-VN',
                    voice: input.voiceId || null,
                    rate: Number(input.speakingRate || 1),
                }),
            )
            .digest('hex');
    }
    async createNarration(museumId: string, input: any, actorId: string) {
        try {
            assertSingleNarrationTarget(input.artifactId, input.sceneId);
        } catch (error) {
            throw new BadRequestException((error as Error).message);
        }
        if (input.artifactId) {
            const a = await this.repo(Artifact).findOne({ where: { id: input.artifactId, museumId } });
            if (!a) throw new BadRequestException('Artifact must belong to this museum');
        }
        if (input.sceneId) {
            const s = await this.repo(TourScene)
                .createQueryBuilder('s')
                .innerJoin(VirtualTour, 't', 't.id=s.tour_id')
                .where('s.id=:id AND t.museum_id=:museumId', { id: input.sceneId, museumId })
                .getOne();
            if (!s) throw new BadRequestException('Scene must belong to this museum');
        }
        const textHash = this.narrationHash(input);
        const saved = await this.repo(Narration).save(
            this.repo(Narration).create({
                ...input,
                museumId,
                language: input.language || 'vi-VN',
                speakingRate: input.speakingRate || 1,
                textHash,
                status: 'draft',
                createdBy: actorId,
            }),
        );
        await this.audit({ actorUserId: actorId, museumId, action: 'narration.created', entityType: 'narration', entityId: saved.id });
        return { data: saved };
    }
    async listMuseumNarrations(museumId: string, artifactId?: string) {
        const rows = await this.repo(Narration).find({
            where: artifactId ? { museumId, artifactId } : { museumId },
            order: { createdAt: 'ASC' },
        });
        const mediaIds = rows.map((n) => n.audioMediaId).filter(Boolean);
        const media = mediaIds.length ? await this.repo(MediaAsset).find({ where: mediaIds.map((id) => ({ id, status: 'ready' })) }) : [];
        return { data: rows.map((n) => ({ ...n, audioMedia: media.find((m) => m.id === n.audioMediaId) || null })) };
    }
    async updateNarration(museumId: string, id: string, input: any, actorId: string) {
        const repo = this.repo(Narration);
        const narration = await repo.findOne({ where: { id, museumId } });
        if (!narration) throw new NotFoundException();
        const before = {
            title: narration.title,
            textContent: narration.textContent,
            language: narration.language,
            status: narration.status,
            audioMediaId: narration.audioMediaId,
        };
        const nextText = input.textContent !== undefined ? input.textContent : narration.textContent;
        const nextLanguage = input.language !== undefined ? input.language || 'vi-VN' : narration.language;
        const nextVoice = input.voiceId !== undefined ? input.voiceId || null : narration.voiceId;
        const nextRate = input.speakingRate !== undefined ? Number(input.speakingRate) : Number(narration.speakingRate);
        const contentChanged =
            nextText !== narration.textContent ||
            nextLanguage !== narration.language ||
            nextVoice !== (narration.voiceId || null) ||
            nextRate !== Number(narration.speakingRate);
        if (input.title !== undefined) narration.title = input.title;
        narration.textContent = nextText;
        narration.language = nextLanguage;
        narration.voiceId = nextVoice;
        narration.speakingRate = String(nextRate);
        if (contentChanged) {
            // Audio generated from the previous transcript is no longer valid.
            narration.audioMediaId = null;
            narration.ttsProvider = null;
            narration.status = 'draft';
            narration.errorMessage = null;
            narration.textHash = this.narrationHash(narration);
        }
        const saved = await repo.save(narration);
        await this.audit({
            actorUserId: actorId,
            museumId,
            action: 'narration.updated',
            entityType: 'narration',
            entityId: id,
            beforeData: before,
            afterData: {
                title: saved.title,
                textContent: saved.textContent,
                language: saved.language,
                status: saved.status,
                audioMediaId: saved.audioMediaId,
            },
        });
        return { data: saved };
    }
    async deleteNarration(museumId: string, id: string, actorId: string) {
        const narration = await this.repo(Narration).findOne({ where: { id, museumId } });
        if (!narration) throw new NotFoundException();
        await this.repo(Narration).delete({ id, museumId });
        await this.audit({
            actorUserId: actorId,
            museumId,
            action: 'narration.deleted',
            entityType: 'narration',
            entityId: id,
            beforeData: { title: narration.title, textContent: narration.textContent, audioMediaId: narration.audioMediaId },
        });
        return { data: { id } };
    }
    async requestTts(museumId: string, id: string, _actorId: string) {
        return this.tts.enqueue(museumId, id);
    }
    async listNarrationsForArtifact(artifactId: string) {
        const artifact = await this.repo(Artifact)
            .createQueryBuilder('a')
            .innerJoin('museums', 'm', 'm.id=a.museum_id')
            .where('a.id=:id AND a.status=:s AND m.status=:ms', { id: artifactId, s: 'published', ms: 'active' })
            .getOne();
        if (!artifact) throw new NotFoundException();
        const rows = await this.repo(Narration).find({ where: { artifactId }, order: { createdAt: 'ASC' } });
        const mediaIds = rows.map((n) => n.audioMediaId).filter(Boolean);
        const media = mediaIds.length ? await this.repo(MediaAsset).find({ where: mediaIds.map((id) => ({ id, status: 'ready' })) }) : [];
        return {
            data: rows.map((n) => ({
                ...n,
                audioMedia: media.find((m) => m.id === n.audioMediaId) || null,
                transcript: n.textContent,
            })),
        };
    }

    async addFavorite(userId: string, artifactId: string) {
        const artifact = await this.repo(Artifact)
            .createQueryBuilder('a')
            .innerJoin('museums', 'm', 'm.id=a.museum_id')
            .where('a.id=:id AND a.status=:s AND m.status=:ms', { id: artifactId, s: 'published', ms: 'active' })
            .getOne();
        if (!artifact) throw new NotFoundException();
        await this.repo(Favorite).upsert({ userId, artifactId }, { conflictPaths: ['userId', 'artifactId'] });
        return { data: { favorited: true } };
    }
    async removeFavorite(userId: string, artifactId: string) {
        await this.repo(Favorite).delete({ userId, artifactId });
        return { data: { favorited: false } };
    }
    async listFavorites(userId: string) {
        const rows = await this.repo(Favorite).find({ where: { userId }, order: { createdAt: 'DESC' } });
        const ids = rows.map((x) => x.artifactId);
        const artifacts = ids.length
            ? await this.repo(Artifact)
                  .createQueryBuilder('a')
                  .innerJoin('museums', 'm', 'm.id=a.museum_id')
                  .where('a.id IN (:...ids) AND a.status=:s AND m.status=:ms', { ids, s: 'published', ms: 'active' })
                  .getMany()
            : [];
        return { data: rows.map((x) => ({ ...x, artifact: artifacts.find((a) => a.id === x.artifactId) })).filter((x) => x.artifact) };
    }

    async search(query: any) {
        const { page, limit, skip } = this.page(query);
        const keyword = String(query.q || '').trim();
        if (!keyword) return this.paged([], 0, page, limit);
        const like = `%${keyword}%`;
        const [artifacts, collections, exhibitions] = await Promise.all([
            this.repo(Artifact)
                .createQueryBuilder('a')
                .innerJoin('museums', 'm', 'm.id=a.museum_id')
                .where('a.status=:s AND m.status=:ms AND (a.title ILIKE :q OR a.summary ILIKE :q OR a.description ILIKE :q)', {
                    s: 'published',
                    ms: 'active',
                    q: like,
                })
                .getMany(),
            this.repo(Collection)
                .createQueryBuilder('c')
                .innerJoin('museums', 'm', 'm.id=c.museum_id')
                .where('c.status=:s AND m.status=:ms AND (c.title ILIKE :q OR c.description ILIKE :q)', { s: 'published', ms: 'active', q: like })
                .getMany(),
            this.repo(Exhibition)
                .createQueryBuilder('e')
                .innerJoin('museums', 'm', 'm.id=e.museum_id')
                .where('e.status=:s AND m.status=:ms AND (e.title ILIKE :q OR e.description ILIKE :q)', { s: 'published', ms: 'active', q: like })
                .getMany(),
        ]);
        const merged = [
            ...artifacts.map((x) => ({ id: x.id, type: 'artifact', title: x.title, summary: x.summary, slug: x.slug, museumId: x.museumId })),
            ...collections.map((x) => ({ id: x.id, type: 'collection', title: x.title, summary: x.description, slug: x.slug, museumId: x.museumId })),
            ...exhibitions.map((x) => ({ id: x.id, type: 'exhibition', title: x.title, summary: x.description, slug: x.slug, museumId: x.museumId })),
        ];
        const filtered = merged.filter((row) => (!query.type || row.type === query.type) && (!query.museumId || row.museumId === query.museumId));
        const total = filtered.length;
        return this.paged(filtered.slice(skip, skip + limit), total, page, limit);
    }
}
