
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { AdminGuard } from './guards/admin.guard.js';

import { UsersModule } from '../users/users.module.js';
import { EmailModule } from '../email/email.module.js';
import { EmailOtpModule } from '../email-otp/email-otp.module.js';

import { SecurityModule } from '../../common/security/security.module.js';

@Module({
  imports: [
    UsersModule,
    EmailModule,
    EmailOtpModule,
    SecurityModule,

    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>(
          'JWT_ACCESS_SECRET',
        ),
        signOptions: {
          expiresIn: 900,
        },
      }),
    }),
  ],
  providers: [
    AuthService,
    JwtAuthGuard,
    AdminGuard,
  ],
  controllers: [AuthController],
})
export class AuthModule {}
