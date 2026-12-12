import { validate } from 'class-validator';
import { LoginDto } from './login.dto.js';
import { SignupDto } from './signup.dto.js';

describe('National ID validation', () => {
  it('accepts numeric IDs for signup and login', async () => {
    const signup = Object.assign(new SignupDto(), {
      fullName: 'Test User',
      nationalId: '12345678901234',
      email: 'test@example.com',
      phoneNumber: '01012345678',
      password: 'pass1234',
    });
    const login = Object.assign(new LoginDto(), {
      nationalId: '12345678901234',
      password: 'pass1234',
    });

    await expect(validate(signup)).resolves.toHaveLength(0);
    await expect(validate(login)).resolves.toHaveLength(0);
  });

  it('rejects non-numeric IDs for signup and login', async () => {
    const signup = Object.assign(new SignupDto(), {
      fullName: 'Test User',
      nationalId: 'H12345',
      email: 'test@example.com',
      phoneNumber: '01012345678',
      password: 'pass1234',
    });
    const login = Object.assign(new LoginDto(), {
      nationalId: 'H12345',
      password: 'pass1234',
    });

    await expect(validate(signup)).resolves.toContainEqual(
      expect.objectContaining({ property: 'nationalId' }),
    );
    await expect(validate(login)).resolves.toContainEqual(
      expect.objectContaining({ property: 'nationalId' }),
    );
  });
});
