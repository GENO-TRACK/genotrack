import {
  IsMongoId,
  IsNotEmpty,
  IsString,
  Matches,
} from 'class-validator';

export class VerifyLoginOtpDto {
  @IsMongoId()
  @IsNotEmpty()
  userId: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{4}$/, {
    message: 'OTP must contain exactly 4 digits',
  })
  otp: string;
}