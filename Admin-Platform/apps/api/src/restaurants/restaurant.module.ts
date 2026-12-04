import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AdminRestaurantController } from "./admin-restaurant.controller";
import { AdminRestaurantService } from "./admin-restaurant.service";
import { PartnerController } from "./partner.controller";
import { PartnerService } from "./partner.service";
import { PartnerAuthService } from "./partner-auth.service";
import { PublicRestaurantController } from "./public-restaurant.controller";
import { PublicRestaurantService } from "./public-restaurant.service";
import { RestaurantRepository } from "./restaurant.repository";

@Module({
  imports: [AuthModule],
  controllers: [AdminRestaurantController, PartnerController, PublicRestaurantController],
  providers: [
    AdminRestaurantService,
    PartnerAuthService,
    PartnerService,
    PublicRestaurantService,
    RestaurantRepository,
  ],
})
export class RestaurantModule {}
