import { Controller, Get, Inject, Post, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { PaymentService } from "./payment.service";
import { PaymentAuthService } from "./payment-auth.service";

interface PaymentRequest {
  headers: { authorization?: string; "x-payment-signature"?: string };
  params: Record<string, string | undefined>;
  body: unknown;
}

@ApiTags("payments")
@Controller({ path: "payments", scope: Scope.REQUEST })
export class PaymentController {
  @Inject(PaymentAuthService) private readonly auth!: PaymentAuthService;
  @Inject(PaymentService) private readonly payments!: PaymentService;
  @Inject(REQUEST) private readonly request!: PaymentRequest;

  private orderId() {
    const orderId = this.request.params.orderId;
    if (!orderId) throw new Error("orderId is required.");
    return orderId;
  }

  @Get("methods")
  methods() {
    return this.payments.methods();
  }

  @ApiBearerAuth()
  @Post("orders/:orderId/initiate")
  async initiate() {
    const customer = await this.auth.requireCustomer(this.request.headers.authorization);
    return this.payments.initiate(customer.id, this.orderId(), this.request.body);
  }

  @ApiBearerAuth()
  @Get("orders/:orderId")
  async detail() {
    const customer = await this.auth.requireCustomer(this.request.headers.authorization);
    return this.payments.customerPayment(customer.id, this.orderId());
  }

  @Post("webhooks/:provider")
  webhook() {
    const provider = this.request.params.provider;
    if (!provider) throw new Error("provider is required.");
    return this.payments.webhook(
      provider,
      this.request.headers["x-payment-signature"],
      this.request.body,
    );
  }
}
