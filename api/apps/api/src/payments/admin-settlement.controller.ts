import { Controller, Get, Inject, Param, Post, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AdminSettlementService } from "./admin-settlement.service";

@ApiTags("admin-settlement-readiness")
@ApiBearerAuth()
@Controller({ path: "admin/finance/settlements", scope: Scope.REQUEST })
export class AdminSettlementController {
  @Inject(AdminSettlementService) private readonly settlement!: AdminSettlementService;
  @Inject(REQUEST)
  private readonly request!: {
    headers: { authorization?: string };
    query: Record<string, string | undefined>;
    body: Record<string, unknown>;
  };

  @Get()
  overview() {
    return this.settlement.overview(this.request.headers.authorization, this.request.query);
  }

  @Get("batches")
  batches() {
    return this.settlement.batches(this.request.headers.authorization, this.request.query);
  }

  @Post("batches")
  createBatch() {
    return this.settlement.createBatch(this.request.headers.authorization, this.request.body);
  }

  @Post("batches/:batchId/approve")
  approveBatch(@Param("batchId") batchId: string) {
    return this.settlement.approveBatch(this.request.headers.authorization, batchId, this.request.body);
  }

  @Post("batches/:batchId/mark-paid")
  markPaid(@Param("batchId") batchId: string) {
    return this.settlement.markPaid(this.request.headers.authorization, batchId, this.request.body);
  }

  @Post("cod/:orderId/collection")
  recordCod(@Param("orderId") orderId: string) {
    return this.settlement.recordCodCollection(this.request.headers.authorization, orderId, this.request.body);
  }
}
