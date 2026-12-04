"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useUiStore } from "@/state/ui-store";
import { useAuthSession } from "@/state/auth-session";
import styles from "./operations-foundation.module.css";

export type OperationsRole = "partner" | "worker" | "delivery" | "admin";

const portalLabels: Record<OperationsRole, string> = {
  partner: "Restaurant Partner",
  worker: "Worker",
  delivery: "Delivery Partner",
  admin: "Platform Admin",
};

type NavItem = { label: string; href: string; icon?: React.ReactNode; badge?: string; children?: NavItem[] };
type RoleConfig = {
  eyebrow: string;
  title: string;
  description: string;
  status: string;
  nav: NavItem[];
  metrics: Array<{ label: string; value: string; detail: string }>;
  queueTitle: string;
  queue: Array<{
    label: string;
    meta: string;
    status: string;
    tone: "live" | "pending" | "neutral";
  }>;
};

const navIcons = {
  overview: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  ),
  onboarding: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  ),
  profile: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  ),
  locations: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  ),
  menu: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="6" x2="20" y2="6" />
      <line x1="4" y1="18" x2="20" y2="18" />
    </svg>
  ),
  categories: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2L2 7l10 5 10-5-10-5z" />
      <path d="M2 17l10 5 10-5" />
      <path d="M2 12l10 5 10-5" />
    </svg>
  ),
  items: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2L2 7l10 5 10-5-10-5z" />
      <path d="M2 17l10 5 10-5" />
      <path d="M2 12l10 5 10-5" />
    </svg>
  ),
  orders: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
      <line x1="3" y1="6" x2="21" y2="6" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  ),
  reviews: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" />
    </svg>
  ),
  offers: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2L2 7l10 5 10-5-10-5z" />
      <path d="M2 17l10 5 10-5" />
      <path d="M2 12l10 5 10-5" />
    </svg>
  ),
  staff: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  sales: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  ),
  earnings: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="1" x2="12" y2="23" />
      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </svg>
  ),
  documents: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
      <polyline points="10 9 9 9 8 9" />
    </svg>
  ),
  compliance: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  ),
  settings: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0-.33-1.82 1.65 1.65 0 0 0-1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1-1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0-2.83l-.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82.33l.06.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V15a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09a1.65 1.65 0 0 1-1-1.51z" />
    </svg>
  ),
  today: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  tasks: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  ),
  requests: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  ),
  active: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10" />
      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
    </svg>
  ),
  history: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  approvals: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  ),
  configuration: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0-.33-1.82 1.65 1.65 0 0 0-1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1-1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0-2.83l-.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82.33l.06.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V15a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09a1.65 1.65 0 0 1-1-1.51z" />
    </svg>
  ),
  "service-zones": (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  ),
  fees: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="1" x2="12" y2="23" />
      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </svg>
  ),
  finance: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="1" x2="12" y2="23" />
      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </svg>
  ),
  management: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20v-1.5a5.5 5.5 0 0 1 11 0V20M16 5.3a3.2 3.2 0 0 1 0 6.2M17 14a5 5 0 0 1 4 4.9V20" />
    </svg>
  ),
  restaurant: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-7h6v7M9 9h.01M15 9h.01" />
    </svg>
  ),
  delivery: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 7h12v10H2zM14 10h4l4 4v3h-8z" />
      <circle cx="6" cy="19" r="2" />
      <circle cx="18" cy="19" r="2" />
      <path d="M7 7l2-3h4" />
    </svg>
  ),
  audit: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 4H5a2 2 0 0 0-2 2v14h18V6a2 2 0 0 0-2-2h-3M8 3h8v4H8z" />
      <path d="m8 14 2.2 2.2L15.5 11M8 10h1" />
    </svg>
  ),
  integrations: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="6" cy="6" r="3" />
      <circle cx="18" cy="18" r="3" />
      <path d="M8.2 8.2 15.8 15.8M14 5h5v5M5 14v5h5" />
    </svg>
  ),
  "platform-health": (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12h4l2.2-6 4.1 12 2.1-6H21" />
      <path d="M12 22a10 10 0 1 0-10-10" />
    </svg>
  ),
  taxes: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2z" />
      <path d="M12 6v6l4 2" />
    </svg>
  ),
};

function getNavIcon(label: string) {
  const key = label.toLowerCase().replace(/\s+/g, "-").replace("/", "-");
  return navIcons[key as keyof typeof navIcons] ?? navIcons.overview;
}

