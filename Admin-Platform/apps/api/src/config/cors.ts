export function getCorsConfig(origins: string[]) {
  return {
    // Fastify's CORS plugin accepts the allow-list directly. A synchronous
    // function here is interpreted as the callback-style resolver and leaves
    // requests waiting forever, which presents in the browser as a reset.
    origin: origins,
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
  };
}
