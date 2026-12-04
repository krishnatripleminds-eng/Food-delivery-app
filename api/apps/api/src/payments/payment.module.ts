import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AuthModule } from "../auth/auth.module";
import { AdminFinanceController } from "./admin-finance.controller";
import { AdminFinanceService } from "./admin-finance.service";
import { AdminSettlementController } from "./admin-settlement.controller";
import { AdminSettlementService } from "./admin-settlement.service";
import { PaymentController } from "./payment.controller";
import { PaymentRepository } from "./payment.repository";
import { PaymentService } from "./payment.service";
import { PaymentAuthService } from "./payment-auth.service";
import { PaymentProviderService } from "./payment-provider.service";

@Module({
  imports: [AuthModule],
  controllers: [PaymentController, AdminFinanceController, AdminSettlementController],
  providers: [
    PaymentAuthService,
    PaymentProviderService,
    {
      inject: [ConfigService],
      provide: PaymentRepository,
      useFactory: (config: ConfigService) => new PaymentRepository(config),
    },
    PaymentService,
    AdminFinanceService,
    AdminSettlementService,
  ],
})
export class PaymentModule {}
