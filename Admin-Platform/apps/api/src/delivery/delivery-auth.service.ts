import { ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { FirebaseTokenService } from "../auth/firebase-token.service";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { UserRepository } from "../auth/user-repository";

@Injectable()
export class DeliveryAuthService {
  constructor(
    private readonly tokens: FirebaseTokenService,
    private readonly users: UserRepository,
  ) {}

  async requireDeliveryPartner(authorization: string | undefined) {
    const principal = await this.tokens.verify(authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status !== "ACTIVE") throw new UnauthorizedException("This account is not active.");
    if (user.role !== "DELIVERY_PARTNER") {
      throw new ForbiddenException("Delivery Partner access is required.");
    }
    return user;
  }

  async requireMerchant(authorization: string | undefined) {
    return this.requireRole(authorization, "MERCHANT", "Restaurant Partner access is required.");
  }

  async requireAdmin(authorization: string | undefined) {
    return this.requireRole(authorization, "ADMIN", "Platform Admin access is required.");
  }

  private async requireRole(
    authorization: string | undefined,
    role: "MERCHANT" | "ADMIN",
    message: string,
  ) {
    const principal = await this.tokens.verify(authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status !== "ACTIVE") throw new UnauthorizedException("This account is not active.");
    if (user.role !== role) throw new ForbiddenException(message);
    return user;
  }
}
