export type GuardLevel = "ok" | "action" | "blocker";

export interface GuardCheck {
  id: string;
  label: string;
  level: GuardLevel;
  detail: string;
  directive?: string;
}

export interface GuardReport {
  checkedAt: string;
  ok: boolean;
  blockers: number;
  actions: number;
  checks: GuardCheck[];
  directives: string[];
}
