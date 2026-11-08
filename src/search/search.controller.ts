import { Controller, Get, Query } from '@nestjs/common';
import { Public } from '../common/decorators';
import { PlatformService } from '../platform.service';
@Controller('search')
export class SearchController {
    constructor(private readonly service: PlatformService) {}
    @Public() @Get() search(@Query() q: any) {
        return this.service.search(q);
    }
}
