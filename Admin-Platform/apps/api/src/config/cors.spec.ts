import { describe, expect, it } from "vitest";
import { getCorsConfig } from "./cors";

describe("getCorsConfig", () => {
  it("passes the explicit origin allow-list to Fastify", () => {
    const config = getCorsConfig(["http://localhost:3000", "http://127.0.0.1:3000"]);

    expect(config).toMatchObject({
      origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
      credentials: true,
    });
  });

  it("does not allow wildcard origins with credentials", () => {
    const config = getCorsConfig(["http://localhost:3000"]);

    expect(config.origin).not.toBe("*");
  });
});
