import type { OrderTimelineEvent } from "@/types/order";

export function StatusTimeline({
  events,
  compact = false,
}: {
  events: OrderTimelineEvent[];
  compact?: boolean;
}) {
  return (
    <ol
      aria-label="Order status timeline"
      className={compact ? "order-timeline order-timeline--compact" : "order-timeline"}
    >
      {events.map((event) => (
        <li
          aria-current={event.state === "CURRENT" ? "step" : undefined}
          className={`order-timeline__item order-timeline__item--${event.state.toLocaleLowerCase()}`}
          key={event.status}
        >
          <span aria-hidden="true" className="order-timeline__marker">
            {event.state === "COMPLETE" ? "✓" : event.state === "CURRENT" ? "●" : ""}
          </span>
          <div>
            <strong>{event.label}</strong>
            {!compact || event.state === "CURRENT" ? <p>{event.description}</p> : null}
            {event.timestamp ? <time>{event.timestamp}</time> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
