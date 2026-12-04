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

const statuses = new Set([
  "CREATED",
  "PENDING",
  "AUTHORIZED",
  "CAPTURED",
  "FAILED",
  "CANCELLED",
  "REFUNDED",
]);
const paymentMethods = new Set(["UPI", "CARD", "WALLET", "NET_BANKING", "COD"]);

@Injectable()
export class AdminFinanceService {
  constructor(
    private readonly tokens: FirebaseTokenService,
    private readonly users: UserRepository,
    private readonly payments: PaymentRepository,
  ) {}

  private async requireAdmin(authorization: string | undefined) {
    const principal = await this.tokens.verify(authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status !== "ACTIVE") throw new UnauthorizedException("This account is not active.");
    if (user.role !== "ADMIN") throw new ForbiddenException("Platform Admin access is required.");
  }

  async overview(authorization: string | undefined, query: Record<string, string | undefined>) {
    await this.requireAdmin(authorization);
    const now = new Date();
    const fromDefault = new Date(now);
    fromDefault.setUTCHours(0, 0, 0, 0);
    const from = this.date(query.from, fromDefault, "from");
    const to = this.date(query.to, now, "to");
    if (from >= to) throw new BadRequestException("The finance period must have a valid range.");
    const page = this.integer(query.page, 1, 1, 10000, "page");
    const pageSize = this.integer(query.pageSize, 20, 1, 100, "pageSize");
    const status = this.optionalEnum(query.status, statuses, "payment status");
    const paymentMethod = this.optionalEnum(query.paymentMethod, paymentMethods, "payment method");
    return this.payments.adminFinance({
      from,
      to,
      page,
      pageSize,
      status,
      paymentMethod,
      orderReference: query.orderReference?.trim() || undefined,
      restaurant: query.restaurant?.trim() || undefined,
    });
  }

  async trends(authorization: string | undefined, query: Record<string, string | undefined>) {
    await this.requireAdmin(authorization);
    const now = new Date(); const from = this.date(query.from, new Date(now.getTime() - 30 * 86400000), "from"); const to = this.date(query.to, now, "to");
    if (from >= to) throw new BadRequestException("The finance period must have a valid range.");
    return this.payments.adminFinanceTrends(from, to);
  }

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

  private optionalEnum(value: string | undefined, allowed: Set<string>, label: string) {
    if (!value) return undefined;
    const normalized = value.trim().toUpperCase();
    if (!allowed.has(normalized)) throw new BadRequestException(`Invalid ${label}.`);
    return normalized;
  }
}