const configs: Record<OperationsRole, RoleConfig> = {
  partner: {
    eyebrow: "RESTAURANT PARTNER",
    title: "Restaurant Operations",
    description: "Manage your restaurant, orders, menu, and business performance.",
    status: "LIVE",
    nav: [
      { label: "Overview", href: "/partner", icon: getNavIcon("overview") },
      { label: "Onboarding", href: "/partner/onboarding", icon: getNavIcon("onboarding") },
      {
        label: "Delivery dashboard",
        href: "/partner/delivery",
        icon: getNavIcon("active"),
      },
      {
        label: "Restaurant",
        href: "#restaurant",
        icon: getNavIcon("restaurant"),
        children: [
          { label: "Profile", href: "/partner/profile", icon: getNavIcon("profile") },
          { label: "Locations", href: "/partner/locations", icon: getNavIcon("locations") },
          { label: "Service Zones", href: "/partner/service-zones", icon: getNavIcon("service-zones") },
        ]
      },
      {
        label: "Menu",
        href: "#menu",
        icon: getNavIcon("menu"),
        children: [
          { label: "Create Menu", href: "/partner/menu", icon: getNavIcon("menu") },
          { label: "Catalog", href: "/partner/catalog", icon: getNavIcon("menu") },
        ]
      },
      { label: "Orders", href: "/partner/orders", icon: getNavIcon("orders") },
      { label: "Reviews", href: "/partner/reviews", icon: getNavIcon("reviews") },
      {
        label: "Marketing",
        href: "#marketing",
        icon: getNavIcon("offers"),
        children: [
          { label: "Offers", href: "/partner/offers", icon: getNavIcon("offers") },
        ]
      },
      {
        label: "Team",
        href: "#team",
        icon: getNavIcon("staff"),
        children: [
          { label: "Staff", href: "/partner/staff", icon: getNavIcon("staff") },
        ]
      },
      {
        label: "Finance",
        href: "#finance",
        icon: getNavIcon("earnings"),
        children: [
          { label: "Sales", href: "/partner/sales", icon: getNavIcon("sales") },
          { label: "Earnings", href: "/partner/earnings", icon: getNavIcon("earnings") },
        ]
      },
      {
        label: "Compliance",
        href: "#compliance",
        icon: getNavIcon("compliance"),
        children: [
          { label: "Documents", href: "/partner/documents", icon: getNavIcon("documents") },
          { label: "Compliance", href: "/partner/compliance", icon: getNavIcon("compliance") },
        ]
      },
      { label: "Settings", href: "/partner/settings", icon: getNavIcon("settings") },
    ],
    metrics: [
      { label: "Orders Today", value: "—", detail: "Live data when available" },
      { label: "Active Items", value: "—", detail: "From menu" },
      { label: "Pending Payout", value: "—", detail: "From earnings" },
    ],
    queueTitle: "Needs Attention",
    queue: [
      { label: "New orders awaiting acceptance", meta: "Order queue", status: "0", tone: "live" },
      { label: "Unavailable menu items", meta: "Menu health", status: "0", tone: "pending" },
      { label: "Compliance documents pending", meta: "Compliance", status: "0", tone: "neutral" },
    ],
  },
  worker: {
    eyebrow: "WORKER",
    title: "Task Workspace",
    description: "Your focused task and order workspace.",
    status: "ACTIVE",
    nav: [
      { label: "Today", href: "/worker", icon: getNavIcon("today") },
      { label: "Orders", href: "/worker/orders", icon: getNavIcon("orders") },
      { label: "Tasks", href: "/worker/tasks", icon: getNavIcon("tasks") },
      { label: "Profile", href: "/worker/profile", icon: getNavIcon("profile") },
    ],
    metrics: [
      { label: "Assigned Tasks", value: "—", detail: "Awaiting live data" },
      { label: "Shift Status", value: "Ready", detail: "Foundation preview" },
      { label: "Merchant Scope", value: "—", detail: "Backend phase" },
    ],
    queueTitle: "Next in Queue",
    queue: [
      { label: "Prepare assigned order", meta: "Task execution", status: "Later phase", tone: "pending" },
      { label: "Review shift tasks", meta: "Worker workflow", status: "Ready to design", tone: "live" },
      { label: "Update profile", meta: "Personal settings", status: "Foundation only", tone: "neutral" },
    ],
  },
  delivery: {
    eyebrow: "DELIVERY PARTNER",
    title: "Delivery Operations",
    description: "Manage your deliveries and earnings.",
    status: "ONLINE",
    nav: [
      { label: "Overview", href: "/delivery", icon: getNavIcon("overview") },
      { label: "Requests", href: "/delivery/requests", icon: getNavIcon("requests") },
      { label: "Active Delivery", href: "/delivery/active", icon: getNavIcon("active") },
      { label: "Route & Location", href: "/delivery/location", icon: getNavIcon("locations") },
      { label: "History", href: "/delivery/history", icon: getNavIcon("history") },
      { label: "Reviews", href: "/delivery/reviews", icon: getNavIcon("reviews") },
      { label: "Earnings", href: "/delivery/earnings", icon: getNavIcon("earnings") },
      { label: "Profile", href: "/delivery/profile", icon: getNavIcon("profile") },
      { label: "Documents", href: "/delivery/documents", icon: getNavIcon("documents") },
    ],
    metrics: [
      { label: "Active Deliveries", value: "—", detail: "Awaiting live data" },
      { label: "Availability", value: "Ready", detail: "Foundation preview" },
      { label: "Earnings", value: "—", detail: "Backend phase" },
    ],
    queueTitle: "Delivery Board",
    queue: [
      { label: "Nearby requests", meta: "Field workflow", status: "Later phase", tone: "pending" },
      { label: "Active route", meta: "Live status", status: "Ready to design", tone: "live" },
      { label: "Documents and profile", meta: "Partner controls", status: "Foundation only", tone: "neutral" },
    ],
  },
  admin: {
    eyebrow: "PLATFORM ADMIN",
    title: "Platform Governance",
    description: "Govern the platform at a glance.",
    status: "CONTROL",
    nav: [
      {
        label: "Platform overview",
        href: "/admin",
        icon: getNavIcon("overview"),
      },
      {
        label: "People & approvals",
        href: "#people-approvals",
        icon: getNavIcon("management"),
        children: [
          { label: "Approvals", href: "/admin/approvals", icon: getNavIcon("approvals") },
        ],
      },
      {
        label: "Connected apps",
        href: "#connected-apps",
        icon: getNavIcon("integrations"),
        children: [
          { label: "Customer app", href: "/admin/apps/customer", icon: getNavIcon("profile") },
          { label: "Restaurant app", href: "/admin/apps/restaurant", icon: getNavIcon("restaurant") },
          { label: "Delivery app", href: "/admin/apps/delivery", icon: getNavIcon("delivery") },
        ],
      },
      {
        label: "Orders & delivery",
        href: "#orders-delivery",
        icon: getNavIcon("active"),
        children: [
          { label: "Order desk", href: "/admin/orders", icon: getNavIcon("orders") },
          { label: "Delivery monitoring", href: "/admin/delivery", icon: getNavIcon("delivery") },
        ],
      },
      {
        label: "Finance",
        href: "#finance",
        icon: getNavIcon("finance"),
        children: [
          { label: "Payments & finance", href: "/admin/finance", icon: getNavIcon("earnings") },
          { label: "Payout readiness", href: "/admin/finance/settlements", icon: getNavIcon("fees") },
        ],
      },
      {
        label: "Trust & support",
        href: "#trust-support",
        icon: getNavIcon("compliance"),
        children: [
          { label: "Reviews", href: "/admin/reviews", icon: getNavIcon("reviews") },
          { label: "Support reports", href: "/admin/reports", icon: getNavIcon("compliance") },
          { label: "Audit log", href: "/admin/audit", icon: getNavIcon("audit") },
        ],
      },
      {
        label: "Platform controls",
        href: "#platform-controls",
        icon: getNavIcon("configuration"),
        children: [
          { label: "Marketplace settings", href: "/admin/configuration", icon: getNavIcon("configuration") },
          { label: "Categories", href: "/admin/categories", icon: getNavIcon("categories") },
          { label: "Service zones", href: "/admin/service-zones", icon: getNavIcon("service-zones") },
          { label: "Offers", href: "/admin/offers", icon: getNavIcon("offers") },
          { label: "App releases", href: "/admin/releases", icon: getNavIcon("integrations") },
          { label: "System health", href: "/admin/platform-health", icon: getNavIcon("platform-health") },
        ],
      },
    ],
    metrics: [
      { label: "Platform Status", value: "Ready", detail: "Foundation preview" },
      { label: "Pending Approvals", value: "—", detail: "Awaiting live data" },
      { label: "System Health", value: "—", detail: "Backend phase" },
    ],
    queueTitle: "Governance Surfaces",
    queue: [
      { label: "Registration approvals", meta: "Platform governance", status: "Later phase", tone: "pending" },
      { label: "Configuration and taxonomy", meta: "Platform controls", status: "Ready to design", tone: "live" },
      { label: "Audit and security", meta: "Visibility only", status: "Foundation only", tone: "neutral" },
    ],
  },
};

