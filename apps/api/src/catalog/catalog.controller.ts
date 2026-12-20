import { Controller, Get, Param, Query } from '@nestjs/common';
import { CatalogService } from './catalog.service';

@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('catalog')
  list(@Query('type') type?: string, @Query('category') category?: string, @Query('limit') limit?: string) {
    return this.catalog.list({ type, category, limit: Number(limit) || 24 });
  }

  @Get('catalog/:slug')
  detail(@Param('slug') slug: string) { return this.catalog.detail(slug); }

  @Get('rails')
  rails(@Query('platform') platform = 'web') { return this.catalog.rails(platform); }

  @Get('search')
  search(@Query('q') q = '', @Query('limit') limit?: string) {
    return this.catalog.search(q, Number(limit) || 20);
  }
}
