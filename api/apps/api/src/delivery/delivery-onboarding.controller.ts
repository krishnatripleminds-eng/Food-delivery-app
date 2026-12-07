import { BadRequestException, Controller, Get, Inject, NotFoundException, Patch, Post, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { FirebaseTokenService } from "../auth/firebase-token.service";
import { UserRepository } from "../auth/user-repository";

type RequestShape = { headers: { authorization?: string }; params: Record<string, string | undefined>; body: unknown };
const fields = ["fullName", "phone", "city", "vehicleType", "vehicleNumber", "licenceNumber", "emergencyContact", "bankAccountName", "bankAccountNumber", "bankIfsc", "bankName", "driverPhotoData", "panCardPhotoData", "vehicleNumberPhotoData"] as const;
const photoFields = ["driverPhotoData", "panCardPhotoData", "vehicleNumberPhotoData"] as const;
const maxPhotoDataLength = 2_500_000;

function isPhotoData(value: string) {
  return value.length <= maxPhotoDataLength && /^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\r\n]+$/.test(value);
}

@ApiTags("delivery-onboarding")
@ApiBearerAuth()
@Controller({ path: "delivery/onboarding", scope: Scope.REQUEST })
export class DeliveryOnboardingController {
  @Inject(FirebaseTokenService) private readonly tokens!: FirebaseTokenService;
  @Inject(UserRepository) private readonly users!: UserRepository;
  @Inject(REQUEST) private readonly request!: RequestShape;

  private async partner() {
    const principal = await this.tokens.verify(this.request.headers.authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.role !== "DELIVERY_PARTNER") throw new BadRequestException("Register as a Delivery Partner first.");
    return user;
  }

  @Get("me")
  async mine() {
    const user = await this.partner();
    return { user: { id: user.id, status: user.status, displayName: user.displayName, email: user.email }, application: await this.users.deliveryApplication(user.id) };
  }

  @Post("submit")
  async submit() {
    const user = await this.partner();
    const body = (this.request.body ?? {}) as Record<string, unknown>;
    const input = Object.fromEntries(fields.map((field) => [field, typeof body[field] === "string" ? body[field].trim() : ""])) as Record<string, string>;
    const required = ["fullName", "phone", "city", "vehicleType", "vehicleNumber", "licenceNumber", "emergencyContact", "bankAccountName", "bankAccountNumber", "bankIfsc", "bankName", ...photoFields];
    const payout = ["bankAccountName", "bankAccountNumber", "bankIfsc", "bankName"];
    const payoutStarted = payout.some((field) => Boolean(input[field]));
    if (required.some((field) => !input[field]) || photoFields.some((field) => !isPhotoData(input[field] ?? "")) || (input.licenceNumber ?? "").length < 5 || (input.vehicleNumber ?? "").length < 4 || (payoutStarted && payout.some((field) => !input[field]))) {
      throw new BadRequestException("Complete your driver, vehicle, payout, and KYC document details. Photos must be clear JPG, PNG, or WebP images under 2 MB each.");
    }
    for (const field of payout) input[field] ??= "";
    return this.users.submitDeliveryApplication(user.id, input);
  }
}

@ApiTags("admin-delivery-onboarding")
@ApiBearerAuth()
@Controller({ path: "admin/delivery-partners", scope: Scope.REQUEST })
export class AdminDeliveryOnboardingController {
  @Inject(FirebaseTokenService) private readonly tokens!: FirebaseTokenService;
  @Inject(UserRepository) private readonly users!: UserRepository;
  @Inject(REQUEST) private readonly request!: RequestShape;

  private async admin() {
    const principal = await this.tokens.verify(this.request.headers.authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.role !== "ADMIN" || user.status !== "ACTIVE") throw new BadRequestException("Platform Admin access is required.");
    return user;
  }

  @Get()
  async list() { await this.admin(); return this.users.listDeliveryApplications(); }

  @Patch(":id/approval")
  async review() {
    const admin = await this.admin();
    const id = this.request.params.id;
    const body = (this.request.body ?? {}) as { decision?: unknown; rejectionReason?: unknown };
    const decision = body.decision === "APPROVED" || body.decision === "REJECTED" || body.decision === "SUSPENDED" ? body.decision : null;
    if (!id || !decision) throw new BadRequestException("A valid decision is required.");
    const reason = typeof body.rejectionReason === "string" ? body.rejectionReason.trim() || null : null;
    if (decision !== "APPROVED" && !reason) throw new BadRequestException("Give a reason when rejecting or suspending an application.");
    const application = await this.users.reviewDeliveryApplication(id, decision, admin.id, reason);
    if (!application) throw new NotFoundException("Delivery partner application not found.");
    return application;
  }
}
