import { Controller, Get, Inject, Post, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { OrderAuthService } from '../orders/order-auth.service';
import { SupportService } from './support.service';
interface SupportRequest { headers: { authorization?: string }; body: unknown; }
@ApiTags('support')
@ApiBearerAuth()
@Controller({ path: 'support/tickets', scope: Scope.REQUEST })
export class SupportController {
  @Inject(OrderAuthService) private readonly auth!: OrderAuthService;
  @Inject(SupportService) private readonly support!: SupportService;
  @Inject(REQUEST) private readonly request!: SupportRequest;
  @Get() list() { return this.auth.requireCustomer(this.request.headers.authorization).then((customer) => this.support.list(customer.id)); }
  @Post() create() { return this.auth.requireCustomer(this.request.headers.authorization).then((customer) => this.support.create(customer.id, this.request.body)); }
}
