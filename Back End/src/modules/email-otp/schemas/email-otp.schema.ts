
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export enum OtpPurpose {
  REGISTRATION = 'registration',
  LOGIN = 'login',
}

export type EmailOtpDocument = HydratedDocument<EmailOtp>;

@Schema({ timestamps: true, collection: 'email_otps' })
export class EmailOtp {
  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  userId: Types.ObjectId;

  @Prop({
    required: true,
    enum: OtpPurpose,
  })
  purpose: OtpPurpose;

  @Prop({
    required: true,
    select: false,
  })
  otpHash: string;

  @Prop({
    required: true,
  })
  expiresAt: Date;

  @Prop({
    type: Date,
    default: null,
  })
  usedAt: Date | null;

  @Prop({
    type: Number,
    default: 0,
    min: 0,
  })
  attempts: number;
}

export const EmailOtpSchema =
  SchemaFactory.createForClass(EmailOtp);

EmailOtpSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 },
);
