import {
  Controller,
  ForbiddenException,
  Get,
  Inject,
  Post,
  Scope,
  UnauthorizedException,
} from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { FirebaseTokenService } from "./firebase-token.service";
import { UserRepository } from "./user-repository";

@ApiTags("auth")
@Controller({ path: "auth", scope: Scope.REQUEST })
export class AuthController {
  @Inject(FirebaseTokenService) private readonly tokens!: FirebaseTokenService;
  @Inject(UserRepository) private readonly users!: UserRepository;
  @Inject(REQUEST) private readonly request!: { headers: { authorization?: string } };

  @Get("me")
  @ApiOperation({ summary: "Resolve the authenticated application identity" })
  async me() {
    const authorization = this.request.headers.authorization;
    if (!authorization) return { authenticated: false, user: null };
    const principal = await this.tokens.verify(authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status === "SUSPENDED" || user.status === "DISABLED") {
      throw new UnauthorizedException("This account is not active.");
    }
    return { authenticated: true, user };
  }

  @Post("partner/register")
  async registerPartner() {
    const authorization = this.request.headers.authorization;
    const principal = await this.tokens.verify(authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status !== "ACTIVE") throw new UnauthorizedException("This account is not active.");
    if (user.role !== "CUSTOMER" && user.role !== "MERCHANT") {
      throw new ForbiddenException("This account cannot register as a Restaurant Partner.");
    }
    const partner = await this.users.registerMerchantRole(user.id);
    if (!partner) throw new ForbiddenException("Restaurant Partner registration is unavailable.");
    return { registered: true, user: partner };
  }

  @Post("delivery/register")
  async registerDeliveryPartner() {
    const authorization = this.request.headers.authorization;
    const principal = await this.tokens.verify(authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    const existingPartnerMayContinue =
      user.role === "DELIVERY_PARTNER" && user.status === "PENDING";
    if (user.status !== "ACTIVE" && !existingPartnerMayContinue) {
      throw new UnauthorizedException("This account is not active.");
    }
    if (user.role !== "CUSTOMER" && user.role !== "DELIVERY_PARTNER") {
      throw new ForbiddenException("This account cannot register as a Delivery Partner.");
    }
    const deliveryPartner = await this.users.registerDeliveryPartnerRole(user.id);
    if (!deliveryPartner) throw new ForbiddenException("Delivery Partner registration is unavailable.");
    return { registered: true, user: deliveryPartner };
  }
}
