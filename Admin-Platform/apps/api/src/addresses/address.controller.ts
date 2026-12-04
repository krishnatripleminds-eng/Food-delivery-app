import { Controller, Delete, Get, Inject, Patch, Post, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiTags } from "@nestjs/swagger";
import { FirebaseTokenService } from "../auth/firebase-token.service";
import { UserRepository } from "../auth/user-repository";
import { type AddressInput, AddressService } from "./address.service";

@ApiTags("addresses")
@Controller({ path: "addresses", scope: Scope.REQUEST })
export class AddressController {
  @Inject(FirebaseTokenService) private readonly tokens!: FirebaseTokenService;
  @Inject(UserRepository) private readonly users!: UserRepository;
  @Inject(AddressService) private readonly addresses!: AddressService;
  @Inject(REQUEST)
  private readonly request!: {
    headers: { authorization?: string };
    params: Record<string, string | undefined>;
    body: unknown;
  };

  private async userId() {
    const principal = await this.tokens.verify(this.request.headers.authorization);
    return (await this.users.upsertFromPrincipal(principal)).id;
  }

  @Get()
  async list() {
    return this.addresses.list(await this.userId());
  }

  @Post()
  async create() {
    return this.addresses.create(await this.userId(), this.request.body as AddressInput);
  }

  @Patch(":id")
  async update() {
    const id = this.request.params.id;
    if (!id) throw new Error("Address id is required");
    return this.addresses.update(
      await this.userId(),
      id,
      this.request.body as Partial<AddressInput>,
    );
  }

  @Delete(":id")
  async remove() {
    const id = this.request.params.id;
    if (!id) throw new Error("Address id is required");
    return this.addresses.remove(await this.userId(), id);
  }

  @Post(":id/default")
  async setDefault() {
    const id = this.request.params.id;
    if (!id) throw new Error("Address id is required");
    return this.addresses.setDefault(await this.userId(), id);
  }
}
