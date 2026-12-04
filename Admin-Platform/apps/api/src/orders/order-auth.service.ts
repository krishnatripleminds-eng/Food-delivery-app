import { ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import type { ApplicationIdentity } from "../auth/auth.types";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { FirebaseTokenService } from "../auth/firebase-token.service";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { UserRepository } from "../auth/user-repository";

@Injectable()
export class OrderAuthService {
  constructor(
    private readonly tokens: FirebaseTokenService,
    private readonly users: UserRepository,
  ) {}

  async requireCustomer(authorization: string | undefined) {
    return this.requireRole(authorization, "CUSTOMER", "Customer access is required.");
  }

  async requirePartner(authorization: string | undefined) {
    return this.requireRole(authorization, "MERCHANT", "Restaurant Partner access is required.");
  }

  async requireAdmin(authorization: string | undefined) {
    return this.requireRole(authorization, "ADMIN", "Platform Admin access is required.");
  }

  private async requireRole(
    authorization: string | undefined,
    role: ApplicationIdentity["role"],
    message: string,
  ) {
    const principal = await this.tokens.verify(authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status !== "ACTIVE") throw new UnauthorizedException("This account is not active.");
    if (user.role !== role) throw new ForbiddenException(message);
    return user;
  }
}
