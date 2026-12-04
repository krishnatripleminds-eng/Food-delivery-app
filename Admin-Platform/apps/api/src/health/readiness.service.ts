import { Injectable } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { Client } from "pg";
import type { Environment } from "../config/environment";
import { checkRedis } from "./redis-probe";

export interface DependencyReadiness {
  status: "ok" | "error";
  latencyMs?: number;
  message?: string;
}

export interface ReadinessReport {
  status: "ok" | "error";
  dependencies: {
    postgres: DependencyReadiness;
    redis: DependencyReadiness;
  };
}

@Injectable()
export class ReadinessService {
  constructor(private readonly config: ConfigService) {}

  async check(): Promise<ReadinessReport> {
    const environment = this.config as unknown as ConfigService<Environment, true>;
    const redisUrl = environment.getOrThrow("REDIS_URL", { infer: true });
    const [postgres, redis] = await Promise.all([
      this.checkPostgres(),
      redisUrl === "disabled"
        ? Promise.resolve<DependencyReadiness>({ status: "ok", message: "disabled" })
        : checkRedis(redisUrl),
    ]);
    const status = postgres.status === "ok" && redis.status === "ok" ? "ok" : "error";
    return { status, dependencies: { postgres, redis } };
  }

  private async checkPostgres(): Promise<DependencyReadiness> {
    const environment = this.config as unknown as ConfigService<Environment, true>;
    const startedAt = Date.now();
    const client = new Client({
      connectionString: environment.getOrThrow("DATABASE_URL", { infer: true }),
      // Neon may need a few seconds to wake a suspended compute and finish
      // the first TLS handshake. Keep readiness strict, but allow that cold
      // connection enough time to complete.
      connectionTimeoutMillis: 10_000,
    });
    try {
      await client.connect();
      await client.query("SELECT 1");
      return { status: "ok", latencyMs: Date.now() - startedAt };
    } catch {
      return { status: "error", latencyMs: Date.now() - startedAt, message: "unavailable" };
    } finally {
      await client.end().catch(() => undefined);
    }
  }
}
