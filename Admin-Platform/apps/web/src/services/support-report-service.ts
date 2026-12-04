export type SupportReportStatus = "IN_REVIEW" | "RESOLVED";

export interface SupportReport {
  id: string;
  orderId: string;
  orderNumber: string;
  category: "SUPPORT" | "ORDER_ISSUE";
  message: string;
  status: SupportReportStatus;
  createdAt: string;
}

export const SUPPORT_REPORT_UPDATED_EVENT = "mealora-support-report-updated";
const STORAGE_KEY = "mealora-support-reports-v1";
const DEMO_REPORT: SupportReport = {
  id: "demo-support-report",
  orderId: "demo-order-1001",
  orderNumber: "DEMO-1001",
  category: "ORDER_ISSUE",
  message: "Demo report: customer asked for help with a missing item.",
  status: "IN_REVIEW",
  createdAt: "2026-10-16T09:30:00.000Z",
};

export function listSupportReports(): SupportReport[] {
  if (typeof window === "undefined") return [];
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    const reports = value ? (JSON.parse(value) as SupportReport[]) : [];
    const stored = (Array.isArray(reports) ? reports : []).map((report) => ({ ...report, status: report.status === "RESOLVED" ? "RESOLVED" : "IN_REVIEW" as SupportReportStatus }));
    return stored.some((report) => report.id === DEMO_REPORT.id) ? stored : [DEMO_REPORT, ...stored];
  } catch {
    return [];
  }
}

export function updateSupportReport(id: string, status: SupportReportStatus) {
  if (typeof window === "undefined") return null;
  const reports = listSupportReports().map((report) => report.id === id ? { ...report, status } : report);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  window.dispatchEvent(new Event(SUPPORT_REPORT_UPDATED_EVENT));
  return reports.find((report) => report.id === id) ?? null;
}

export function createSupportReport(input: Pick<SupportReport, "orderId" | "orderNumber" | "category" | "message">) {
  const report: SupportReport = {
    ...input,
    id: `support-${Date.now()}`,
    status: "IN_REVIEW",
    createdAt: new Date().toISOString(),
  };
  const reports = [report, ...listSupportReports()];
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
    window.dispatchEvent(new Event(SUPPORT_REPORT_UPDATED_EVENT));
  }
  return report;
}
