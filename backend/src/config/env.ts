import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

const backendEnvPath = path.resolve(process.cwd(), '.env');
const rootEnvPath = path.resolve(process.cwd(), '..', '.env');

if (fs.existsSync(backendEnvPath)) {
  dotenv.config({ path: backendEnvPath });
} else if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}

const booleanString = z
  .enum(['true', 'false'])
  .default('true')
  .transform((val) => val === 'true');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://127.0.0.1:3000,http://localhost:3000'),
  API_BASE_URL: z.string().url().default('http://127.0.0.1:4000'),

  JWT_SECRET: z.string().min(8).default('dev-local-jwt-secret-change-in-prod'),
  JWT_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  GUEST_SESSION_TTL_SECONDS: z.coerce.number().int().positive().default(604800),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(120),
  GUEST_SESSION_MINT_MAX: z.coerce.number().int().positive().default(10),
  /**
   * Test-only: raises the guest-mint ceiling so an automated suite can create
   * identities freely. Off by default and refused in production, because it
   * removes the only limit on anonymous identity creation.
   */
  TEST_MODE: booleanString.default('false'),

  POSTGRES_HOST: z.string().default('127.0.0.1'),
  POSTGRES_PORT: z.coerce.number().int().positive().default(5432),
  POSTGRES_DB: z.string().default('notion_todo'),
  POSTGRES_USER: z.string().default('postgres'),
  POSTGRES_PASSWORD: z.string().default('postgres'),
  DATABASE_URL: z.string().optional(),

  REDIS_HOST: z.string().default('127.0.0.1'),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  REDIS_URL: z.string().default('redis://127.0.0.1:6379'),

  FLOCI_ENDPOINT: z.string().url().default('http://127.0.0.1:4566'),
  FLOCI_UI_URL: z.string().url().default('http://127.0.0.1:4500'),
  AWS_ENDPOINT_URL: z.string().url().default('http://127.0.0.1:4566'),
  AWS_ENDPOINT_URL_S3: z.string().url().default('http://127.0.0.1:4566'),
  AWS_ENDPOINT_URL_SECRETSMANAGER: z.string().url().default('http://127.0.0.1:4566'),
  AWS_ENDPOINT_URL_SSM: z.string().url().default('http://127.0.0.1:4566'),
  AWS_REGION: z.string().default('us-east-1'),
  AWS_ACCESS_KEY_ID: z.string().default('test'),
  AWS_SECRET_ACCESS_KEY: z.string().default('test'),
  S3_FORCE_PATH_STYLE: booleanString,
  S3_BUCKET_ATTACHMENTS: z.string().default('notion-todo-attachments'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (parsed.data.NODE_ENV === 'production' && parsed.data.TEST_MODE) {
  console.error('Refusing to start: TEST_MODE must never be enabled in production.');
  process.exit(1);
}

if (parsed.data.NODE_ENV === 'production') {
  const insecureJwt = parsed.data.JWT_SECRET === 'dev-local-jwt-secret-change-in-prod';
  const noDbPassword =
    !parsed.data.DATABASE_URL && parsed.data.POSTGRES_PASSWORD === 'postgres';
  if (insecureJwt || noDbPassword) {
    console.error(
      'Refusing to start in production with development credentials. ' +
        'Provide JWT_SECRET and Postgres credentials via DB_SECRET_ARN ' +
        '(Secrets Manager) or explicit environment variables.',
    );
    process.exit(1);
  }
}

const data = parsed.data;

const databaseUrl =
  data.DATABASE_URL ??
  `postgresql://${encodeURIComponent(data.POSTGRES_USER)}:${encodeURIComponent(
    data.POSTGRES_PASSWORD,
  )}@${data.POSTGRES_HOST}:${data.POSTGRES_PORT}/${data.POSTGRES_DB}`;

export const env = {
  ...data,
  DATABASE_URL: databaseUrl,
  corsOrigins: data.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};