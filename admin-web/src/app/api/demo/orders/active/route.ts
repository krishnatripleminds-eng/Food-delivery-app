import { NextResponse } from "next/server";

type SharedDemoOrder = { id: string; orderNumber: string } & Record<string, unknown>;

declare global {
  // The local app server is the shared boundary for the customer, restaurant,
  // and delivery dashboards. This is intentionally demo-only state.
  // eslint-disable-next-line no-var
  var mealoraActiveDemoOrder: SharedDemoOrder | null | undefined;
}

export async function GET() {
  return NextResponse.json({ order: globalThis.mealoraActiveDemoOrder ?? null });
}

export async function PUT(request: Request) {
  const payload = (await request.json().catch(() => null)) as SharedDemoOrder | null;
  if (!payload?.id?.startsWith("demo-guest-") || !payload.orderNumber?.startsWith("DEMO-GUEST-")) {
    return NextResponse.json({ message: "Invalid demo order." }, { status: 400 });
  }
  globalThis.mealoraActiveDemoOrder = payload;
  return NextResponse.json({ order: payload });
}
