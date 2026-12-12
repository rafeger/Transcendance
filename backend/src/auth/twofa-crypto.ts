import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';

@Injectable()
export class TwoFactorCrypto {
  private readonly key: Buffer;
  constructor(config: ConfigService) {
    this.key = Buffer.from(
      config.getOrThrow<string>('TWOFA_ENC_KEY'),
      'base64',
    );
    if (this.key.length !== 32) {
      throw new Error(
        'TWOFA_ENC_KEY must be 32 bytes long (openssl rand -base64 32',
      );
    }
  }

  encrypt(plaintext: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const cipherText = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return [iv, tag, cipherText].map((b) => b.toString('hex')).join(':');
  }

  decrypt(stored: string): string {
    const [ivHex, tagHex, cipherHex] = stored.split(':');
    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.key,
      Buffer.from(ivHex, 'hex'),
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const cipherBuf = Buffer.from(cipherHex, 'hex');
    return Buffer.concat([
      decipher.update(cipherBuf),
      decipher.final(),
    ]).toString('utf8');
  }
}
