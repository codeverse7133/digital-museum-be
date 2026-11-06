import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ENTITIES } from './entities';
import { PlatformDataModule } from './platform-data.module';
import { JwtAuthGuard, MuseumScopeGuard } from './common/guards';
import { AuthModule } from './auth/auth.module';
import { MuseumsModule } from './museums/museums.module';
import { ContentModule } from './content/content.module';
import { ToursModule } from './tours/tours.module';
import { MediaModule } from './media/media.module';
import { NarrationsModule } from './narrations/narrations.module';
import { FavoritesModule } from './favorites/favorites.module';
import { SearchModule } from './search/search.module';
import { HealthController } from './health.controller';
import { appConfig } from './config/app.config';

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        TypeOrmModule.forRootAsync({
            inject: [ConfigService],
            useFactory: (config: ConfigService) => ({
                type: 'postgres' as const,
                url: config.get<string>('DATABASE_URL'),
                ssl: config.get('DB_SSL') === 'true' ? { rejectUnauthorized: false } : false,
                entities: ENTITIES,
                synchronize: false,
                migrationsRun: false,
                autoLoadEntities: false,
                logging: config.get('NODE_ENV') === 'development' ? ['error', 'warn'] : ['error'],
            }),
        }),
        JwtModule.registerAsync({
            global: true,
            inject: [ConfigService],
            useFactory: (config: ConfigService) => ({
                secret: config.get('JWT_ACCESS_SECRET'),
                signOptions: { expiresIn: config.get('JWT_ACCESS_TTL', '15m') as any },
            }),
        }),
        ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
        PlatformDataModule,
        AuthModule,
        MuseumsModule,
        ContentModule,
        ToursModule,
        MediaModule,
        NarrationsModule,
        FavoritesModule,
        SearchModule,
    ],
    controllers: [HealthController],
    providers: [
        JwtAuthGuard,
        MuseumScopeGuard,
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: MuseumScopeGuard },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
    ],
})
export class AppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
        appConfig(consumer);
    }
}
