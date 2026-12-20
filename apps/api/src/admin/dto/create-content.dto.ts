import { IsEnum, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { ContentType } from '@prisma/client';
export class CreateContentDto {
  @IsString() @MaxLength(180) title!: string;
  @IsString() @MaxLength(180) slug!: string;
  @IsEnum(ContentType) type!: ContentType;
  @IsOptional() @IsUUID() providerId?: string;
  @IsOptional() @IsString() providerContentId?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsInt() @Min(1888) releaseYear?: number;
  @IsOptional() @IsInt() @Min(0) durationSeconds?: number;
  @IsOptional() @IsString() ageRating?: string;
  @IsOptional() @IsString() language?: string;
  @IsOptional() @IsString() country?: string;
}
