import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { UsersService } from '../users/users.service.js';
import { SecurityService } from '../../common/security/security.service.js';
import { EmailService } from '../email/email.service.js';
import { EmailOtpService } from '../email-otp/email-otp.service.js';

function createAuthService(adminEmail: string) {
  const account = {
    _id: { toString: () => 'verified-admin-id' },
    email: 'admin@example.com',
    password: 'stored-hash',
    status: 'active',
    isEmailVerified: true,
    role: 'pending',
  };
  const usersService = {
    findByNationalIdLookupHash: vi.fn().mockResolvedValue(account),
    assignAccessRole: vi
      .fn()
      .mockResolvedValue({ ...account, role: 'admin' }),
  };
  const securityService = {
    createLookupHash: vi.fn().mockReturnValue('lookup-hash'),
    comparePassword: vi.fn().mockResolvedValue(true),
  };
  const emailService = {
    sendOtpEmail: vi.fn().mockResolvedValue(undefined),
  };
  const emailOtpService = {
    createOtp: vi.fn().mockResolvedValue({ otp: '1234' }),
  };
  const configService = {
    get: vi.fn().mockReturnValue(adminEmail),
  };
  const service = new AuthService(
    usersService as unknown as UsersService,
    securityService as unknown as SecurityService,
    emailService as unknown as EmailService,
    emailOtpService as unknown as EmailOtpService,
    {} as unknown as JwtService,
    configService as unknown as ConfigService,
  );

  return { service, usersService, emailOtpService };
}

describe('AuthService admin bootstrap', () => {
  it('promotes a verified account matching ADMIN_EMAIL', async () => {
    const { service, usersService } = createAuthService(
      'ADMIN@example.com',
    );
    const login = Object.assign(new LoginDto(), {
      nationalId: '12345678901234',
      password: 'password',
    });

    await expect(service.login(login)).resolves.toMatchObject({
      userId: 'verified-admin-id',
    });
    expect(usersService.assignAccessRole).toHaveBeenCalledWith(
      'verified-admin-id',
      'admin',
    );
  });

  it('keeps other verified accounts pending', async () => {
    const { service, usersService, emailOtpService } =
      createAuthService('different@example.com');
    const login = Object.assign(new LoginDto(), {
      nationalId: '12345678901234',
      password: 'password',
    });

    await expect(service.login(login)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(usersService.assignAccessRole).not.toHaveBeenCalled();
    expect(emailOtpService.createOtp).not.toHaveBeenCalled();
  });
});
