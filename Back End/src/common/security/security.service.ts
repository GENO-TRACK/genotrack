
import {
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';

import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  randomInt,
} from 'node:crypto';

import * as bcrypt from 'bcrypt';

@Injectable()
export class SecurityService {
  private readonly encryptionKey: Buffer;
  private readonly lookupSecret: string;

  constructor() {
    const encryptionKeyHex = process.env.NATIONAL_ID_ENCRYPTION_KEY;
    const lookupSecret = process.env.LOOKUP_HMAC_SECRET;

    if (
      !encryptionKeyHex ||
      !/^[0-9a-fA-F]{64}$/.test(encryptionKeyHex)
    ) {
      throw new InternalServerErrorException(
        'NATIONAL_ID_ENCRYPTION_KEY must be 64 hexadecimal characters',
      );
    }

    if (!lookupSecret || Buffer.byteLength(lookupSecret, 'utf8') < 32) {
      throw new InternalServerErrorException(
        'LOOKUP_HMAC_SECRET must be at least 32 bytes',
      );
    }

    this.encryptionKey = Buffer.from(encryptionKeyHex, 'hex');
    this.lookupSecret = lookupSecret;
  }

  encryptNationalId(nationalId: string): string {
    const iv = randomBytes(12);

    const cipher = createCipheriv(
      'aes-256-gcm',
      this.encryptionKey,
      iv,
    );

    const encrypted = Buffer.concat([
      cipher.update(nationalId, 'utf8'),
      cipher.final(),
    ]);

    const authTag = cipher.getAuthTag();

    return [
      iv.toString('hex'),
      authTag.toString('hex'),
      encrypted.toString('hex'),
    ].join(':');
  }

  decryptNationalId(encryptedValue: string): string {
    const [ivHex, authTagHex, encryptedHex] =
      encryptedValue.split(':');

    if (
      !ivHex ||
      !authTagHex ||
      !encryptedHex ||
      !/^[0-9a-f]+$/i.test(ivHex) ||
      !/^[0-9a-f]+$/i.test(authTagHex) ||
      !/^[0-9a-f]+$/i.test(encryptedHex) ||
      ivHex.length !== 24 ||
      authTagHex.length !== 32
    ) {
      throw new InternalServerErrorException(
        'Invalid encrypted National ID format',
      );
    }

    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.encryptionKey,
      Buffer.from(ivHex, 'hex'),
    );

    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encryptedHex, 'hex')),
      decipher.final(),
    ]);

    return decrypted.toString('utf8');
  }

  createLookupHash(value: string, purpose: string): string {
    return createHmac('sha256', this.lookupSecret)
      .update(`${purpose}:${value}`)
      .digest('hex');
  }

  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }

  async comparePassword(
    password: string,
    hashedPassword: string,
  ): Promise<boolean> {
    return bcrypt.compare(password, hashedPassword);
  }

  generateOtp(): string {
    return randomInt(1000, 10000).toString();
  }

  async hashOtp(otp: string): Promise<string> {
    return bcrypt.hash(otp, 10);
  }

  async compareOtp(
    otp: string,
    hashedOtp: string,
  ): Promise<boolean> {
    return bcrypt.compare(otp, hashedOtp);
  }
}
