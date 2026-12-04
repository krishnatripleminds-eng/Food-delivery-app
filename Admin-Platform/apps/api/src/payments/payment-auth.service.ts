import { ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { FirebaseTokenService } from "../auth/firebase-token.service";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { UserRepository } from "../auth/user-repository";

@Injectable()
export class PaymentAuthService {
  constructor(
    private readonly tokens: FirebaseTokenService,
    private readonly users: UserRepository,
  ) {}

  async requireCustomer(authorization: string | undefined) {
    const principal = await this.tokens.verify(authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status !== "ACTIVE") throw new UnauthorizedException("This account is not active.");
    if (user.role !== "CUSTOMER") throw new ForbiddenException("Customer access is required.");
    return user;
  }
}
