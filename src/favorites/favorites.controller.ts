import { Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { PlatformService } from '../platform.service';
import { CurrentUser } from '../common/decorators';
@Controller('users/me/favorites')
export class FavoritesController {
    constructor(private readonly service: PlatformService) {}
    @Get() list(@CurrentUser() u: any) {
        return this.service.listFavorites(u.sub);
    }
    @Post(':artifactId') add(@CurrentUser() u: any, @Param('artifactId') id: string) {
        return this.service.addFavorite(u.sub, id);
    }
    @Delete(':artifactId') remove(@CurrentUser() u: any, @Param('artifactId') id: string) {
        return this.service.removeFavorite(u.sub, id);
    }
}
