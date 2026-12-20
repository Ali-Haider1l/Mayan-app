import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../auth/guards/admin.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RedisRateLimitGuard } from '../common/redis-rate-limit.guard';
import { AdminService } from './admin.service';
import { CreateContentDto } from './dto/create-content.dto';
import { UpdateContentDto } from './dto/update-content.dto';
@Controller('admin/content')
@UseGuards(JwtAuthGuard, AdminGuard, RedisRateLimitGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}
  @Get() list() { return this.admin.listContent(); }
  @Post() create(@Body() body: CreateContentDto) { return this.admin.createContent(body); }
  @Patch(':id') update(@Param('id') id: string, @Body() body: UpdateContentDto) { return this.admin.updateContent(id, body); }
  @Post(':id/publish') publish(@Param('id') id: string) { return this.admin.publishContent(id); }
  @Post(':id/unpublish') unpublish(@Param('id') id: string) { return this.admin.unpublishContent(id); }
  @Delete(':id') remove(@Param('id') id: string) { return this.admin.deleteContent(id); }
}
