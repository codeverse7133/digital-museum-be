import { Global, Module } from '@nestjs/common';
import { PlatformService } from './platform.service';
import { GoogleCloudTtsProvider } from './narrations/tts.provider';
import { TtsService } from './narrations/tts.service';
@Global()
@Module({ providers: [PlatformService, GoogleCloudTtsProvider, TtsService], exports: [PlatformService, TtsService] })
export class PlatformDataModule {}
