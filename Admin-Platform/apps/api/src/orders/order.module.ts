import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AuthModule } from "../auth/auth.module";
import { DeliveryModule } from "../delivery/delivery.module";
import { AdminOrderController } from "./admin-order.controller";
import { CustomerOrderController } from "./customer-order.controller";
import { OrderRepository } from "./order.repository";
import { OrderService } from "./order.service";
import { OrderAuthService } from "./order-auth.service";
import { PartnerOrderController } from "./partner-order.controller";
import { ReviewModule } from "../reviews/review.module";

@Module({
  imports: [AuthModule, DeliveryModule, ReviewModule],
  controllers: [CustomerOrderController, PartnerOrderController, AdminOrderController],
  providers: [
    OrderAuthService,
    {
      inject: [ConfigService],
      provide: OrderRepository,
      useFactory: (config: ConfigService) => new OrderRepository(config),
    },
    OrderService,
  ],
  exports: [OrderAuthService],
})
export class OrderModule {}
