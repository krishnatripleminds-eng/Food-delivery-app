import { orderStatusDefinitions } from "@/services/mock-order-service";
import type { OrderStatus } from "@/types/order";

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`order-status order-status--${status.toLocaleLowerCase()}`}>
      {orderStatusDefinitions[status].label}
    </span>
  );
}
