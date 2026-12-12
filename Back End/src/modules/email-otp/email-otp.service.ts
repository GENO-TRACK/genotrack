
import {
  Injectable,
  InternalServerErrorException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { SecurityService } from '../../common/security/security.service.js';

import {
  EmailOtp,
  EmailOtpDocument,
  OtpPurpose,
} from './schemas/email-otp.schema.js';

@Injectable()
export class EmailOtpService {
  private readonly OTP_EXPIRY_MINUTES = 5;
  private readonly RESEND_COOLDOWN_SECONDS = 60;
  private readonly MAX_OTP_ATTEMPTS = 5;

  constructor(
    @InjectModel(EmailOtp.name)
    private readonly emailOtpModel: Model<EmailOtpDocument>,

    private readonly securityService: SecurityService,
  ) {}

  async createOtp(
    userId: string,
    purpose: OtpPurpose,
    enforceCooldown = false,
  ): Promise<{ otp: string; expiresAt: Date }> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new InternalServerErrorException(
        'Invalid user ID',
      );
    }

    const objectUserId = new Types.ObjectId(userId);

    // Apply cooldown only for resend requests
    if (enforceCooldown) {
      const latestOtp = await this.emailOtpModel
        .findOne({
          userId: objectUserId,
          purpose,
        })
        .sort({ createdAt: -1 })
        .select('createdAt')
        .lean()
        .exec();

      const latestCreatedAt = (
        latestOtp as { createdAt?: Date } | null
      )?.createdAt;

      if (latestCreatedAt) {
        const elapsedSeconds =
          (Date.now() - new Date(latestCreatedAt).getTime()) /
          1000;

        if (elapsedSeconds < this.RESEND_COOLDOWN_SECONDS) {
          const remainingSeconds = Math.ceil(
            this.RESEND_COOLDOWN_SECONDS - elapsedSeconds,
          );

          throw new HttpException(
            {
              statusCode: HttpStatus.TOO_MANY_REQUESTS,
              message: 'Please wait before requesting another OTP.',
              retryAfterSeconds: remainingSeconds,
            },
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
      }
    }

    const otp = this.securityService.generateOtp();

    const otpHash =
      await this.securityService.hashOtp(otp);

    const expiresAt = new Date(
      Date.now() + this.OTP_EXPIRY_MINUTES * 60 * 1000,
    );

    // Invalidate previous unused OTPs
    await this.emailOtpModel.deleteMany({
      userId: objectUserId,
      purpose,
      usedAt: null,
    });

    await this.emailOtpModel.create({
      userId: objectUserId,
      purpose,
      otpHash,
      expiresAt,
      attempts: 0,
    });

    return {
      otp,
      expiresAt,
    };
  }

  async verifyOtp(
    userId: string,
    purpose: OtpPurpose,
    otp: string,
  ): Promise<boolean> {
    if (!Types.ObjectId.isValid(userId)) {
      return false;
    }

    const now = new Date();

    const otpRecord = await this.emailOtpModel
      .findOne({
        userId: new Types.ObjectId(userId),
        purpose,
        expiresAt: { $gt: now },
        usedAt: null,
        attempts: { $lt: this.MAX_OTP_ATTEMPTS },
      })
      .sort({ createdAt: -1 })
      .select('+otpHash')
      .exec();

    if (!otpRecord) {
      return false;
    }

    const isValid =
      await this.securityService.compareOtp(
        otp,
        otpRecord.otpHash,
      );

    if (!isValid) {
      // Atomically increment incorrect attempts
      const updatedOtp = await this.emailOtpModel.findOneAndUpdate(
        {
          _id: otpRecord._id,
          usedAt: null,
          expiresAt: { $gt: new Date() },
          attempts: { $lt: this.MAX_OTP_ATTEMPTS },
        },
        {
          $inc: { attempts: 1 },
        },
        {
          new: true,
        },
      );

      // Invalidate OTP after the fifth incorrect attempt
      if (
        updatedOtp &&
        updatedOtp.attempts >= this.MAX_OTP_ATTEMPTS
      ) {
        await this.emailOtpModel.updateOne(
          {
            _id: updatedOtp._id,
            usedAt: null,
          },
          {
            $set: { usedAt: new Date() },
          },
        );
      }

      return false;
    }

    // Atomically consume OTP to prevent reuse
    const consumed = await this.emailOtpModel.findOneAndUpdate(
      {
        _id: otpRecord._id,
        usedAt: null,
        expiresAt: { $gt: new Date() },
        attempts: { $lt: this.MAX_OTP_ATTEMPTS },
      },
      {
        $set: { usedAt: new Date() },
      },
      {
        new: true,
      },
    );

    return consumed !== null;
  }
}