function NavItemComponent({
  item,
  isActive,
  isOpen,
  level = 0,
  onClick
}: {
  item: NavItem;
  isActive: boolean;
  isOpen: boolean;
  level: number;
  onClick: () => void;
}) {
  const hasChildren = item.children && item.children.length > 0;

  return (
    <div className={styles.navItemWrapper}>
      <button
        className={`${styles.navItem} ${isActive ? styles.navActive : ""} ${hasChildren ? styles.navHasChildren : ""} ${styles[`navLevel${level}`]}`}
        onClick={onClick}
        aria-expanded={hasChildren ? isOpen : undefined}
        aria-current={isActive ? "page" : undefined}
        style={{ paddingLeft: `${12 + level * 16}px` }}
      >
        <span className={styles.navIconWrapper}>
          {item.icon}
        </span>
        <span className={styles.navLabel}>{item.label}</span>
        {hasChildren && (
          <motion.span
            className={styles.navChevron}
            initial={{ rotate: 0 }}
            animate={{ rotate: isOpen ? 90 : 0 }}
            transition={{ duration: 0.2 }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </motion.span>
        )}
        {item.badge && <span className={styles.navBadge}>{item.badge}</span>}
      </button>
      <AnimatePresence>
        {hasChildren && isOpen && (
          <motion.div
            className={styles.navChildren}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
          >
            {item.children!.map((child) => (
              <NavItemComponent
                key={child.href}
                item={child}
                isActive={false}
                isOpen={false}
                level={level + 1}
                onClick={() => {}}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function OperationsFoundationPage({ portal }: { portal: OperationsRole }) {
  const role = portal;
  const config = configs[portal];
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className={styles.app} data-role={role}>
      <header className={styles.mobileHeader}>
        <Link className={styles.brand} href="/">
          <span className={styles.brandMark}>FD</span>
          <span>FOOD / OPS</span>
        </Link>
        <button
          className={styles.menuButton}
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-expanded={menuOpen}
          aria-controls="operations-navigation"
        >
          <span className={styles.menuGlyph} aria-hidden="true">
            {menuOpen ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </span>
          <span>{menuOpen ? "Close" : "Menu"}</span>
        </button>
      </header>
      <aside
        className={`${styles.sidebar} ${menuOpen ? styles.sidebarOpen : ""}`}
        id="operations-navigation"
      >
        <Link className={styles.brand} href="/">
          <span className={styles.brandMark}>FD</span>
          <span>FOOD / OPS</span>
        </Link>
        <div className={styles.roleStamp}>
          <span className={styles.statusDot} />
          {config.status}
        </div>
        <nav aria-label={`${role} navigation`}>
          <p className={styles.navLabel}>WORKSPACE</p>
          {config.nav.map((item) => (
            <NavItemComponent
              key={item.href}
              item={item}
              isActive={false}
              isOpen={false}
              level={0}
              onClick={() => {}}
            />
          ))}
        </nav>
        <div className={styles.sidebarFooter}>
          <span className={styles.mono}>v2.0</span>
          <span>Operational Workspace</span>
        </div>
      </aside>
      <main className={styles.main}>
        <div className={styles.topline}>
          <span className={styles.mono}>{config.status} / OPERATIONS</span>
          <span className={styles.systemState}>
            <span className={styles.statusDot} />
            SYSTEM READY
          </span>
        </div>
        <section className={styles.pageHeader} aria-labelledby="operations-title">
          <div>
            <p className={styles.eyebrow}>{config.eyebrow}</p>
            <h1 id="operations-title">{config.title}</h1>
            <p className={styles.description}>{config.description}</p>
          </div>
          <span className={styles.foundationNote}>
            SHARED UI FOUNDATION
            <br />
            <strong>NO DOMAIN ACTIONS</strong>
          </span>
        </section>
        <section className={styles.metricGrid} aria-label="Workspace summary">
          {config.metrics.map((metric) => (
            <article className={styles.metric} key={metric.label}>
              <span>{metric.label}</span>
              <strong>{metric.value}</strong>
              <small>{metric.detail}</small>
            </article>
          ))}
        </section>
        <section className={styles.workspaceGrid} aria-label={config.queueTitle}>
          <div className={styles.panel}>
            <div className={styles.sectionHead}>
              <div>
                <p className={styles.eyebrow}>01 / QUEUE</p>
                <h2>{config.queueTitle}</h2>
              </div>
              <span className={styles.mono}>MOCK / READ ONLY</span>
            </div>
            <div className={styles.queue}>
              {config.queue.map((item) => (
                <div className={styles.queueRow} key={item.label}>
                  <span
                    className={`${styles.queueIcon} ${styles[`queueIcon--${item.tone}`]}`}
                    aria-hidden="true"
                  />
                  <div>
                    <strong>{item.label}</strong>
                    <small>{item.meta}</small>
                  </div>
                  <span className={`${styles.badge} ${styles[`badge--${item.tone}`]}`}>
                    {item.status}
                  </span>
                  <span aria-hidden="true">→</span>
                </div>
              ))}
            </div>
          </div>
          <aside className={styles.panel}>
            <div className={styles.sectionHead}>
              <div>
                <p className={styles.eyebrow}>02 / PRINCIPLES</p>
                <h2>Built to extend.</h2>
              </div>
            </div>
            <ul className={styles.principles}>
              <li>Shared tokens, role-specific priorities.</li>
              <li>Every status has a readable label.</li>
              <li>Future APIs replace mocks behind contracts.</li>
              <li>Customer website remains protected.</li>
            </ul>
          </aside>
        </section>
      </main>
    </div>
  );
}

export function OperationsShell({
  portal,
  eyebrow,
  title,
  description,
  children,
  modeLabel = "LIVE / AUTHENTICATED",
  navItems,
  hideOnboarding = false,
  compactHeader = false,
}: {
  portal: OperationsRole;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  modeLabel?: string;
  navItems?: NavItem[];
  hideOnboarding?: boolean;
  compactHeader?: boolean;
}) {
  const config = configs[portal];
  const navigation = (navItems ?? config.nav).filter(
    (item) => !(hideOnboarding && portal === "partner" && item.href === "/partner/onboarding"),
  );
  const portalLabel = portalLabels[portal];
  const isDeliveryPortal = portal === "delivery";
  const isAdminPortal = portal === "admin";
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useAuthSession();
  const menuOpen = useUiStore((state) => state.mobileNavigationOpen);
  const setMenuOpen = useUiStore((state) => state.setMobileNavigationOpen);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  useEffect(() => {
    const activeGroups = navigation
      .filter((item) => item.children?.some((child) => pathname === child.href || pathname.startsWith(`${child.href}/`)))
      .map((item) => item.href);
    if (!activeGroups.length) return;
    setExpandedGroups((previous) => new Set([...previous, ...activeGroups]));
  }, [pathname]);

  const toggleGroup = (href: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(href)) {
        next.delete(href);
      } else {
        next.add(href);
      }
      return next;
    });
  };

  const isGroupExpanded = (href: string) => expandedGroups.has(href);
  const isGroupActive = (item: NavItem) => {
    if (!item.children) {
      return pathname === item.href || (item.href !== `/${portal}` && pathname.startsWith(`${item.href}/`));
    }
    return item.children.some((child) =>
      pathname === child.href || pathname.startsWith(`${child.href}/`)
    );
  };

  const isItemActive = (item: NavItem) => {
    return pathname === item.href || (item.href !== `/${portal}` && pathname.startsWith(`${item.href}/`));
  };

  return (
    <div className={`${styles.app} ${compactHeader ? styles.appCompact : ""}`} data-role={portal}>
      <header className={styles.mobileHeader}>
        <Link className={styles.brand} href="/">
          <span className={styles.brandMark}>
            {isDeliveryPortal ? <img src="/mealora-logo.png" alt="" /> : isAdminPortal ? "M" : "FD"}
          </span>
          <span>{isDeliveryPortal || isAdminPortal ? "MEALORA" : "FOOD / OPS"}</span>
        </Link>
        <button
          className={styles.menuButton}
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-expanded={menuOpen}
          aria-controls="operations-navigation"
        >
          {menuOpen ? "Close" : "Menu"}
        </button>
      </header>
      <aside
        className={`${styles.sidebar} ${menuOpen ? styles.sidebarOpen : ""}`}
        id="operations-navigation"
      >
        <Link className={styles.brand} href="/">
          <span className={styles.brandMark}>
            {isDeliveryPortal ? <img src="/mealora-logo.png" alt="" /> : isAdminPortal ? "M" : "FD"}
          </span>
          <span>{isDeliveryPortal || isAdminPortal ? "MEALORA" : "FOOD / OPS"}</span>
        </Link>
        <div className={styles.roleStamp}>
          <span className={styles.statusDot} />
          {isAdminPortal ? "PLATFORM CONTROL" : config.status}
        </div>
        <nav aria-label={`${portal} navigation`}>
          <p className={styles.navLabel}>WORKSPACE</p>
          {navigation.map((item) => {
            const hasChildren = item.children && item.children.length > 0;
            const expanded = isGroupExpanded(item.href);
            const active = isGroupActive(item);

            if (hasChildren) {
              return (
                <div key={item.href} className={styles.navGroup}>
                  <button
                    className={`${styles.navGroupToggle} ${active ? styles.navGroupActive : ""} ${expanded ? styles.navGroupOpen : ""}`}
                    onClick={() => toggleGroup(item.href)}
                    aria-expanded={expanded}
                    aria-controls={`nav-children-${item.href}`}
                  >
                    <span className={styles.navIconWrapper}>
                      {item.icon}
                    </span>
                    <span className={styles.navLabel}>{item.label}</span>
                    <motion.span
                      className={styles.navChevron}
                      initial={{ rotate: 0 }}
                      animate={{ rotate: expanded ? 90 : 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </motion.span>
                  </button>
                  <AnimatePresence>
                    {expanded && (
                      <motion.div
                        id={`nav-children-${item.href}`}
                        className={styles.navChildren}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: "easeInOut" }}
                      >
                        {item.children!.map((child) => (
                          <Link
                            key={child.href}
                            className={`${styles.navItem} ${isItemActive(child) ? styles.navActive : ""} ${styles.navLevel1}`}
                            href={child.href}
                            aria-current={isItemActive(child) ? "page" : undefined}
                            onClick={() => setMenuOpen(false)}
                          >
                            <span className={styles.navIconWrapper}>
                              {child.icon}
                            </span>
                            <span className={styles.navLabel}>{child.label}</span>
                          </Link>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            }
            return (
              <Link
                key={item.href}
                className={`${styles.navItem} ${isItemActive(item) ? styles.navActive : ""} ${styles.navLevel0}`}
                href={item.href}
                aria-current={isItemActive(item) ? "page" : undefined}
                onClick={() => setMenuOpen(false)}
              >
                <span className={styles.navIconWrapper}>
                  {item.icon}
                </span>
                <span className={styles.navLabel}>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className={styles.sidebarFooter}>
          <span className={styles.mono}>{portalLabel.toUpperCase()}</span>
          <span>Operational Workspace</span>
        </div>
      </aside>
      {menuOpen ? (
        <button
          aria-label="Close navigation menu"
          className={styles.sidebarBackdrop}
          onClick={() => setMenuOpen(false)}
          tabIndex={-1}
          type="button"
        />
      ) : null}
      <main className={styles.main}>
        <div className={styles.topline}>
          <span className={styles.mono}>{portalLabel.toUpperCase()} / OPERATIONS</span>
          <div className={styles.toplineActions}>
            <span className={styles.systemState}>
              <span className={styles.statusDot} />
              {modeLabel}
            </span>
            {isAdminPortal ? (
              <button
                className={styles.signOutButton}
                type="button"
                onClick={async () => {
                  await signOut();
                  router.replace("/login?role=admin");
                }}
              >
                Sign out
              </button>
            ) : null}
          </div>
        </div>
        <section className={styles.pageHeader} aria-labelledby="partner-title">
          <div>
            <p className={styles.eyebrow}>{eyebrow}</p>
            <h1 id="partner-title">{title}</h1>
            <p className={styles.description}>{description}</p>
          </div>
          <span className={styles.foundationNote}>
            {isAdminPortal ? "ONE PLATFORM / THREE APPS" : "SINGLE BUSINESS CONTEXT"}
            <br />
            <strong>{isAdminPortal ? "GOVERNED OPERATIONS" : "PRIVATE OPERATIONS"}</strong>
          </span>
        </section>
        {children}
      </main>
    </div>
  );
}
