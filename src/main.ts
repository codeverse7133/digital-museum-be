import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);

    const configService = app.get(ConfigService);

    // Lấy danh sách các domain từ biến môi trường, nếu không thì mặc định là localhost
    const frontendUrls = configService
        .get<string>('FRONTEND_URLS', 'http://localhost:3000')
        .split(',')
        .map((url) => url.trim());
    const port = configService.get<number>('APP_PORT', 8080);

    // Set global prefix
    app.setGlobalPrefix('api/v1');

    // Cấu hình CORS hỗ trợ subdomain
    app.enableCors({
        origin: (origin, callback) => {
            // Cho phép request không có origin (Postman, server-to-server)
            if (!origin) return callback(null, true);

            // Trong môi trường dev, chấp nhận mọi cổng localhost (3000, 8080, 8081, ...)
            const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
            if (isLocalhost) return callback(null, true);

            if (origin === `http://localhost:${port}` || frontendUrls.includes(origin)) {
                return callback(null, true);
            }

            const isAllowed = frontendUrls.some((url) => {
                const regex = new RegExp(`^https?://([a-z0-9-]+\.)?${url.replace('http://', '').replace('https://', '')}$`);
                return regex.test(origin);
            });

            if (isAllowed) {
                callback(null, true);
            } else {
                callback(new Error('Not allowed by CORS'));
            }
        },
        methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
        allowedHeaders: 'Content-Type, Accept',
        credentials: true, // Cho phép cookie
    });

    app.use(cookieParser());
    await app.listen(port);
    console.log(`\uD83D\uDE80 Ứng dụng đang chạy tại: http://localhost:${port}`);
}
bootstrap();
