
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { EmailOtpService } from './email-otp.service.js';
import {
  EmailOtp,
  EmailOtpSchema,
} from './schemas/email-otp.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: EmailOtp.name,
        schema: EmailOtpSchema,
      },
    ]),
  ],
  providers: [EmailOtpService],
  exports: [EmailOtpService],
})
export class EmailOtpModule {}
