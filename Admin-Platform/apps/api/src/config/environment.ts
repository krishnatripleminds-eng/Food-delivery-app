import { z } from "zod";

const optionalString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().optional(),
);

const booleanFlag = z.preprocess((value) => {
  if (value === undefined || value === "") return false;
  if (value === true || value === "true" || value === "1") return true;
  if (value === false || value === "false" || value === "0") return false;
  return value;
}, z.boolean());

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "staging", "production"]).default("development"),
  API_HOST: z.string().default("0.0.0.0"),
  // Render provides the assigned listening port through PORT. Keep API_PORT
  // available for local development and allow an explicit override in hosted
  // environments.
  API_PORT: z.coerce.number().int().min(1).max(65535).default(Number(process.env.PORT ?? 4000)),
  API_BASE_URL: z.url().default("http://localhost:4000/api/v1"),
  WEB_BASE_URL: z.url().default("http://localhost:3000"),
  WEB_ORIGIN: z.url().default("http://localhost:3000"),
  CORS_ORIGINS: z
    .string()
    // Both hostnames are used by the local customer app (depending on how
    // the dev server was opened). Keep them allowed by default so browser
    // requests are not blocked by CORS during local development.
    .default("http://localhost:3000,http://127.0.0.1:3000")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  // The database is always supplied through the environment. There is no
  // local Docker fallback, so a missing URL fails fast instead of silently
  // pointing the API at an old local database.
  DATABASE_URL: z.url(),
  // Redis is optional for the Neon-only deployment. Set REDIS_URL=disabled
  // when running without the local Docker cache service.
  REDIS_URL: z.union([z.literal("disabled"), z.url()]).default("disabled"),
  FIREBASE_PROJECT_ID: optionalString,
  FIREBASE_CLIENT_EMAIL: optionalString,
  FIREBASE_PRIVATE_KEY: optionalString,
  GOOGLE_MAPS_SERVER_KEY: optionalString,
  PAYMENT_PROVIDER: optionalString,
  PAYMENT_PROVIDER_PUBLIC_KEY: optionalString,
  PAYMENT_PROVIDER_SECRET_KEY: optionalString,
  NOTIFICATION_PROVIDER: optionalString,
  NOTIFICATION_PROVIDER_KEY: optionalString,
  ENABLE_FIREBASE_AUTH: booleanFlag,
  ENABLE_GOOGLE_MAPS: booleanFlag,
  ENABLE_GOOGLE_MAPS_SERVER: booleanFlag,
  ENABLE_PAYMENT_PROVIDER: booleanFlag,
  // Development-only switch for the built-in LOCAL_TEST payment simulation.
  // It has no effect outside development.
  ENABLE_DEMO_PAYMENTS: booleanFlag,
  ENABLE_NOTIFICATIONS: booleanFlag,
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
});

export type Environment = z.infer<typeof environmentSchema>;

export function validateEnvironment(config: Record<string, unknown>): Environment {
  return environmentSchema.parse(config);
}
