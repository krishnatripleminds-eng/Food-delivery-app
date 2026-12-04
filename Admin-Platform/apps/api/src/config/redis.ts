import type { Environment } from "./environment";

export function getRedisConfig(environment: Environment) {
  return { url: environment.REDIS_URL } as const;
}
