import { ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import type { ApplicationIdentity } from "../auth/auth.types";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { FirebaseTokenService } from "../auth/firebase-token.service";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { UserRepository } from "../auth/user-repository";

@Injectable()
export class PartnerAuthService {
  constructor(
    private readonly tokens: FirebaseTokenService,
    private readonly users: UserRepository,
  ) {}

  async requirePartner(authorization: string | undefined): Promise<ApplicationIdentity> {
    const principal = await this.tokens.verify(authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status !== "ACTIVE") {
      throw new UnauthorizedException("This account is not active.");
    }
    if (user.role !== "MERCHANT") {
      throw new ForbiddenException("Restaurant Partner access requires the MERCHANT role.");
    }
    return user;
  }
}
