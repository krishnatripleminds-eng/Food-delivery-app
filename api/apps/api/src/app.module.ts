import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { AddressModule } from "./addresses/address.module";
import { AdminPlatformModule } from "./admin-platform/admin-platform.module";
import { AuthModule } from "./auth/auth.module";
import { validateEnvironment } from "./config/environment";
import { DeliveryModule } from "./delivery/delivery.module";
import { HealthController } from "./health/health.controller";
import { ReadinessService } from "./health/readiness.service";
import { OrderModule } from "./orders/order.module";
import { PaymentModule } from "./payments/payment.module";
import { RestaurantModule } from "./restaurants/restaurant.module";
import { ReviewModule } from "./reviews/review.module";
import { SupportModule } from "./support/support.module";
import { UserModule } from "./users/user.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      isGlobal: true,
      validate: validateEnvironment,
    }),
    AddressModule,
    AdminPlatformModule,
    AuthModule,
    OrderModule,
    PaymentModule,
    DeliveryModule,
    RestaurantModule,
    ReviewModule,
    SupportModule,
    UserModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      inject: [ConfigService],
      provide: ReadinessService,
      useFactory: (config: ConfigService) => new ReadinessService(config),
    },
  ],
})
export class AppModule {}
