export interface UserRow {
  id: string;
  email: string;
  name: string | null;
  password_hash: string | null;
  is_admin: boolean;
  login_notifications: boolean;
  github_id: string | null;
  github_login: string | null;
  github_token: string | null;
  github_connected_at: string | null;
  created_at: string;
}

export interface PasskeyRow {
  id: string;
  user_id: string;
  public_key: string;
  counter: string;
  transports: string[] | null;
  name: string;
  aaguid: string | null;
  device_type: string | null;
  backed_up: boolean;
  created_at: string;
  last_used_at: string | null;
}

export interface SessionRow {
  id: string;
  user_id: string;
  ip: string | null;
  user_agent: string | null;
  method: string;
  expires_at: string;
  created_at: string;
  last_seen_at: string | null;
}

export interface PasswordResetRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

export interface WorkspaceRow {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  coolify_project_uuid: string | null;
  subscription_status: "inactive" | "trialing" | "active" | "past_due" | "suspended" | "canceled";
  plan_code: "trial" | "starter" | "pro" | "team";
  billing_cycle: "monthly" | "annual";
  renewal_mode: "card" | "momo";
  trial_used: boolean;
  trial_ends_at: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  grace_until: string | null;
  cancel_at_period_end: boolean;
  paystack_customer_code: string | null;
  paystack_subscription_code: string | null;
  paystack_email_token: string | null;
  paystack_plan_code: string | null;
  referred_by: string | null;
  referral_credit_ghs: number;
  referral_rewarded: boolean;
  renewal_reminder_for: string | null;
  dedicated_node: boolean;
  suspended_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppRow {
  id: string;
  workspace_id: string;
  name: string;
  subdomain: string;
  repo_url: string;
  repo_private: boolean;
  branch: string;
  auto_deploy: boolean;
  webhook_secret: string | null;
  github_webhook_id: string | null;
  build_pack: "nixpacks" | "railpack" | "static" | "dockerfile" | "dockercompose";
  framework: string | null;
  port: number;
  root_directory: string | null;
  publish_directory: string | null;
  is_spa: boolean;
  dockerfile_location: string | null;
  install_command: string | null;
  build_command: string | null;
  start_command: string | null;
  health_check_path: string | null;
  coolify_project_uuid: string | null;
  coolify_app_uuid: string | null;
  coolify_private_key_uuid: string | null;
  github_deploy_key_id: string | null;
  github_deploy_key_user_id: string | null;
  url: string | null;
  custom_domains: string[];
  status: string;
  last_deployment_uuid: string | null;
  last_deployment_status: string | null;
  last_error: string | null;
  limits_memory: string | null;
  limits_cpus: string | null;
  created_at: string;
  updated_at: string;
}

export interface DatabaseRow {
  id: string;
  workspace_id: string;
  name: string;
  subdomain: string;
  kind: string;
  coolify_db_uuid: string | null;
  status: string;
  connection_url: string | null;
  public_url: string | null;
  password: string | null;
  limits_memory: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentRow {
  id: string;
  reference: string;
  workspace_id: string;
  user_id: string | null;
  plan_code: string;
  billing_cycle: string;
  mode: "card" | "momo";
  amount_pesewas: number;
  credit_applied_pesewas: number;
  status: string;
  paystack_plan_code: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface JobRow {
  id: string;
  kind: string;
  payload: Record<string, unknown>;
  status: string;
  run_at: string;
  attempts: number;
  max_attempts: number;
  last_error: string | null;
}

export interface SupportTicketRow {
  id: string;
  workspace_id: string;
  user_id: string | null;
  subject: string;
  category: string;
  priority: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface SupportMessageRow {
  id: string;
  ticket_id: string;
  user_id: string | null;
  author_role: "user" | "admin" | "system";
  author_name: string | null;
  body: string;
  created_at: string;
}

export interface AuditLogRow {
  id: string;
  workspace_id: string | null;
  user_id: string | null;
  actor_email: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  detail: Record<string, unknown>;
  ip: string | null;
  created_at: string;
}
