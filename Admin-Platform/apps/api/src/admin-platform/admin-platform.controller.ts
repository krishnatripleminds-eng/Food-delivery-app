import { BadRequestException, Controller, Get, Inject, Patch, Post, Query, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AdminPlatformService } from "./admin-platform.service";

@ApiTags("admin-platform") @ApiBearerAuth() @Controller({ path: "admin/platform", scope: Scope.REQUEST })
export class AdminPlatformController {
  @Inject(AdminPlatformService) private readonly service!: AdminPlatformService;
  @Inject(REQUEST) private readonly request!: { headers: { authorization?: string }; params: Record<string, string | undefined>; query: Record<string, string | undefined>; body: unknown };
  private auth() { return this.request.headers.authorization; }
  @Get("customers") customers(@Query("page") page?: string, @Query("pageSize") pageSize?: string, @Query("status") status?: string, @Query("search") search?: string) { return this.service.customerAccounts(this.auth(), { page, pageSize, status, search }); }
  @Get("customers/:userId") customerDetail() { const userId = this.request.params.userId; if (!userId) throw new BadRequestException("userId is required."); return this.service.customerDetail(this.auth(), userId); }
  @Patch("customers/:userId/status") customerStatus() { const userId = this.request.params.userId; if (!userId) throw new BadRequestException("userId is required."); return this.service.updateCustomerStatus(this.auth(), userId, (this.request.body ?? {}) as Record<string, unknown>); }
  @Get("audit-events") auditEvents(@Query("page") page?: string, @Query("pageSize") pageSize?: string, @Query("eventType") eventType?: string, @Query("entityType") entityType?: string) { return this.service.auditEvents(this.auth(), { page, pageSize, eventType, entityType }); }
  @Get("configuration") configuration() { return this.service.configuration(this.auth()); }
  @Patch("configuration") updateConfiguration() { return this.service.updateConfiguration(this.auth(), (this.request.body ?? {}) as Record<string, unknown>); }
  @Get("categories") categories() { return this.service.categories(this.auth()); }
  @Post("categories") createCategory() { return this.service.createCategory(this.auth(), (this.request.body ?? {}) as Record<string, unknown>); }
  @Patch("categories/:id") updateCategory() { const id = this.request.params.id; if (!id) throw new BadRequestException("id is required."); return this.service.updateCategory(this.auth(), id, (this.request.body ?? {}) as Record<string, unknown>); }
  @Get("service-zones") zones() { return this.service.zones(this.auth()); }
  @Post("service-zones") createZone() { return this.service.createZone(this.auth(), (this.request.body ?? {}) as Record<string, unknown>); }
  @Patch("service-zones/:id") updateZone() { const id = this.request.params.id; if (!id) throw new BadRequestException("id is required."); return this.service.updateZone(this.auth(), id, (this.request.body ?? {}) as Record<string, unknown>); }
  @Get("offers") offers() { return this.service.offers(this.auth()); }
  @Post("offers") createOffer() { return this.service.createOffer(this.auth(), (this.request.body ?? {}) as Record<string, unknown>); }
  @Patch("offers/:id") updateOffer() { const id = this.request.params.id; if (!id) throw new BadRequestException("id is required."); return this.service.updateOffer(this.auth(), id, (this.request.body ?? {}) as Record<string, unknown>); }
  @Get("content") content() { return this.service.content(this.auth()); }
  @Post("content") createContent() { return this.service.createContent(this.auth(), (this.request.body ?? {}) as Record<string, unknown>); }
  @Patch("content/:id") updateContent() { const id = this.request.params.id; if (!id) throw new BadRequestException("id is required."); return this.service.updateContent(this.auth(), id, (this.request.body ?? {}) as Record<string, unknown>); }
  @Get("fees") feeRules() { return this.service.feeRules(this.auth()); }
  @Post("fees") createFeeRule() { return this.service.createFeeRule(this.auth(), (this.request.body ?? {}) as Record<string, unknown>); }
  @Patch("fees/:id") updateFeeRule() { const id = this.request.params.id; if (!id) throw new BadRequestException("id is required."); return this.service.updateFeeRule(this.auth(), id, (this.request.body ?? {}) as Record<string, unknown>); }
  @Get("taxes") taxRules() { return this.service.taxRules(this.auth()); }
  @Post("taxes") createTaxRule() { return this.service.createTaxRule(this.auth(), (this.request.body ?? {}) as Record<string, unknown>); }
  @Patch("taxes/:id") updateTaxRule() { const id = this.request.params.id; if (!id) throw new BadRequestException("id is required."); return this.service.updateTaxRule(this.auth(), id, (this.request.body ?? {}) as Record<string, unknown>); }
  @Post("demo-seed") seedDemo() { return this.service.seedDemo(this.auth()); }
}

@ApiTags("public-platform")
@Controller({ path: "public/platform", scope: Scope.REQUEST })
export class PublicPlatformController {
  @Inject(AdminPlatformService) private readonly service!: AdminPlatformService;
  @Inject(REQUEST) private readonly request!: { query: Record<string, string | undefined> };
  @Get("offers") offers() { return this.service.publicOffers(); }
  @Get("content") content() { return this.service.publicContent(this.request.query.kind); }
  @Get("service-zones") serviceZones() { return this.service.publicServiceZones(); }
}
