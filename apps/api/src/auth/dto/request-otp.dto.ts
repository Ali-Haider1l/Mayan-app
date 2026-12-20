import { IsIn, IsString, Matches, MaxLength } from 'class-validator';

export class RequestOtpDto {
  @IsString()
  @Matches(/^\+[1-9]\d{7,14}$/)
  phoneNumber!: string;

  @IsString()
  @IsIn(['BD'])
  countryCode!: string;
}
