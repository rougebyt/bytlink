// ─── Shared TypeScript Interfaces ───────────────────────────────────────────

export type Plan = 'free' | 'pro' | 'agency'
export type PaidPlan = Exclude<Plan, 'free'>

export type ProjectStatus = 'todo' | 'progress' | 'review' | 'done'

export type InvoiceStatus = 'pending' | 'paid' | 'overdue'

export type ActivityEntityType = 'project' | 'invoice' | 'file' | 'client'

export type ActivityAction = 'created' | 'updated' | 'paid' | 'uploaded' | 'deleted'

export type WebhookProvider = 'stripe'

// ─── Database Row Types ───────────────────────────────────────────────────────

export interface Profile {
  id: string
  full_name: string | null
  country: string | null
  avatar_url: string | null
  plan: Plan
  stripe_customer_id: string | null
  stripe_subscription_id: string | null
  subscription_status: string | null
  subscription_current_period_end: string | null
  subscription_cancel_at_period_end: boolean
  created_at: string
}

export interface Client {
  id: string
  user_id: string
  name: string
  email: string | null
  company: string | null
  avatar_url: string | null
  created_at: string
}

export interface Project {
  id: string
  user_id: string
  client_id: string
  title: string
  description: string | null
  status: ProjectStatus
  due_date: string | null
  created_at: string
  // joined
  client?: Client
}

export interface ProjectFile {
  id: string
  project_id: string
  file_name: string
  file_path: string
  file_size: number | null
  uploaded_by: string | null
  created_at: string
  // joined
  project?: Project
}

export interface Invoice {
  id: string
  user_id: string
  project_id: string
  amount: number
  currency: string
  status: InvoiceStatus
  due_date: string | null
  stripe_session_id: string | null
  paid_at: string | null
  created_at: string
  // joined
  project?: Project
  client?: Client
}

export interface PortalToken {
  id: string
  client_id: string
  token: string
  expires_at: string | null
  created_at: string
  // joined
  client?: Client
}

export interface ActivityLog {
  id: string
  user_id: string
  entity_type: ActivityEntityType
  entity_id: string | null
  action: ActivityAction
  meta: Record<string, unknown> | null
  created_at: string
}

export interface WebhookLog {
  id: string
  provider: WebhookProvider
  event_id?: string | null
  event_type: string
  payload: Record<string, unknown>
  processed_at: string
}

// ─── API / Action Return Types ────────────────────────────────────────────────

export interface ActionResult<T = void> {
  data?: T
  error?: string
}

export interface CheckoutResult {
  url: string
}

// ─── UI / View Types ──────────────────────────────────────────────────────────

export interface DashboardStats {
  totalClients: number
  activeProjects: number
  unpaidInvoicesTotal: number
  totalEarned: number
}

export interface RevenuePoint {
  month: string
  amount: number
}

// ─── Plan Limits ──────────────────────────────────────────────────────────────

export const PLAN_LIMITS: Record<Plan, { clients: number; projects: number; storageMB: number }> = {
  free:   { clients: 2,         projects: 5,         storageMB: 500   },
  pro:    { clients: Infinity,  projects: Infinity,  storageMB: 20480 },
  agency: { clients: Infinity,  projects: Infinity,  storageMB: 102400 },
}
