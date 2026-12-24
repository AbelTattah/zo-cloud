export const TICKET_CATEGORIES = [
  { value: "general", label: "General question" },
  { value: "deployment", label: "Deployment / build" },
  { value: "domain", label: "Domain / HTTPS" },
  { value: "database", label: "Database / backups" },
  { value: "billing", label: "Billing / plan" },
  { value: "account", label: "Account / team" },
  { value: "other", label: "Something else" },
] as const;

export const TICKET_PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
] as const;

export const TICKET_STATUSES = [
  { value: "open", label: "Open" },
  { value: "pending", label: "Waiting on you" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
] as const;

export type TicketStatus = (typeof TICKET_STATUSES)[number]["value"];
export type TicketCategory = (typeof TICKET_CATEGORIES)[number]["value"];
export type TicketPriority = (typeof TICKET_PRIORITIES)[number]["value"];

export function isTicketStatus(v: string): v is TicketStatus {
  return TICKET_STATUSES.some((s) => s.value === v);
}
export function isTicketCategory(v: string): v is TicketCategory {
  return TICKET_CATEGORIES.some((c) => c.value === v);
}
export function isTicketPriority(v: string): v is TicketPriority {
  return TICKET_PRIORITIES.some((p) => p.value === v);
}

export function categoryLabel(value: string): string {
  return TICKET_CATEGORIES.find((c) => c.value === value)?.label ?? value;
}
export function priorityLabel(value: string): string {
  return TICKET_PRIORITIES.find((p) => p.value === value)?.label ?? value;
}
export function statusLabel(value: string, staff = false): string {
  if (staff && value === "pending") return "Waiting on customer";
  return TICKET_STATUSES.find((s) => s.value === value)?.label ?? value;
}

export function statusBadge(value: string): string {
  if (value === "open") return "badge badge-orange";
  if (value === "pending") return "badge badge-amber";
  if (value === "resolved") return "badge badge-green";
  return "badge";
}

export function priorityBadge(value: string): string {
  if (value === "urgent") return "badge badge-red";
  if (value === "high") return "badge badge-amber";
  if (value === "low") return "badge";
  return "badge badge-green";
}

export const SUPPORT_INBOX = process.env.SUPPORT_EMAIL || "info@tattahtech.com";
