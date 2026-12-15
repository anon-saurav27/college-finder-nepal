import { randomBytes } from 'crypto';

type SecretName = 'JWT_ACCESS_SECRET' | 'SIGNED_URL_SECRET';
const localSecrets = new Map<SecretName, string>();

export function signingSecret(name: SecretName): string {
  const configured = process.env[name];
  if (configured && configured.length >= 32 && !configured.startsWith('cn_dev_')) return configured;
  if (process.env.NODE_ENV === 'production') throw new Error(`Configure a private ${name}.`);
  let secret = localSecrets.get(name);
  if (!secret) {
    secret = randomBytes(48).toString('hex');
    localSecrets.set(name, secret);
  }
  return secret;
}
