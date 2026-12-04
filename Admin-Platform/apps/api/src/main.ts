import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import helmet from "@fastify/helmet";
import { ValidationPipe, VersioningType } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { getCorsConfig } from "./config/cors";
import type { Environment } from "./config/environment";

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      genReqId: (request: IncomingMessage) =>
        request.headers["x-request-id"]?.toString() ?? randomUUID(),
      logger: true,
    }),
  );
  const config = app.get(ConfigService<Environment, true>);

  await app.register(helmet);
  app.enableCors(getCorsConfig(config.getOrThrow("CORS_ORIGINS", { infer: true })));
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: "1",
  });
  app.setGlobalPrefix("api");
  app.useGlobalPipes(
    new ValidationPipe({
      forbidNonWhitelisted: true,
      transform: true,
      whitelist: true,
    }),
  );

  const openApiConfig = new DocumentBuilder()
    .setTitle("Food Delivery Platform API")
    .setDescription("Versioned customer, Restaurant Partner, delivery, and platform APIs.")
    .setVersion("1.0.0")
    .addBearerAuth()
    .build();
  SwaggerModule.setup("docs", app, SwaggerModule.createDocument(app, openApiConfig));

  await app.listen({
    host: config.get("API_HOST", { infer: true }),
    port: config.get("API_PORT", { infer: true }),
  });
}

void bootstrap();
