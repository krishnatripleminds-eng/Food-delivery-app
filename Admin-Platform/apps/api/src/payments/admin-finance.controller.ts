import { Controller, Get, Inject, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AdminFinanceService } from "./admin-finance.service";

@ApiTags("admin-finance")
@ApiBearerAuth()
@Controller({ path: "admin/finance", scope: Scope.REQUEST })
export class AdminFinanceController {
  @Inject(AdminFinanceService) private readonly finance!: AdminFinanceService;
  @Inject(REQUEST)
  private readonly request!: {
    headers: { authorization?: string };
    query: Record<string, string | undefined>;
  };

  @Get()
  overview() {
    return this.finance.overview(this.request.headers.authorization, this.request.query);
  }
  @Get("trends")
  trends() { return this.finance.trends(this.request.headers.authorization, this.request.query); }
}
