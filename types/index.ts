export type Stage =
  | 'enquiries'
  | 'qualified_leads'
  | 'order_processing'
  | 'project_management'
  | 'archived'

// Boards shown in the UI. The DB only stores 'archived' on the job row — the
// dead-leads vs finished split is derived from dead_at / signed_off_at.
export type BoardKey = Exclude<Stage, 'archived'> | 'dead_leads' | 'finished'

export interface Profile {
  id: string
  full_name: string
  email: string
  company_name: string | null
  created_at: string
}

export interface EnquirySource {
  id: string
  name: string
  sort_order: number
  created_at: string
}

export interface Job {
  id: string
  job_id: string
  stage: Stage

  // Customer info
  customer_name: string
  phone: string | null
  email: string | null
  address_line_1: string | null
  postcode: string | null
  enquiry_source: string | null
  rough_budget: number | null
  notes: string | null

  // Assigned users
  assigned_to: string | null
  designer_assigned: string | null
  installer_assigned: string | null
  project_manager_assigned: string | null

  // Order processing
  order_valuation: number | null
  proposed_install_date: string | null
  order_delivery_date: string | null
  deposit_amount: number | null
  deposit_received_at: string | null
  fitting_days: number | null
  site_dimensions_captured: boolean

  // Project management
  pm_site_dimensions_captured: boolean
  contract_sent: boolean
  contract_signed: boolean
  signed_off_install_date: string | null
  worktop_template_date: string | null
  worktop_install_date: string | null
  snag_list: string | null
  project_signed_off: boolean
  client_sign_off_date: string | null

  // Quote
  quote_total: number | null
  quote_revision: number

  // Reporting
  lost_reason: string | null
  exclude_from_metrics: boolean

  // Timestamps
  created_at: string
  updated_at: string
  qualified_at: string | null
  sold_at: string | null
  order_placed_at: string | null
  signed_off_at: string | null
  dead_at: string | null
}

export const QUOTE_CATEGORIES = [
  'Cabinetry',
  'Appliances',
  'Sinks and Taps',
  'Worktops',
  'Installation',
  'Pass-through (at cost)',
] as const

// Lines in this category are bought and re-invoiced at cost (e.g. flooring),
// so they're left out of every margin calculation.
export const PASS_THROUGH_CATEGORY = 'Pass-through (at cost)'

export const LOST_REASONS = [
  'Price',
  'Timing',
  'Went elsewhere',
  'We declined',
  'No response',
  'Other',
] as const

export type QuoteCategory = typeof QUOTE_CATEGORIES[number]

export interface QuoteLine {
  id: string
  job_id: string
  sort_order: number
  revision_number: number
  category: QuoteCategory | null
  description: string
  retail_price: number | null
  cost_price: number | null
  discount_percent: number
  is_ordered: boolean
  created_at: string
}

export interface StageCount {
  stage: Stage
  count: number
}

export interface SnagItem {
  id: string
  job_id: string
  sort_order: number
  description: string
  is_done: boolean
  created_at: string
}

export interface JobTask {
  id: string
  job_id: string
  description: string
  due_date: string | null
  assigned_to: string | null
  is_done: boolean
  done_at: string | null
  sort_order: number
  created_at: string
}

export interface ExtraCost {
  id: string
  job_id: string
  description: string
  amount: number
  created_at: string
}

export interface DesignerStats {
  profileId: string
  fullName: string
  totalSales: number
  dealsWon: number
  aov: number | null
  grossMarginTotal: number | null
  grossMarginPct: number | null
  wonCount: number
  lostCount: number
  conversionRate: number | null
}

export interface MarketingChannel {
  id: string
  name: string
  enquiry_source: string | null // linked enquiry source name, for cost per lead by source
  sort_order: number
  created_at: string
}

export interface MarketingSpend {
  id: string
  organisation_id: string
  channel: string // channel name at the time of entry (legacy rows hold the old fixed key)
  channel_id: string | null
  amount: number
  spend_month: string // ISO date string — first day of month e.g. "2024-04-01"
  notes: string | null
  created_at: string
}

// Real job progression order, including 'archived' — used where the actual
// DB stage (not the split board view) determines progress, e.g. JobDetailPanel.
export const STAGES: { key: Stage; label: string; color: string }[] = [
  { key: 'enquiries', label: 'Enquiries', color: '#3B82F6' },
  { key: 'qualified_leads', label: 'Qualified Leads', color: '#8B5CF6' },
  { key: 'order_processing', label: 'Order Processing', color: '#F59E0B' },
  { key: 'project_management', label: 'Project Management', color: '#10B981' },
  { key: 'archived', label: 'Archived', color: '#6B7280' },
]

// Boards shown in the sidebar/search — 'archived' is split into dead_leads/finished.
export const BOARDS: { key: BoardKey; label: string; color: string }[] = [
  { key: 'enquiries', label: 'Enquiries', color: '#3B82F6' },
  { key: 'qualified_leads', label: 'Qualified Leads', color: '#8B5CF6' },
  { key: 'order_processing', label: 'Order Processing', color: '#F59E0B' },
  { key: 'project_management', label: 'Project Management', color: '#10B981' },
  { key: 'dead_leads', label: 'Dead Leads', color: '#EF4444' },
  { key: 'finished', label: 'Finished', color: '#6B7280' },
]

export const STAGE_ACTIONS: Partial<Record<Stage, { label: string; nextStage: Stage }>> = {
  enquiries: { label: 'Qualify', nextStage: 'qualified_leads' },
  qualified_leads: { label: 'Project Sold', nextStage: 'order_processing' },
  order_processing: { label: 'Order Placed', nextStage: 'project_management' },
  project_management: { label: 'Signed Off', nextStage: 'archived' },
}
