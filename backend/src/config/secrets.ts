import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';

export async function resolveSecrets(): Promise<void> {
  const secretId = process.env.DB_SECRET_ARN?.trim();
  if (!secretId) {
    return;
  }

  const endpoint =
    process.env.AWS_ENDPOINT_URL_SECRETSMANAGER ||
    process.env.AWS_ENDPOINT_URL ||
    process.env.FLOCI_ENDPOINT;

  const client = new SecretsManagerClient({
    region: process.env.AWS_REGION || 'us-east-1',
    ...(endpoint ? { endpoint } : {}),
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test',
    },
  });

  const result = await client.send(
    new GetSecretValueCommand({ SecretId: secretId }),
  );

  if (!result.SecretString) {
    throw new Error(`Secret ${secretId} has no SecretString`);
  }

  const pairs = JSON.parse(result.SecretString) as Record<string, string>;
  const applied: string[] = [];
  for (const [key, value] of Object.entries(pairs)) {
    if (process.env[key] === undefined) {
      process.env[key] = value;
      applied.push(key);
    }
  }

  console.log(
    `Loaded secret ${secretId} from Secrets Manager (keys: ${Object.keys(pairs).join(', ')})`,
  );
  if (applied.length === 0) {
    console.log('All secret values were already provided by the environment.');
  }
}
