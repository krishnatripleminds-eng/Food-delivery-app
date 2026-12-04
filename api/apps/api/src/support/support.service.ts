import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { z } from 'zod';
import type { Environment } from '../config/environment';

const ticketInput = z.object({ category: z.enum(['ORDER_DELAY', 'MISSING_ITEM', 'INCORRECT_ORDER', 'PAYMENT_REFUND', 'CANCELLATION', 'ACCOUNT', 'OTHER']), description: z.string().trim().min(5).max(2000), orderId: z.string().trim().min(1).max(100).optional().nullable() });

@Injectable()
export class SupportService {
  private readonly pool: Pool;
  constructor(config: ConfigService) { this.pool = new Pool({ connectionString: (config as unknown as ConfigService<Environment, true>).getOrThrow('DATABASE_URL', { infer: true }) }); }
  async list(customerId: string) { const result = await this.pool.query(`SELECT "id","reference","category","description","status","orderId","createdAt","updatedAt" FROM "SupportTicket" WHERE "customerId"=$1 ORDER BY "createdAt" DESC`, [customerId]); return result.rows; }
  async create(customerId: string, value: unknown) { const parsed = ticketInput.safeParse(value); if (!parsed.success) throw new BadRequestException('Choose a valid issue category and add a description.'); let orderId: string | null = null; if (parsed.data.orderId) { const order = await this.pool.query(`SELECT "id" FROM "Order" WHERE "customerId"=$1 AND ("id"::text=$2 OR "orderNumber"=$2) LIMIT 1`, [customerId, parsed.data.orderId]); if (!order.rowCount) throw new NotFoundException('Order not found for this customer.'); orderId = String(order.rows[0].id); } const id = randomUUID(); const reference = `MLR-${new Date().getFullYear()}-${id.slice(0, 8).toUpperCase()}`; const result = await this.pool.query(`INSERT INTO "SupportTicket" ("id","reference","customerId","orderId","category","description","status","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,'OPEN',NOW()) RETURNING "id","reference","category","description","status","orderId","createdAt","updatedAt"`, [id, reference, customerId, orderId, parsed.data.category, parsed.data.description]); return result.rows[0]; }
}
