import { Body, Controller, Get, Post, Patch, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';
import { PlatformService } from '../platform.service';
import { CurrentUser, Public } from '../common/decorators';
import { LoginDto, RegisterDto, UpdateProfileDto } from '../common/dto';

@Controller('auth')
export class AuthController {
    constructor(private readonly service: PlatformService) {}
    @Public() @Post('register') register(@Body() body: RegisterDto) {
        return this.service.register(body);
    }
    @Public() @Post('login') async login(@Body() body: LoginDto, @Res({ passthrough: true }) res: Response) {
        const result = await this.service.login(body);
        this.setAuthCookies(res, result.accessToken, result.refreshToken);
        return result.data;
    }
    @Public() @Post('refresh') async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
        const result = await this.service.refresh(req.cookies?.dm_refresh);
        this.setAuthCookies(res, result.accessToken, result.refreshToken);
        return result.data;
    }
    @Public() @Post('logout') async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
        await this.service.logout(req.cookies?.dm_refresh);
        this.clearAuthCookies(res);
        return { data: { loggedOut: true } };
    }
    @Get('me') me(@CurrentUser() user: any) {
        return this.service.me(user.sub);
    }
    private apiCookiePath() {
        return `/${(process.env.API_PREFIX || 'api/v1').replace(/^\/+|\/+$/g, '')}`;
    }
    private cookieOptions(path: string, maxAge: number) {
        return {
            httpOnly: true,
            secure: process.env.COOKIE_SECURE === 'true',
            sameSite: (process.env.COOKIE_SAME_SITE as any) || 'lax',
            path,
            maxAge,
        };
    }
    private setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
        // Both tokens are HttpOnly cookies; neither token is returned in the JSON body.
        const apiPath = this.apiCookiePath();
        res.cookie('dm_access', accessToken, this.cookieOptions(apiPath, 15 * 60 * 1000));
        res.cookie('dm_refresh', refreshToken, this.cookieOptions(`${apiPath}/auth`, Number(process.env.JWT_REFRESH_TTL_DAYS || 30) * 86400000));
    }
    private clearAuthCookies(res: Response) {
        const common = { httpOnly: true, secure: process.env.COOKIE_SECURE === 'true', sameSite: (process.env.COOKIE_SAME_SITE as any) || 'lax' };
        const apiPath = this.apiCookiePath();
        res.clearCookie('dm_access', { ...common, path: apiPath });
        res.clearCookie('dm_refresh', { ...common, path: `${apiPath}/auth` });
    }
}

@Controller('users/me')
export class ProfileController {
    constructor(private readonly service: PlatformService) {}
    @Patch() update(@CurrentUser() user: any, @Body() body: UpdateProfileDto) {
        return this.service.updateProfile(user.sub, body);
    }
    @Get('museums') museums(@CurrentUser() user: any) {
        return this.service.myMuseums(user.sub);
    }
}
