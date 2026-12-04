import { Controller, Get } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
// Nest resolves the readiness class at runtime for constructor injection.
// biome-ignore lint/style/useImportType: runtime dependency injection metadata
import { type ReadinessReport, ReadinessService } from "./readiness.service";

class HealthResponse {
  status!: "ok";
  service!: string;
  timestamp!: string;
}

@ApiTags("health")
@Controller("health")
export class HealthController {
  constructor(private readonly readiness: ReadinessService) {}

  @Get()
  @ApiOperation({ summary: "Check whether the API process is available" })
  @ApiOkResponse({ type: HealthResponse })
  check(): HealthResponse {
    return {
      status: "ok",
      service: "food-delivery-api",
      timestamp: new Date().toISOString(),
    };
  }

  @Get("ready")
  @ApiOperation({ summary: "Check infrastructure dependency readiness" })
  @ApiOkResponse({ type: Object })
  async ready(): Promise<ReadinessReport> {
    return this.readiness.check();
  }
}
