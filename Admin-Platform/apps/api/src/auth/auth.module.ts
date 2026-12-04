import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AuthController } from "./auth.controller";
import { FirebaseTokenService } from "./firebase-token.service";
import { UserRepository } from "./user-repository";

@Module({
  controllers: [AuthController],
  providers: [
    {
      inject: [ConfigService],
      provide: FirebaseTokenService,
      useFactory: (config: ConfigService) =>
        new FirebaseTokenService({
          clientEmail: config.get("FIREBASE_CLIENT_EMAIL"),
          enabled: config.get("ENABLE_FIREBASE_AUTH") === true,
          privateKey: config.get("FIREBASE_PRIVATE_KEY"),
          projectId: config.get("FIREBASE_PROJECT_ID"),
        }),
    },
    {
      inject: [ConfigService],
      provide: UserRepository,
      useFactory: (config: ConfigService) => new UserRepository(config),
    },
  ],
  exports: [FirebaseTokenService, UserRepository],
})
export class AuthModule {}
