
import {
  IsEnum,
  IsMongoId,
} from 'class-validator';

import { OtpPurpose } from '../../email-otp/schemas/email-otp.schema.js';

export class ResendOtpDto {
  @IsMongoId()
  userId: string;

  @IsEnum(OtpPurpose)
  purpose: OtpPurpose;
}
