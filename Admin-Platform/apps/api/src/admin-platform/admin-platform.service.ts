import { BadRequestException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolve } from "node:path";
import { FirebaseTokenService } from "../auth/firebase-token.service";
import { UserRepository } from "../auth/user-repository";
import { AdminPlatformRepository } from "./admin-platform.repository";

@Injectable()
export class AdminPlatformService {
  constructor(private readonly tokens: FirebaseTokenService, private readonly users: UserRepository, private readonly repository: AdminPlatformRepository) {}
  private async admin(authorization?: string) {
    const principal = await this.tokens.verify(authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status !== "ACTIVE") throw new UnauthorizedException("This account is not active.");
    if (user.role !== "ADMIN") throw new ForbiddenException("Platform Admin access is required.");
    return user;
  }
  async customerAccounts(auth: string | undefined, query: { page?: string; pageSize?: string; status?: string; search?: string }) {
    await this.admin(auth);
    const page = Number(query.page ?? 1);
    const pageSize = Number(query.pageSize ?? 25);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1) throw new BadRequestException("Invalid pagination values.");
    const status = query.status?.trim().toUpperCase();
    if (status && !["ACTIVE", "SUSPENDED", "DISABLED", "PENDING"].includes(status)) throw new BadRequestException("Invalid account status filter.");
    return this.repository.listCustomerAccounts({ page, pageSize: Math.min(pageSize, 100), status, search: query.search });
  }
  async customerDetail(auth: string | undefined, userId: string) {
    await this.admin(auth);
    const detail = await this.repository.customerDetail(userId);
    if (!detail) throw new NotFoundException("Customer account not found.");
    return detail;
  }
  async updateCustomerStatus(auth: string | undefined, userId: string, body: Record<string, unknown>) {
    const admin = await this.admin(auth);
    const status = body.status;
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (status !== "ACTIVE" && status !== "SUSPENDED") throw new BadRequestException("Status must be ACTIVE or SUSPENDED.");
    if (reason.length < 5 || reason.length > 240) throw new BadRequestException("Provide a reason between 5 and 240 characters.");
    const result = await this.repository.setCustomerStatus(userId, status, admin.id, reason);
    if (!result) throw new NotFoundException("Customer account not found.");
    return result;
  }
  async auditEvents(auth: string | undefined, query: { page?: string; pageSize?: string; eventType?: string; entityType?: string }) {
    await this.admin(auth);
    const page = Number(query.page ?? 1);
    const pageSize = Number(query.pageSize ?? 50);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1) throw new BadRequestException("Invalid pagination values.");
    return this.repository.listAuditEvents({ page, pageSize: Math.min(pageSize, 100), eventType: query.eventType, entityType: query.entityType });
  }
  async configuration(auth?: string) { await this.admin(auth); return this.repository.getConfiguration(); }
  async updateConfiguration(auth: string | undefined, body: Record<string, unknown>) {
    const user = await this.admin(auth);
    const platformName = typeof body.platformName === "string" && body.platformName.trim().length >= 2 ? body.platformName.trim() : null;
    const defaultCurrency = body.defaultCurrency === "INR" ? "INR" : null;
    const serviceRadiusKm = Number(body.serviceRadiusKm);
    const customerCancellationWindowMinutes = body.customerCancellationWindowMinutes === undefined ? 10 : Number(body.customerCancellationWindowMinutes);
    const customerPreparationCancellationWindowMinutes = body.customerPreparationCancellationWindowMinutes === undefined ? 2 : Number(body.customerPreparationCancellationWindowMinutes);
    if (!platformName || !defaultCurrency || !Number.isInteger(serviceRadiusKm) || serviceRadiusKm < 1 || serviceRadiusKm > 100 || !Number.isInteger(customerCancellationWindowMinutes) || customerCancellationWindowMinutes < 1 || customerCancellationWindowMinutes > 120 || !Number.isInteger(customerPreparationCancellationWindowMinutes) || customerPreparationCancellationWindowMinutes < 1 || customerPreparationCancellationWindowMinutes > 15) throw new BadRequestException("Invalid platform configuration.");
    if (typeof body.discoveryEnabled !== "boolean") throw new BadRequestException("discoveryEnabled must be boolean.");
    const values = { platformName, defaultCurrency, serviceRadiusKm, discoveryEnabled: body.discoveryEnabled, ...(body.customerCancellationWindowMinutes === undefined ? {} : { customerCancellationWindowMinutes }), ...(body.customerPreparationCancellationWindowMinutes === undefined ? {} : { customerPreparationCancellationWindowMinutes }) };
    return this.repository.updateConfiguration(values, user.id);
  }
  async categories(auth?: string) { await this.admin(auth); return this.repository.listCategories(); }
  async createCategory(auth: string | undefined, body: Record<string, unknown>) { const user = await this.admin(auth); return this.repository.createCategory(this.category(body), user.id); }
  async updateCategory(auth: string | undefined, id: string, body: Record<string, unknown>) { const user = await this.admin(auth); const row = await this.repository.updateCategory(id, this.category(body, true), user.id); if (!row) throw new NotFoundException("Category not found."); return row; }
  async zones(auth?: string) { await this.admin(auth); return this.repository.listZones(); }
  async createZone(auth: string | undefined, body: Record<string, unknown>) { const user = await this.admin(auth); return this.repository.createZone(this.zone(body), user.id); }
  async updateZone(auth: string | undefined, id: string, body: Record<string, unknown>) { const user = await this.admin(auth); const row = await this.repository.updateZone(id, this.zone(body, true), user.id); if (!row) throw new NotFoundException("Service zone not found."); return row; }
  async offers(auth?: string) { await this.admin(auth); return this.repository.listOffers(); }
  async createOffer(auth: string | undefined, body: Record<string, unknown>) { const user = await this.admin(auth); return this.repository.createOffer(this.offer(body), user.id); }
  async updateOffer(auth: string | undefined, id: string, body: Record<string, unknown>) { const user = await this.admin(auth); const row = await this.repository.updateOffer(id, this.offer(body, true), user.id); if (!row) throw new NotFoundException("Offer not found."); return row; }
  async content(auth?: string, kind?: string) { await this.admin(auth); return this.repository.listContent(kind); }
  async publicContent(kind?: string) { return this.repository.listContent(kind, true); }
  async publicServiceZones() { return this.repository.listActiveZones(); }
  async publicOffers() { return this.repository.publicOffers(); }
  async createContent(auth: string | undefined, body: Record<string, unknown>) { const user = await this.admin(auth); return this.repository.createContent(this.contentInput(body), user.id); }
  async updateContent(auth: string | undefined, id: string, body: Record<string, unknown>) { const user = await this.admin(auth); const row = await this.repository.updateContent(id, this.contentInput(body, true), user.id); if (!row) throw new NotFoundException("Content item not found."); return row; }
  async feeRules(auth?: string) { await this.admin(auth); return this.repository.listFeeRules(); }
  async taxRules(auth?: string) { await this.admin(auth); return this.repository.listTaxRules(); }
  async createFeeRule(auth: string | undefined, body: Record<string, unknown>) { const user = await this.admin(auth); return this.repository.createFeeRule(this.ruleInput(body, "fee"), user.id); }
  async createTaxRule(auth: string | undefined, body: Record<string, unknown>) { const user = await this.admin(auth); return this.repository.createTaxRule(this.ruleInput(body, "tax"), user.id); }
  async updateFeeRule(auth: string | undefined, id: string, body: Record<string, unknown>) { const user = await this.admin(auth); const row = await this.repository.updateFeeRule(id, this.ruleInput(body, "fee"), user.id); if (!row) throw new NotFoundException("Fee rule not found."); return row; }
  async updateTaxRule(auth: string | undefined, id: string, body: Record<string, unknown>) { const user = await this.admin(auth); const row = await this.repository.updateTaxRule(id, this.ruleInput(body, "tax"), user.id); if (!row) throw new NotFoundException("Tax rule not found."); return row; }
  async seedDemo(auth?: string) {
    await this.admin(auth);
    if (process.env.NODE_ENV === "production" || process.env.ENABLE_DEMO_SEED_ENDPOINT === "false") {
      throw new ForbiddenException("Demo seeding is disabled in this environment.");
    }
    const run = promisify(execFile);
    const script = resolve(process.cwd(), "scripts", "seed-demo.ps1");
    try {
      const result = await run("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-AllowDemoSeed"], { timeout: 120_000, windowsHide: true, env: { ...process.env, FOOD_DELIVERY_DEMO_SEED: "1" } });
      return { seeded: true, message: "Demo data seeded successfully.", output: result.stdout.trim() };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Demo seeding failed.";
      throw new BadRequestException(`Demo seeding failed: ${message}`);
    }
  }
  private category(body: Record<string, unknown>, partial = false) { if (!partial && (typeof body.name !== "string" || typeof body.classification !== "string")) throw new BadRequestException("name and classification are required."); return { name: typeof body.name === "string" ? body.name.trim() : undefined, classification: typeof body.classification === "string" ? body.classification.trim() : undefined, description: typeof body.description === "string" ? body.description.trim() : undefined, active: typeof body.active === "boolean" ? body.active : undefined, displayOrder: body.displayOrder === undefined ? undefined : Number(body.displayOrder) }; }
  private zone(body: Record<string, unknown>, partial = false) {
    const radius = body.radiusKm === undefined ? undefined : Number(body.radiusKm);
    const latitude =
      body.latitude === undefined ? undefined : body.latitude === null ? null : Number(body.latitude);
    const longitude =
      body.longitude === undefined
        ? undefined
        : body.longitude === null
          ? null
          : Number(body.longitude);

    if (
      (!partial &&
        (typeof body.name !== "string" ||
          !body.name.trim() ||
          typeof body.city !== "string" ||
          !body.city.trim() ||
          radius === undefined ||
          !Number.isInteger(radius) ||
          radius < 1 ||
          radius > 100)) ||
      (partial &&
        radius !== undefined &&
        (!Number.isInteger(radius) || radius < 1 || radius > 100))
    ) {
      throw new BadRequestException("name, city, and a valid radiusKm are required.");
    }

    if (
      (latitude !== undefined &&
        latitude !== null &&
        (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) ||
      (longitude !== undefined &&
        longitude !== null &&
        (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))
    ) {
      throw new BadRequestException("Zone coordinates are invalid.");
    }

    return {
      name: typeof body.name === "string" ? body.name.trim() : undefined,
      city: typeof body.city === "string" ? body.city.trim() : undefined,
      latitude,
      longitude,
      radiusKm: radius,
      active: typeof body.active === "boolean" ? body.active : undefined,
    };
  }
  private offer(body: Record<string, unknown>, partial = false) { const startsAt = body.startsAt === undefined ? undefined : new Date(String(body.startsAt)); const endsAt = body.endsAt === undefined ? undefined : new Date(String(body.endsAt)); if (!partial && (typeof body.title !== "string" || !startsAt || !endsAt || Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt)) throw new BadRequestException("title and a valid offer period are required."); const discountMinor = body.discountMinor === undefined ? undefined : Number(body.discountMinor); const discountPercent = body.discountPercent === undefined ? undefined : Number(body.discountPercent); if (discountMinor !== undefined && (!Number.isInteger(discountMinor) || discountMinor < 0) || discountPercent !== undefined && (!Number.isInteger(discountPercent) || discountPercent < 0 || discountPercent > 100)) throw new BadRequestException("Offer discount is invalid."); return { title: typeof body.title === "string" ? body.title.trim() : undefined, description: typeof body.description === "string" ? body.description.trim() : undefined, discountMinor, discountPercent, startsAt, endsAt, active: typeof body.active === "boolean" ? body.active : undefined, published: typeof body.published === "boolean" ? body.published : undefined, displayPriority: body.displayPriority === undefined ? undefined : Number(body.displayPriority), bannerText: typeof body.bannerText === "string" ? body.bannerText.trim() : undefined, couponCode: typeof body.couponCode === "string" ? body.couponCode.trim().toUpperCase() : undefined }; }
  private contentInput(body: Record<string, unknown>, partial = false) { const kind = typeof body.kind === "string" ? body.kind.trim() : undefined; const destination = typeof body.destination === "string" ? body.destination.trim() : undefined; if (!partial && !kind) throw new BadRequestException("Content kind is required."); if (destination && !destination.startsWith("/") && !/^https:\/\//i.test(destination)) throw new BadRequestException("Only internal or HTTPS destinations are allowed."); return { kind, sectionKey: typeof body.sectionKey === "string" ? body.sectionKey.trim() : undefined, title: typeof body.title === "string" ? body.title.trim() : undefined, label: typeof body.label === "string" ? body.label.trim() : undefined, body: typeof body.body === "string" ? body.body.trim() : undefined, destination, displayOrder: body.displayOrder === undefined ? undefined : Number(body.displayOrder), visible: typeof body.visible === "boolean" ? body.visible : undefined, published: typeof body.published === "boolean" ? body.published : undefined }; }
  private ruleInput(body: Record<string, unknown>, type: "fee" | "tax") { const startsAt = new Date(String(body.startsAt ?? new Date().toISOString())); const endsAt = body.endsAt ? new Date(String(body.endsAt)) : undefined; const kind = body.kind === "PERCENT" || body.kind === "FIXED" ? body.kind : null; const amountMinor = body.amountMinor === undefined ? undefined : Number(body.amountMinor); const rateBasisPoints = body.rateBasisPoints === undefined ? undefined : Number(body.rateBasisPoints); if (typeof body.name !== "string" || !kind || Number.isNaN(startsAt.getTime()) || endsAt && Number.isNaN(endsAt.getTime()) || endsAt && endsAt <= startsAt || kind === "FIXED" && (!Number.isInteger(amountMinor) || (amountMinor ?? 0) < 0) || kind === "PERCENT" && (!Number.isInteger(rateBasisPoints) || (rateBasisPoints ?? -1) < 0 || (rateBasisPoints ?? 10001) > 10000)) throw new BadRequestException(`Invalid ${type} rule.`); return { name: body.name.trim(), kind, amountMinor, rateBasisPoints, applicability: typeof body.applicability === "string" ? body.applicability : type === "fee" ? "ALL" : "SUBTOTAL_AFTER_DISCOUNT", startsAt, endsAt, priority: body.priority === undefined ? 0 : Number(body.priority), active: body.active === true }; }
}
