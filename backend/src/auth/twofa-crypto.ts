import { Injectable } from '@nestjs/common';

import { crypto} from 'node:crypto';

@Injectable
export class twofa-crypto {

async encrypt (): Promise<string>{

	const algorithm = 'aes-256-cbc';
	const key = 'TWOFA_ENC_KEY';
	const iv = crypto.randomBytes(12);

	const cipher = crypto.createCipheriv(algorithm, key, iv);
	let encrypted = cipher.update('secret data', 'utf8', 'hex');
	encrypted += cipher.final('hex');

		const decipher = crypto.createDecipheriv(algorithm, key, iv);
		let decrypted = decipher.update(encrypted, 'hex', 'utf8');
		decrypted += decipher.final('utf8');
	}
}