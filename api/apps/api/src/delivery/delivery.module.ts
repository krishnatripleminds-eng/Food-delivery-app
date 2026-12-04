import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AuthModule } from "../auth/auth.module";
import { ReviewModule } from "../reviews/review.module";
import { DeliveryController } from "./delivery.controller";
import { DeliveryRepository } from "./delivery.repository";
import { DeliveryService } from "./delivery.service";
import { DeliveryAuthService } from "./delivery-auth.service";
import { DeliveryLocationRepository } from "./delivery-location.repository";
import { DeliveryLocationService } from "./delivery-location.service";
import {
  AdminDeliveryMonitoringController,
  MerchantDeliveryMonitoringController,
} from "./delivery-monitoring.controller";
import { AdminDeliveryOnboardingController, DeliveryOnboardingController } from "./delivery-onboarding.controller";

@Module({
  imports: [AuthModule, ReviewModule],
  controllers: [
    DeliveryController,
    MerchantDeliveryMonitoringController,
    AdminDeliveryMonitoringController,
    DeliveryOnboardingController,
    AdminDeliveryOnboardingController,
  ],
  providers: [
    DeliveryAuthService,
    {
      inject: [ConfigService],
      provide: DeliveryRepository,
      useFactory: (config: ConfigService) => new DeliveryRepository(config),
    },
    {
      inject: [ConfigService],
      provide: DeliveryLocationRepository,
      useFactory: (config: ConfigService) => new DeliveryLocationRepository(config),
    },
    DeliveryService,
    DeliveryLocationService,
  ],
  exports: [DeliveryLocationService],
})
export class DeliveryModule {}
