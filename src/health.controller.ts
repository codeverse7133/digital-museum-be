import { Controller, Get } from '@nestjs/common';
import { Public } from './common/decorators';
import { DataSource } from 'typeorm';
@Controller('health')
export class HealthController {
    constructor(private readonly db: DataSource) {}
    @Public() @Get() async health() {
        await this.db.query('SELECT 1');
        return { data: { status: 'ok', database: 'connected', timestamp: new Date().toISOString() } };
    }
}
