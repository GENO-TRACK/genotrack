import {
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { AdminGuard } from './admin.guard.js';
import { UsersService } from '../../users/users.service.js';

function createGuard(role: string | undefined) {
  const usersService = {
    findById: vi.fn().mockResolvedValue(role ? { role } : null),
  } as unknown as UsersService;
  const guard = new AdminGuard(usersService);
  const request = { user: { sub: 'user-id', tokenType: 'access' } };
  const context = {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as ExecutionContext;

  return { guard, context };
}

describe('AdminGuard', () => {
  it('allows an account with the admin role', async () => {
    const { guard, context } = createGuard('admin');

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('rejects accounts without the admin role', async () => {
    const { guard, context } = createGuard('pending');

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
