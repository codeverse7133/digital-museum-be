import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface SynthesizedAudio {
    buffer: Buffer;
    mimeType: string;
    extension: string;
    provider: string;
}

export interface TtsProvider {
    readonly name: string;
    synthesize(input: { text: string; language: string; voiceId?: string | null; speakingRate: number }): Promise<SynthesizedAudio>;
}

@Injectable()
export class GoogleCloudTtsProvider implements TtsProvider {
    readonly name = 'google-cloud-tts';
    constructor(private readonly config: ConfigService) {}

    async synthesize(input: { text: string; language: string; voiceId?: string | null; speakingRate: number }): Promise<SynthesizedAudio> {
        const apiKey = this.config.get<string>('GOOGLE_CLOUD_TTS_API_KEY');
        if (!apiKey) throw new ServiceUnavailableException('TTS_PROVIDER_NOT_CONFIGURED');
        const endpoint = this.config.get<string>('GOOGLE_CLOUD_TTS_ENDPOINT', 'https://texttospeech.googleapis.com/v1/text:synthesize');
        const response = await fetch(`${endpoint}?key=${encodeURIComponent(apiKey)}`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                input: { text: input.text },
                voice: { languageCode: input.language || 'vi-VN', ...(input.voiceId ? { name: input.voiceId } : {}) },
                audioConfig: { audioEncoding: 'MP3', speakingRate: input.speakingRate },
            }),
            signal: AbortSignal.timeout(Number(this.config.get('TTS_REQUEST_TIMEOUT_MS', 30000))),
        });
        if (!response.ok) {
            const detail = (await response.text()).slice(0, 500);
            throw new Error(`TTS_PROVIDER_HTTP_${response.status}: ${detail}`);
        }
        const payload = (await response.json()) as { audioContent?: string };
        if (!payload.audioContent) throw new Error('TTS_PROVIDER_EMPTY_AUDIO');
        return { buffer: Buffer.from(payload.audioContent, 'base64'), mimeType: 'audio/mpeg', extension: '.mp3', provider: this.name };
    }
}
