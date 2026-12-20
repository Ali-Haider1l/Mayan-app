import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { MyListService } from './my-list.service';
@Controller('my-list')
export class MyListController {
  constructor(private readonly service: MyListService) {}
  @Get() list(@Query('profileId') profileId: string) { return this.service.list(profileId); }
  @Post() add(@Body() body: { userId: string; profileId: string; contentId: string }) { return this.service.add(body); }
  @Delete(':contentId') remove(@Param('contentId') contentId: string, @Query('profileId') profileId: string) { return this.service.remove(profileId, contentId); }
}
