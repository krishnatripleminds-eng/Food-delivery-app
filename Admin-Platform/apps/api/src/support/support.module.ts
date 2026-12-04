import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { OrderModule } from '../orders/order.module';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';
@Module({ imports: [AuthModule, OrderModule], controllers: [SupportController], providers: [{ inject: [ConfigService], provide: SupportService, useFactory: (config: ConfigService) => new SupportService(config) }] })
export class SupportModule {}
