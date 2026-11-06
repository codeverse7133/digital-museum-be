import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { ApiExceptionFilter } from './common/http-exception.filter';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);
    const config = app.get(ConfigService);
    app.use(helmet());
    app.enableCors({ origin: (config.get<string>('CORS_ORIGIN') || 'http://localhost:3000').split(',').map((x) => x.trim()), credentials: true });
    app.setGlobalPrefix(config.get('API_PREFIX', 'api/v1'));
    app.useGlobalFilters(new ApiExceptionFilter());
    app.useGlobalPipes(
        new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } }),
    );
    app.enableShutdownHooks();
    app.use(cookieParser());
    await app.listen(Number(config.get('PORT', 8000)));
    console.log(`Server is running on port ${config.get('PORT', 8000)}`);
    console.log(`Server is running base url: http://localhost:${config.get('PORT', 8000)}/${config.get('API_PREFIX', 'api/v1')}`);
}
bootstrap();
