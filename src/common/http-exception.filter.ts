import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
    catch(exception: unknown, host: ArgumentsHost) {
        const ctx = host.switchToHttp();
        const req = ctx.getRequest<Request>();
        const res = ctx.getResponse<Response>();
        const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
        const raw = exception instanceof HttpException ? exception.getResponse() : null;
        const payload = typeof raw === 'object' && raw ? (raw as Record<string, any>) : {};
        const message = payload.message ?? (exception instanceof Error ? exception.message : 'Internal server error');
        if (status === 500) {
            console.error('API 500 Error:', exception);
        }
        res.status(status).json({
            statusCode: status,
            code:
                status === 400
                    ? 'VALIDATION_ERROR'
                    : status === 401
                      ? 'AUTH_UNAUTHORIZED'
                      : status === 403
                        ? 'FORBIDDEN_MUSEUM_SCOPE'
                        : status === 404
                          ? 'RESOURCE_NOT_FOUND'
                          : status === 409
                            ? 'DUPLICATE_RESOURCE'
                            : 'HTTP_ERROR',
            message: Array.isArray(message) ? 'Request validation failed' : message,
            details: Array.isArray(message) ? message.map((item: string) => ({ message: item })) : undefined,
            timestamp: new Date().toISOString(),
            path: req.url,
        });
    }
}
