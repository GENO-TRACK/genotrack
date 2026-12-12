
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import {
  HOSPITAL_ROLES,
  USER_ROLES,
  type HospitalRole,
  type UserRole,
} from '../user-roles.js';

export type UserDocument = HydratedDocument<User>;

@Schema({
  timestamps: true,
  collection: 'users',
})
export class User {
  @Prop({
    required: true,
    trim: true,
  })
  fullName: string;

  @Prop({
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  })
  email: string;

  @Prop({
    required: true,
    trim: true,
  })
  phoneNumber: string;

  @Prop({
    required: true,
    unique: true,
    select: false,
  })
  nationalIdLookupHash: string;

  @Prop({
    required: true,
    select: false,
  })
  nationalIdEncrypted: string;

  @Prop({
    required: true,
    select: false,
  })
  password: string;

  @Prop({
    default: false,
  })
  isEmailVerified: boolean;

  @Prop({
    enum: ['pending', 'active', 'suspended'],
    default: 'pending',
  })
  status: string;

  createdAt: Date;
  updatedAt: Date;

  @Prop({
    type: String,
    enum: USER_ROLES,
    default: 'pending',
  })
  role: UserRole;

  @Prop({
    type: String,
    enum: HOSPITAL_ROLES,
    default: null,
  })
  hospitalRole: HospitalRole | null;
}

export const UserSchema = SchemaFactory.createForClass(User);
