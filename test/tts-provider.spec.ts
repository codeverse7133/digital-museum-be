import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleCloudTtsProvider } from '../src/narrations/tts.provider';

describe('GoogleCloudTtsProvider', () => {
  it('fails explicitly when credentials are not configured', async () => {
    const config = { get: jest.fn((_key: string, fallback?: string) => fallback) } as unknown as ConfigService;
    const provider = new GoogleCloudTtsProvider(config);
    await expect(provider.synthesize({ text: 'Xin chào', language: 'vi-VN', speakingRate: 1 }))
      .rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('decodes MP3 audio returned by the provider', async () => {
    const config = { get: jest.fn((key: string, fallback?: string) => ({
      GOOGLE_CLOUD_TTS_API_KEY: 'test-key',
      GOOGLE_CLOUD_TTS_ENDPOINT: 'https://tts.example.test/v1/text:synthesize',
    } as Record<string, string>)[key] ?? fallback) } as unknown as ConfigService;
    const originalFetch = global.fetch;
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ audioContent: Buffer.from('mp3-data').toString('base64') }) }) as any;
    try {
      const provider = new GoogleCloudTtsProvider(config);
      const result = await provider.synthesize({ text: 'Trống đồng Đông Sơn', language: 'vi-VN', voiceId: 'vi-VN-Standard-A', speakingRate: 1 });
      expect(result.buffer.toString()).toBe('mp3-data');
      expect(result.mimeType).toBe('audio/mpeg');
      expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('test-key'), expect.objectContaining({ method: 'POST' }));
    } finally { global.fetch = originalFetch; }
  });
});
