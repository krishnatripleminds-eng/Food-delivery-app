import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AuthModule } from "../auth/auth.module";
import { AddressController } from "./address.controller";
import { AddressService } from "./address.service";

@Module({
  imports: [AuthModule],
  controllers: [AddressController],
  providers: [
    {
      inject: [ConfigService],
      provide: AddressService,
      useFactory: (config: ConfigService) => new AddressService(config),
    },
  ],
})
export class AddressModule {}
