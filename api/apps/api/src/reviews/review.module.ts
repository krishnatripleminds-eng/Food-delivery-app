import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AuthModule } from "../auth/auth.module";
import { AdminReviewController, CustomerReviewController, DeliveryPartnerReviewController, PartnerReviewController } from "./review.controller";
import { ReviewRepository } from "./review.repository";
import { ReviewService } from "./review.service";

@Module({
  imports: [AuthModule],
  controllers: [CustomerReviewController, PartnerReviewController, DeliveryPartnerReviewController, AdminReviewController],
  providers: [
    ReviewService,
    {
      inject: [ConfigService],
      provide: ReviewRepository,
      useFactory: (config: ConfigService) => new ReviewRepository(config),
    },
  ],
  exports: [ReviewService],
})
export class ReviewModule {}
