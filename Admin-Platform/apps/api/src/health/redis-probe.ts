import { createConnection } from "node:net";

interface RedisProbeResult {
  status: "ok" | "error";
  latencyMs?: number;
  message?: string;
}

export function checkRedis(redisUrl: string): Promise<RedisProbeResult> {
  const parsed = new URL(redisUrl);
  const startedAt = Date.now();
  const port = Number(parsed.port || 6379);
  const host = parsed.hostname;
  return new Promise((resolve) => {
    const socket = createConnection({ host, port });
    const finish = (result: RedisProbeResult) => {
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(2_000);
    socket.once("connect", () => socket.write("*1\r\n$4\r\nPING\r\n"));
    socket.once("data", (data) => {
      resolve(
        data.toString().trim() === "+PONG"
          ? { status: "ok", latencyMs: Date.now() - startedAt }
          : { status: "error", latencyMs: Date.now() - startedAt, message: "unexpected response" },
      );
      socket.destroy();
    });
    socket.once("timeout", () => finish({ status: "error", message: "timeout" }));
    socket.once("error", () => finish({ status: "error", message: "unavailable" }));
  });
}
