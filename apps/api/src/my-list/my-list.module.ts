import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { MyListController } from './my-list.controller';
import { MyListService } from './my-list.service';
@Module({ imports: [DatabaseModule], controllers: [MyListController], providers: [MyListService] })
export class MyListModule {}
