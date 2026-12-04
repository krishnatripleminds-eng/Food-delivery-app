import { MerchantDetailPage } from "@/features/merchant/merchant-detail-page";
import { parseMerchantMenuQuery } from "@/features/merchant/merchant-menu-state";

interface MerchantDetailRouteProps {
  params: Promise<{ merchantId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function MerchantDetailRoute({
  params,
  searchParams,
}: MerchantDetailRouteProps) {
  const { merchantId } = await params;
  const initialQuery = parseMerchantMenuQuery(await searchParams);
  return <MerchantDetailPage initialQuery={initialQuery} merchantId={merchantId} />;
}
