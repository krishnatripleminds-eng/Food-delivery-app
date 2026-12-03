import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CustomerOrder } from './restaurant-api';

export type MealoraNotification = {
  id: string;
  orderId: string;
  orderNumber: string;
  merchantName: string;
  status: string;
  title: string;
  copy: string;
  createdAt: string;
  read: boolean;
};

const snapshotKey = (userId: string) => `mealora.notification.order-status:${userId}`;
const eventsKey = (userId: string) => `mealora.notifications:${userId}`;

const statusCopy: Record<string, [string, string]> = {
  PENDING: ['Order received', 'Your order is waiting for confirmation'],
  PLACED: ['Order received', 'Your order has been sent to the restaurant'],
  CONFIRMED: ['Order confirmed', 'The restaurant confirmed your order'],
  ACCEPTED: ['Order confirmed', 'The restaurant accepted your order'],
  PREPARING: ['Your food is being prepared', 'The kitchen has started preparing your order'],
  READY_FOR_PICKUP: ['Order ready for pickup', 'Your food is ready for the delivery partner'],
  ASSIGNED: ['Delivery partner assigned', 'A delivery partner is heading to the restaurant'],
  PICKED_UP: ['Order picked up', 'Your order has left the restaurant'],
  OUT_FOR_DELIVERY: ['Order on the way', 'Your food is on its way to you'],
  DELIVERED: ['Order delivered', 'Your order has been delivered'],
  CANCELLED: ['Order cancelled', 'This order was cancelled'],
  REJECTED: ['Order not accepted', 'The restaurant could not accept this order'],
};

function describe(order: CustomerOrder) {
  const status = order.status.toUpperCase();
  const [title, detail] = statusCopy[status] ?? ['Order updated', `Your order status changed to ${status.replaceAll('_', ' ').toLowerCase()}`];
  return { title, copy: `${detail} · ${order.merchant.name}` };
}

export async function loadNotifications(userId: string) {
  const raw = await AsyncStorage.getItem(eventsKey(userId)).catch(() => null);
  if (!raw) return [] as MealoraNotification[];
  try { return JSON.parse(raw) as MealoraNotification[]; } catch { return [] as MealoraNotification[]; }
}

export async function syncOrderNotifications(userId: string, orders: CustomerOrder[]) {
  const [snapshotRaw, existing] = await Promise.all([
    AsyncStorage.getItem(snapshotKey(userId)).catch(() => null),
    loadNotifications(userId),
  ]);
  let previous: Record<string, string> = {};
  try { previous = snapshotRaw ? JSON.parse(snapshotRaw) as Record<string, string> : {}; } catch { previous = {}; }
  const hasBaseline = snapshotRaw !== null;
  const createdAt = new Date().toISOString();
  const changes = hasBaseline ? orders.flatMap((order) => {
    const status = order.status.toUpperCase();
    if (previous[order.id] === status) return [];
    const description = describe(order);
    return [{
      id: `${order.id}:${status}:${createdAt}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      merchantName: order.merchant.name,
      status,
      title: description.title,
      copy: description.copy,
      createdAt,
      read: false,
    } satisfies MealoraNotification];
  }) : [];
  const snapshot = Object.fromEntries(orders.map((order) => [order.id, order.status.toUpperCase()]));
  const next = [...changes, ...existing].slice(0, 50);
  await Promise.all([
    AsyncStorage.setItem(snapshotKey(userId), JSON.stringify(snapshot)),
    AsyncStorage.setItem(eventsKey(userId), JSON.stringify(next)),
  ]);
  return next;
}

export async function markNotificationsRead(userId: string) {
  const notifications = await loadNotifications(userId);
  if (!notifications.some((item) => !item.read)) return notifications;
  const next = notifications.map((item) => ({ ...item, read: true }));
  await AsyncStorage.setItem(eventsKey(userId), JSON.stringify(next));
  return next;
}
