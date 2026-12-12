import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

import { UsersService } from '../../users/users.service.js';
import type { AuthenticatedRequest } from './jwt-auth.guard.js';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly usersService: UsersService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request =
      context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = await this.usersService.findById(request.user.sub);

    if (user?.role !== 'admin') {
      throw new ForbiddenException('Administrator access is required');
    }

    return true;
  }
}
