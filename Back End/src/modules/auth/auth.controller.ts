
import {
  Body,
  Controller,
  Post,
  Get,
  Patch,
  Param,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';

import { AuthService } from './auth.service.js';

import { SignupDto } from './dto/signup.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { VerifyRegistrationOtpDto } from './dto/verify-registration-otp.dto.js';
import { VerifyLoginOtpDto } from './dto/verify-login-otp.dto.js';
import { ResendOtpDto } from './dto/resend-otp.dto.js';
import { AssignAccessRoleDto } from './dto/assign-access-role.dto.js';

import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { AdminGuard } from './guards/admin.guard.js';
import type { AuthenticatedRequest } from './guards/jwt-auth.guard.js';

@Controller()
export class AuthController {
  constructor(
    private readonly authService: AuthService,
  ) {}

  @Post('users/register')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async registerUser(@Body() signupDto: SignupDto) {
    return this.authService.signup(signupDto);
  }

  @Post('users/verify-registration-otp')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async verifyRegistrationOtp(
    @Body() verifyOtpDto: VerifyRegistrationOtpDto,
  ) {
    return this.authService.verifyRegistrationOtp(verifyOtpDto);
  }

  @Post('users/login')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Post('users/verify-login-otp')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async verifyLoginOtp(
    @Body() verifyOtpDto: VerifyLoginOtpDto,
  ) {
    return this.authService.verifyLoginOtp(verifyOtpDto);
  }

  @Post('users/resend-otp')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async resendOtp(@Body() resendOtpDto: ResendOtpDto) {
    return this.authService.resendOtp(resendOtpDto);
  }

  @Get('users/me')
  @UseGuards(JwtAuthGuard)
  async getProfile(@Req() request: AuthenticatedRequest) {
    return this.authService.getProfile(request.user.sub);
  }

  @Get('admin/access-requests')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async listAccessRequests() {
    return this.authService.listAccessRequests();
  }

  @Patch('admin/access-requests/:userId/role')
  @UseGuards(JwtAuthGuard, AdminGuard)
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async assignAccessRole(
    @Param('userId') userId: string,
    @Body() assignRoleDto: AssignAccessRoleDto,
  ) {
    return this.authService.assignAccessRole(userId, assignRoleDto);
  }
}
