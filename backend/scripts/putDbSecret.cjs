const {
  SecretsManagerClient,
  CreateSecretCommand,
  GetSecretValueCommand,
} = require('@aws-sdk/client-secrets-manager');

const ENDPOINT = process.env.FLOCI_ENDPOINT || 'http://127.0.0.1:4566';
const SECRET_ID = process.env.DB_SECRET_ARN || 'dev/notion-todo/backend-secrets';

const values = {
  POSTGRES_USER: process.env.POSTGRES_USER || 'user',
  POSTGRES_PASSWORD: process.env.POSTGRES_PASSWORD || 'password',
  POSTGRES_DB: process.env.POSTGRES_DB || 'database',
  JWT_SECRET: process.env.JWT_SECRET || 'local-dev-jwt-secret-0123456789',
};

const client = new SecretsManagerClient({
  region: process.env.AWS_REGION || 'us-east-1',
  endpoint: ENDPOINT,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test',
  },
});

async function main() {
  try {
    await client.send(
      new CreateSecretCommand({
        Name: SECRET_ID,
        SecretString: JSON.stringify(values),
      }),
    );
    console.log(`Created secret: ${SECRET_ID}`);
  } catch (err) {
    if (err.name === 'ResourceExistsException') {
      console.log(`Secret already exists: ${SECRET_ID}`);
    } else {
      throw err;
    }
  }

  const res = await client.send(
    new GetSecretValueCommand({ SecretId: SECRET_ID }),
  );
  const parsed = JSON.parse(res.SecretString);
  console.log('Verified secret contents keys:', Object.keys(parsed).join(', '));
  console.log('ARN:', res.ARN || SECRET_ID);
}

main().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});
