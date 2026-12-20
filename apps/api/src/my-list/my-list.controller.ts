import { Body, Controller, Delete, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { IsUUID } from 'class-validator';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MyListService } from './my-list.service';
class MyListDto { @IsUUID() profileId!: string; @IsUUID() contentId!: string; }
@Controller('my-list')
@UseGuards(JwtAuthGuard)
export class MyListController {
  constructor(private readonly service: MyListService) {}
  @Get() list(@Req() req: AuthenticatedRequest, @Query('profileId') profileId: string) { return this.service.list(req.user.id, profileId); }
  @Post() add(@Req() req: AuthenticatedRequest, @Body() body: MyListDto) { return this.service.add({ ...body, userId: req.user.id }); }
  @Delete(':contentId') remove(@Req() req: AuthenticatedRequest, @Param('contentId') contentId: string, @Query('profileId') profileId: string) { return this.service.remove(req.user.id, profileId, contentId); }
}
