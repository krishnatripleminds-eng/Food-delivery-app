import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires value imports.
import { FirebaseTokenService } from "../auth/firebase-token.service";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires value imports.
import { UserRepository } from "../auth/user-repository";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires value imports.
import { PaymentRepository } from "./payment.repository";

@Injectable()
export class AdminSettlementService {
  constructor(
    private readonly tokens: FirebaseTokenService,
    private readonly users: UserRepository,
    private readonly payments: PaymentRepository,
  ) {}

  async overview(authorization: string | undefined, query: Record<string, string | undefined>) {
    const user = await this.authorize(authorization);
    const now = new Date();
    const fromDefault = new Date(now);
    fromDefault.setUTCHours(0, 0, 0, 0);
    const from = this.date(query.from, fromDefault, "from");
    const to = this.date(query.to, now, "to");
    if (from >= to)
      throw new BadRequestException("The settlement analysis period must have a valid range.");
    const page = this.integer(query.page, 1, 1, 10000, "page");
    const pageSize = this.integer(query.pageSize, 20, 1, 100, "pageSize");
    const restaurantId = query.restaurantId?.trim() || undefined;
    if (
      restaurantId &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        restaurantId,
      )
    ) {
      throw new BadRequestException("restaurantId must be a valid UUID.");
    }
    return this.payments.adminSettlementReadiness({ from, to, page, pageSize, restaurantId });
  }

  async recordCodCollection(authorization: string | undefined, orderId: string, body: Record<string, unknown>) {
    const user = await this.authorize(authorization);
    const amountMinor = Number(body.amountMinor);
    if (!Number.isInteger(amountMinor) || amountMinor < 0) throw new BadRequestException("amountMinor must be a non-negative integer.");
    const currency = String(body.currency ?? "INR").toUpperCase();
    const evidenceType = String(body.evidenceType ?? "DELIVERY_CONFIRMATION").trim();
    if (!evidenceType) throw new BadRequestException("evidenceType is required.");
    return this.payments.recordCodCollection({ orderId, amountMinor, currency, evidenceType, evidenceReference: body.evidenceReference ? String(body.evidenceReference) : undefined, notes: body.notes ? String(body.notes) : undefined, actorUserId: user.id });
  }

  async batches(authorization: string | undefined, query: Record<string, string | undefined>) {
    await this.authorize(authorization);
    const page = this.integer(query.page, 1, 1, 10000, "page");
    const pageSize = this.integer(query.pageSize, 20, 1, 100, "pageSize");
    const restaurantId = query.restaurantId?.trim() || undefined;
    if (restaurantId && !this.uuid(restaurantId)) throw new BadRequestException("restaurantId must be a valid UUID.");
    const status = query.status?.trim() || undefined;
    if (status && !["DRAFT", "APPROVED", "PAID", "VOID"].includes(status)) throw new BadRequestException("Invalid settlement batch status.");
    return this.payments.listSettlementBatches({ restaurantId, status, page, pageSize });
  }

  async createBatch(authorization: string | undefined, body: Record<string, unknown>) {
    const user = await this.authorize(authorization);
    const restaurantId = String(body.restaurantId ?? "").trim();
    if (!this.uuid(restaurantId)) throw new BadRequestException("restaurantId must be a valid UUID.");
    const from = this.date(String(body.from ?? ""), new Date(0), "from");
    const to = this.date(String(body.to ?? ""), new Date(), "to");
    if (from >= to) throw new BadRequestException("The settlement period must have a valid range.");
    return this.payments.createSettlementBatch({ restaurantId, from, to, actorUserId: user.id });
  }

  async approveBatch(authorization: string | undefined, batchId: string, body: Record<string, unknown>) {
    const user = await this.authorize(authorization);
    if (!this.uuid(batchId)) throw new BadRequestException("batchId must be a valid UUID.");
    const reason = String(body.reason ?? "").trim();
    if (reason.length < 5 || reason.length > 240) throw new BadRequestException("Provide an approval reason between 5 and 240 characters.");
    return this.payments.approveSettlementBatch(batchId, user.id, reason);
  }

  async markPaid(authorization: string | undefined, batchId: string, body: Record<string, unknown>) {
    const user = await this.authorize(authorization);
    if (!this.uuid(batchId)) throw new BadRequestException("batchId must be a valid UUID.");
    const reference = String(body.externalPayoutReference ?? "").trim();
    const reason = String(body.reason ?? "").trim();
    if (reason.length < 5 || reason.length > 240) throw new BadRequestException("Provide a payout-evidence note between 5 and 240 characters.");
    return this.payments.markSettlementPaid(batchId, user.id, reference, reason);
  }

  private async authorize(authorization: string | undefined) {
    const principal = await this.tokens.verify(authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status !== "ACTIVE") throw new UnauthorizedException("This account is not active.");
    if (user.role !== "ADMIN") throw new ForbiddenException("Platform Admin access is required.");
    return user;
  }

  private uuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }

  private date(value: string | undefined, fallback: Date, label: string) {
    if (!value) return fallback;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw new BadRequestException(`Invalid ${label} date.`);
    return date;
  }

  private integer(
    value: string | undefined,
    fallback: number,
    min: number,
    max: number,
    label: string,
  ) {
    if (!value) return fallback;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
      throw new BadRequestException(`${label} must be an integer between ${min} and ${max}.`);
    }
    return parsed;
  }
}
