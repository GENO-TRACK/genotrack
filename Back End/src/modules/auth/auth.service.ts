
import {
  Injectable,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { JwtService } from '@nestjs/jwt';

import { UsersService } from '../users/users.service.js';
import { SecurityService } from '../../common/security/security.service.js';
import { EmailService } from '../email/email.service.js';
import { EmailOtpService } from '../email-otp/email-otp.service.js';
import { OtpPurpose } from '../email-otp/schemas/email-otp.schema.js';

import { SignupDto } from './dto/signup.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { VerifyRegistrationOtpDto } from './dto/verify-registration-otp.dto.js';
import { VerifyLoginOtpDto } from './dto/verify-login-otp.dto.js';
import { ResendOtpDto } from './dto/resend-otp.dto.js';
import { AssignAccessRoleDto } from './dto/assign-access-role.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly securityService: SecurityService,
    private readonly emailService: EmailService,
    private readonly emailOtpService: EmailOtpService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async signup(signupDto: SignupDto) {
    const fullName = signupDto.fullName.trim();
    const nationalId = signupDto.nationalId.trim();
    const email = signupDto.email.trim().toLowerCase();
    const phoneNumber = signupDto.phoneNumber.trim();
    const password = signupDto.password;

    const emailExists = await this.usersService.findByEmail(email);

    if (emailExists) {
      throw new ConflictException('Email is already registered');
    }

    const nationalIdLookupHash =
      this.securityService.createLookupHash(
        nationalId,
        'national-id',
      );

    const nationalIdExists =
      await this.usersService.findByNationalIdLookupHash(
        nationalIdLookupHash,
      );

    if (nationalIdExists) {
      throw new ConflictException(
        'National ID is already registered',
      );
    }

    const nationalIdEncrypted =
      this.securityService.encryptNationalId(nationalId);

    const hashedPassword =
      await this.securityService.hashPassword(password);
    const adminEmail = this.configService
      .get<string>('ADMIN_EMAIL')
      ?.trim()
      .toLowerCase();

    const user = await this.usersService.createUser({
      fullName,
      email,
      phoneNumber,
      nationalIdLookupHash,
      nationalIdEncrypted,
      password: hashedPassword,
      role: adminEmail && email === adminEmail ? 'admin' : 'pending',
    });

    const { otp } = await this.emailOtpService.createOtp(
      user._id.toString(),
      OtpPurpose.REGISTRATION,
    );

    await this.emailService.sendOtpEmail(
      email,
      otp,
      'registration',
    );

    return {
      message:
        'Account created successfully. Verification code sent to your email.',
      userId: user._id.toString(),
      status: user.status,
      isEmailVerified: user.isEmailVerified,
    };
  }

  async verifyRegistrationOtp(
    verifyOtpDto: VerifyRegistrationOtpDto,
  ) {
    const { userId, otp } = verifyOtpDto;

    const isOtpValid = await this.emailOtpService.verifyOtp(
      userId,
      OtpPurpose.REGISTRATION,
      otp,
    );

    if (!isOtpValid) {
      throw new ConflictException(
        'Invalid or expired verification code',
      );
    }

    const isUserVerified =
      await this.usersService.verifyUserEmail(userId);

    if (!isUserVerified) {
      throw new ConflictException(
        'Unable to verify user account',
      );
    }

    return {
      message:
        'Email verified successfully. Your account is now active.',
      userId,
      status: 'active',
      isEmailVerified: true,
    };
  }

  async login(loginDto: LoginDto) {
    const nationalId = loginDto.nationalId.trim();

    const nationalIdLookupHash =
      this.securityService.createLookupHash(
        nationalId,
        'national-id',
      );

    let user =
      await this.usersService.findByNationalIdLookupHash(
        nationalIdLookupHash,
      );

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid =
      await this.securityService.comparePassword(
        loginDto.password,
        user.password,
      );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (
      user.status !== 'active' ||
      !user.isEmailVerified
    ) {
      throw new ConflictException(
        'Account is not active or email is not verified',
      );
    }

    if (user.role === 'pending') {
      const adminEmail = this.configService
        .get<string>('ADMIN_EMAIL')
        ?.trim()
        .toLowerCase();

      if (adminEmail && user.email.toLowerCase() === adminEmail) {
        user =
          (await this.usersService.assignAccessRole(
            user._id.toString(),
            'admin',
          )) ?? user;
      }

      if (user.role === 'pending') {
        throw new ForbiddenException(
          'Access request is awaiting administrator approval',
        );
      }
    }

    const { otp } = await this.emailOtpService.createOtp(
      user._id.toString(),
      OtpPurpose.LOGIN,
    );

    await this.emailService.sendOtpEmail(
      user.email,
      otp,
      'login',
    );

    return {
      message: 'Login verification code sent to your email.',
      userId: user._id.toString(),
      status: 'pending_verification',
    };
  }

  async verifyLoginOtp(
    verifyOtpDto: VerifyLoginOtpDto,
  ) {
    const { userId, otp } = verifyOtpDto;

    const user = await this.usersService.findById(userId);

    if (!user) {
      throw new UnauthorizedException(
        'Invalid verification request',
      );
    }

    if (
      user.status !== 'active' ||
      !user.isEmailVerified
    ) {
      throw new ConflictException(
        'Account is not active or verified',
      );
    }

    if (user.role === 'pending') {
      throw new ForbiddenException(
        'Access request is awaiting administrator approval',
      );
    }

    const isOtpValid = await this.emailOtpService.verifyOtp(
      userId,
      OtpPurpose.LOGIN,
      otp,
    );

    if (!isOtpValid) {
      throw new UnauthorizedException(
        'Invalid or expired verification code',
      );
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user._id.toString(),
      tokenType: 'access',
    });

    return {
      message: 'Login successful',
      accessToken,
      tokenType: 'Bearer',
      expiresIn: 900,
      user: {
        id: user._id.toString(),
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        hospitalRole: user.hospitalRole,
      },
    };
  }

  async listAccessRequests() {
    return this.usersService.findPendingAccessRequests();
  }

  async assignAccessRole(
    userId: string,
    assignRoleDto: AssignAccessRoleDto,
  ) {
    const user = await this.usersService.assignAccessRole(
      userId,
      assignRoleDto.role,
      assignRoleDto.hospitalRole,
    );

    if (!user) {
      throw new NotFoundException(
        'Access request was not found or has already been assigned',
      );
    }

    return {
      id: user._id.toString(),
      role: user.role,
      hospitalRole: user.hospitalRole,
    };
  }

  // Get the authenticated user's profile
  async getProfile(userId: string) {
    const user = await this.usersService.findById(userId);

    if (
      !user ||
      user.status !== 'active' ||
      !user.isEmailVerified
    ) {
      throw new UnauthorizedException(
        'User account is not available',
      );
    }

    return {
      id: user._id.toString(),
      fullName: user.fullName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      role: user.role,
      hospitalRole: user.hospitalRole,
    };
  }

  // Resend registration or login OTP
  async resendOtp(resendOtpDto: ResendOtpDto) {
    const { userId, purpose } = resendOtpDto;

    const user = await this.usersService.findById(userId);

    if (!user) {
      throw new UnauthorizedException(
        'Invalid verification request',
      );
    }

    if (purpose === OtpPurpose.REGISTRATION) {
      if (
        user.status !== 'pending' ||
        user.isEmailVerified
      ) {
        throw new ConflictException(
          'Account does not require registration verification',
        );
      }
    } else if (purpose === OtpPurpose.LOGIN) {
      if (
        user.status !== 'active' ||
        !user.isEmailVerified
      ) {
        throw new ConflictException(
          'Account is not active or verified',
        );
      }
    }

    // Enforce 60-second cooldown for resend requests
    const { otp } = await this.emailOtpService.createOtp(
      userId,
      purpose,
      true,
    );

    await this.emailService.sendOtpEmail(
      user.email,
      otp,
      purpose,
    );

    return {
      message: 'A new verification code has been sent to your email.',
      userId,
      purpose,
      expiresInMinutes: 5,
      resendCooldownSeconds: 60,
    };
  }
}
