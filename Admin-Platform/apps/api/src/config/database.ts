import type { Environment } from "./environment";

export function getDatabaseConfig(environment: Environment) {
  return { url: environment.DATABASE_URL } as const;
}
