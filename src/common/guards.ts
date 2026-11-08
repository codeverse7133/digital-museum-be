import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { User, MuseumMembership } from '../entities';
import { IS_PUBLIC_KEY, ROLES_KEY } from './decorators';

@Injectable()
export class JwtAuthGuard implements CanActivate {
    constructor(
        private readonly jwt: JwtService,
        private readonly reflector: Reflector,
        private readonly dataSource: DataSource,
    ) {}
    async canActivate(context: ExecutionContext): Promise<boolean> {
        if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()])) return true;
        const req = context.switchToHttp().getRequest();
        const token = req.cookies?.dm_access as string | undefined;
        if (!token) throw new UnauthorizedException('Authentication required (HttpOnly session cookie missing)');
        try {
            const payload = await this.jwt.verifyAsync(token);
            const active = await this.dataSource.getRepository(User).exists({ where: { id: payload.sub, status: 'active' } });
            if (!active) throw new UnauthorizedException('User account is inactive');
            req.user = payload;
            return true;
        } catch (error) {
            if (error instanceof UnauthorizedException) throw error;
            throw new UnauthorizedException('Invalid or expired access token');
        }
    }
}

@Injectable()
export class MuseumScopeGuard implements CanActivate {
    constructor(
        private readonly dataSource: DataSource,
        private readonly reflector: Reflector,
    ) {}
    async canActivate(context: ExecutionContext): Promise<boolean> {
        const roles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [context.getHandler(), context.getClass()]);
        if (!roles?.length) return true;
        const req = context.switchToHttp().getRequest();
        const user = req.user;
        const museumId = req.params.museumId;
        if (!user?.sub || !museumId) throw new ForbiddenException('Museum scope is required');
        if (user.platformRole === 'platform_admin') return true;
        const membership = await this.dataSource.getRepository(MuseumMembership).findOne({
            where: { museumId, userId: user.sub, status: 'active' },
        });
        if (!membership || !roles.includes(membership.role)) throw new ForbiddenException('FORBIDDEN_MUSEUM_SCOPE');
        req.museumMembership = membership;
        return true;
    }
}
