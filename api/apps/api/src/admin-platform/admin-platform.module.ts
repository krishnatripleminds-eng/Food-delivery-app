import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AuthModule } from "../auth/auth.module";
import { AdminPlatformController, PublicPlatformController } from "./admin-platform.controller";
import { AdminPlatformRepository } from "./admin-platform.repository";
import { AdminPlatformService } from "./admin-platform.service";

@Module({ imports: [AuthModule], controllers: [AdminPlatformController, PublicPlatformController], providers: [AdminPlatformService, { provide: AdminPlatformRepository, inject: [ConfigService], useFactory: (config: ConfigService) => new AdminPlatformRepository(config) }] })
export class AdminPlatformModule {}
