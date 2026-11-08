import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { createHash, randomBytes } from 'crypto';
import { mkdir, writeFile, unlink } from 'fs/promises';
import { join, resolve, sep } from 'path';
import { MediaAsset, Narration } from '../entities';
import { GoogleCloudTtsProvider } from './tts.provider';

@Injectable()
export class TtsService implements OnModuleInit {
    private readonly logger = new Logger(TtsService.name);
    constructor(
        private readonly db: DataSource,
        private readonly config: ConfigService,
        private readonly google: GoogleCloudTtsProvider,
    ) {}

    async onModuleInit() {
        const pending = await this.db.getRepository(Narration).find({ where: [{ status: 'queued' }, { status: 'processing' }] });
        for (const item of pending)
            if (item.textHash)
                void this.process(item.museumId, item.id, item.textHash).catch((error) =>
                    this.logger.error(`TTS recovery failed for ${item.id}`, error),
                );
    }

    async enqueue(museumId: string, narrationId: string) {
        const repo = this.db.getRepository(Narration);
        const narration = await repo.findOne({ where: { id: narrationId, museumId } });
        if (!narration) throw new NotFoundException();
        const provider = this.config.get<string>('TTS_PROVIDER', 'google-cloud');
        const hash = createHash('sha256')
            .update(
                JSON.stringify({
                    text: narration.textContent,
                    language: narration.language,
                    voice: narration.voiceId,
                    rate: Number(narration.speakingRate),
                    provider,
                }),
            )
            .digest('hex');
        if (narration.textHash === hash && ['queued', 'processing'].includes(narration.status)) {
            return { data: { id: narration.id, status: narration.status, transcriptAvailable: true } };
        }
        if (narration.textHash === hash && narration.status === 'ready' && narration.audioMediaId) {
            return { data: { id: narration.id, status: 'ready', transcriptAvailable: true, audioMediaId: narration.audioMediaId, cached: true } };
        }
        if (provider !== 'google-cloud') {
            narration.status = 'failed';
            narration.errorMessage = `TTS_PROVIDER_UNSUPPORTED:${provider}`;
            await repo.save(narration);
            return { data: { id: narration.id, status: narration.status, transcriptAvailable: true, error: narration.errorMessage } };
        }
        narration.textHash = hash;
        narration.ttsProvider = this.google.name;
        narration.status = 'queued';
        narration.errorMessage = null;
        await repo.save(narration);
        // Process outside the request lifecycle; status is persisted before work starts.
        void this.process(museumId, narrationId, hash).catch((error) => this.logger.error(`TTS job ${narrationId} escaped handler`, error));
        return { data: { id: narration.id, status: 'queued', transcriptAvailable: true } };
    }

    private async process(museumId: string, narrationId: string, hash: string) {
        const narrationRepo = this.db.getRepository(Narration);
        const mediaRepo = this.db.getRepository(MediaAsset);
        const narration = await narrationRepo.findOne({ where: { id: narrationId, museumId } });
        if (!narration || narration.textHash !== hash) return;
        const cached = await narrationRepo.findOne({ where: { museumId, textHash: hash, ttsProvider: this.google.name, status: 'ready' } });
        if (cached?.audioMediaId) {
            narration.audioMediaId = cached.audioMediaId;
            narration.status = 'ready';
            narration.errorMessage = null;
            await narrationRepo.save(narration);
            return;
        }
        narration.status = 'processing';
        await narrationRepo.save(narration);
        const maxAttempts = Math.max(1, Math.min(5, Number(this.config.get('TTS_MAX_ATTEMPTS', 3))));
        let lastError: unknown;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                const audio = await this.google.synthesize({
                    text: narration.textContent,
                    language: narration.language,
                    voiceId: narration.voiceId,
                    speakingRate: Number(narration.speakingRate),
                });
                const root = resolve(this.config.get<string>('MEDIA_STORAGE_DIR', 'uploads'));
                const storageKey = `${museumId}/tts-${randomBytes(18).toString('hex')}${audio.extension}`;
                const target = resolve(root, storageKey);
                if (!target.startsWith(root + sep)) throw new Error('TTS_MEDIA_PATH_INVALID');
                await mkdir(join(root, museumId), { recursive: true });
                await writeFile(target, audio.buffer, { flag: 'wx' });
                try {
                    const media = await mediaRepo.save(
                        mediaRepo.create({
                            museumId,
                            uploadedBy: narration.createdBy,
                            originalName: `narration-${narration.id}${audio.extension}`,
                            storageKey,
                            publicUrl: null,
                            mimeType: audio.mimeType,
                            mediaType: 'audio',
                            fileSize: String(audio.buffer.length),
                            status: 'ready',
                            metadata: { generatedBy: audio.provider, textHash: hash },
                        }),
                    );
                    media.publicUrl = `${(this.config.get<string>('PUBLIC_API_URL') || `http://localhost:${this.config.get('PORT', 4000)}/${this.config.get('API_PREFIX', 'api/v1')}`).replace(/\/$/, '')}/media/${media.id}/file`;
                    await mediaRepo.save(media);
                    narration.audioMediaId = media.id;
                    narration.status = 'ready';
                    narration.errorMessage = null;
                    narration.ttsProvider = audio.provider;
                    await narrationRepo.save(narration);
                    return;
                } catch (error) {
                    await unlink(target).catch(() => undefined);
                    throw error;
                }
            } catch (error) {
                lastError = error;
                if (attempt < maxAttempts) await new Promise((resolveDelay) => setTimeout(resolveDelay, Math.min(1000 * 2 ** (attempt - 1), 5000)));
            }
        }
        narration.status = 'failed';
        narration.errorMessage = String(lastError instanceof Error ? lastError.message : lastError).slice(0, 2000);
        await narrationRepo.save(narration);
        this.logger.warn(`TTS generation failed for ${narrationId}; transcript remains available`);
    }
}
