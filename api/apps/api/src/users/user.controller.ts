import { BadRequestException, Controller, Get, Inject, Patch, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiTags } from "@nestjs/swagger";
import { FirebaseTokenService } from "../auth/firebase-token.service";
import { UserRepository } from "../auth/user-repository";

@ApiTags("users")
@Controller({ path: "users", scope: Scope.REQUEST })
export class UserController {
  @Inject(FirebaseTokenService) private readonly tokens!: FirebaseTokenService;
  @Inject(UserRepository) private readonly users!: UserRepository;
  @Inject(REQUEST)
  private readonly request!: { headers: { authorization?: string }; body: unknown };

  private async identity() {
    const principal = await this.tokens.verify(this.request.headers.authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status !== "ACTIVE") throw new BadRequestException("This account is not active.");
    return user;
  }

  @Get("me")
  async me() {
    return this.identity();
  }

  @Patch("me")
  async update() {
    const body = (this.request.body ?? {}) as {
      displayName?: unknown;
      email?: unknown;
      phone?: unknown;
    };
    const user = await this.identity();
    if (body.email !== undefined || body.phone !== undefined) {
      throw new BadRequestException(
        "Email and phone changes require verification through the connected sign-in provider.",
      );
    }
    if (body.displayName !== undefined && typeof body.displayName !== "string") {
      throw new BadRequestException("Full name must be text.");
    }
    const displayName = body.displayName?.trim() ?? user.displayName;
    if (displayName && displayName.length > 120) {
      throw new BadRequestException("Full name must be 120 characters or fewer.");
    }
    return this.users.updateDisplayName(user.id, displayName || null);
  }

  @Get("me/preferences")
  async preferences() {
    const user = await this.identity();
    return {
      foodPreference: user.foodPreference,
      foodInterests: user.foodInterests,
      preferencesCompleted: user.preferencesCompleted,
    };
  }

  @Patch("me/preferences")
  async updatePreferences() {
    const body = (this.request.body ?? {}) as {
      foodPreference?: unknown;
      foodInterests?: unknown;
    };
    const user = await this.identity();
    const preference = body.foodPreference;
    if (
      preference !== null &&
      preference !== "VEG" &&
      preference !== "NON_VEG" &&
      preference !== "BOTH"
    ) {
      throw new BadRequestException("Choose Veg, Non-Veg, or Both / No Preference.");
    }
    if (
      !Array.isArray(body.foodInterests) ||
      body.foodInterests.some((interest) => typeof interest !== "string") ||
      body.foodInterests.length > 20
    ) {
      throw new BadRequestException("Food interests must be a list of up to 20 categories.");
    }
    const interests = [
      ...new Set(body.foodInterests.map((interest) => interest.trim()).filter(Boolean)),
    ];
    return this.users.updatePreferences(user.id, preference as string | null, interests);
  }
}
