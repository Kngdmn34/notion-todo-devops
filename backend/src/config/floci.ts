import { S3Client } from '@aws-sdk/client-s3';
import { SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { SSMClient } from '@aws-sdk/client-ssm';
import { env } from './env';

const baseAwsConfig = {
  region: env.AWS_REGION,
  credentials: {
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
  },
};

export const s3Client = new S3Client({
  ...baseAwsConfig,
  endpoint: env.AWS_ENDPOINT_URL_S3 || env.FLOCI_ENDPOINT,
  forcePathStyle: env.S3_FORCE_PATH_STYLE,
});

export const secretsManagerClient = new SecretsManagerClient({
  ...baseAwsConfig,
  endpoint: env.AWS_ENDPOINT_URL_SECRETSMANAGER || env.FLOCI_ENDPOINT,
});

export const ssmClient = new SSMClient({
  ...baseAwsConfig,
  endpoint: env.AWS_ENDPOINT_URL_SSM || env.FLOCI_ENDPOINT,
});

export interface ProbeResult {
  ok: boolean;
  endpoint: string;
  statusCode?: number;
  error?: string;
}

export async function checkFlociHealth(): Promise<ProbeResult> {
  const endpoint = env.FLOCI_ENDPOINT;
  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      signal: AbortSignal.timeout(1500),
    });
    return {
      ok: response.status < 500,
      endpoint,
      statusCode: response.status,
    };
  } catch (error) {
    return {
      ok: false,
      endpoint,
      error: error instanceof Error ? error.message : 'Floci unreachable',
    };
  }
}