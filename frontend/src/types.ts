// Hand-written mirrors of the backend's Pydantic models — nothing infers across the
// Python boundary. When a model changes in backend/, change it here in the same edit.

// ---- catalog (models/catalog.py) ----
export interface MetaBlock {
  source: string;
  academic_year: string;
  currency: string;
  verification: string; // demo | imported | sourced | verified | entered by you
}

export interface University {
  id: string;
  name: string;
  city: string;
  state: string;
  type: string; // public | private
  ranking: number;
  acceptance_rate: number | null;
  meta: MetaBlock;
}

export interface Program {
  id: string;
  university_id: string;
  university_name: string;
  city: string;
  state: string;
  uni_type: string;
  ranking: number;
  name: string;
  field: string;
  degree: string;
  duration_months: number;
  tuition_total_usd: number;
  living_monthly_usd: number;
  avg_starting_salary_usd: number;
  placement_rate: number | null;
  stem_designated: boolean;
  health_insurance_annual_usd: number | null;
  salary_note: string;
  notes: string[];
  sources: { title: string; url: string }[];
  meta: MetaBlock;
}

export interface ProgramList {
  items: Program[];
  total: number;
}

export interface UniversityDetail {
  university: University;
  programs: Program[];
}

export interface DataSource {
  name: string;
  kind: string;
  status: string; // active | planned
  note: string;
}

// ---- finance engine (lib/finance.py → AnalysisInput / AnalysisOutput) ----
export interface AnalysisInput {
  program_id: string;
  title: string;
  tuition_usd: number;
  program_months: number;
  living_cost_monthly_usd: number;
  one_time_costs_usd: number;
  health_insurance_annual_usd: number;
  forex_buffer_pct: number;
  scholarship_usd: number;
  personal_savings_usd: number;
  loan_interest_rate_annual: number;
  loan_term_months: number;
  current_salary_home_usd: number;
  expected_salary_usd: number;
  salary_growth_rate: number;
  tax_rate_us: number;
  living_cost_us_annual: number;
  discount_rate: number;
  horizon_years: number;
  job_search_months: number;
}

export interface CostLine {
  label: string;
  amount_usd: number;
  formula: string;
}

export interface FundingOut {
  savings_usd: number;
  scholarship_usd: number;
  loan_usd: number;
  covered_pct: number;
}

export interface LoanOut {
  principal_usd: number;
  emi_monthly_usd: number;
  total_repayment_usd: number;
  total_interest_usd: number;
  payoff_years: number;
  dti_ratio: number;
}

export interface YearRow {
  year: number;
  salary_usd: number;
  net_usd: number;
  baseline_usd: number;
  incremental_usd: number;
  cumulative_usd: number;
  discounted_usd: number;
}

export interface RoiOut {
  npv_usd: number;
  roi_percent: number;
  payback_months: number | null;
  annual: YearRow[];
}

export interface Affordability {
  verdict: string; // comfortable | stretch | risky
  down_payment_share: number;
  dti_ratio: number;
  notes: string[];
}

export interface ScenarioResult {
  key: string;
  label: string;
  description: string;
  adjustments: string[];
  npv_usd: number;
  roi_percent: number;
  payback_months: number | null;
  emi_monthly_usd: number;
  annual: YearRow[];
}

export interface AssumptionNote {
  label: string;
  value: string;
  note: string;
}

export interface FormulaLine {
  name: string;
  expression: string;
  values: string;
}

export interface AnalysisOutput {
  cost_breakdown: CostLine[];
  total_cost_usd: number;
  funding: FundingOut;
  loan: LoanOut;
  roi: RoiOut;
  affordability: Affordability;
  scenarios: ScenarioResult[];
  assumptions: AssumptionNote[];
  formulas: FormulaLine[];
}

// ---- saved analyses (models/analysis.py) ----
export interface Analysis {
  id: string;
  tenant_id: string;
  owner_id: string;
  client_id: string | null;
  client_name: string | null;
  title: string;
  program_id: string;
  program_name: string;
  university_name: string;
  inputs: AnalysisInput;
  outputs: AnalysisOutput;
  meta: MetaBlock;
  created_at: string;
}

// ---- consultant clients (models/client.py) ----
export interface ClientNote {
  id: string;
  text: string;
  created_at: string;
}

export interface Client {
  id: string;
  tenant_id: string;
  owner_id: string;
  name: string;
  email: string;
  phone: string;
  target_field: string;
  intake_term: string;
  status: string; // active | archived
  notes: ClientNote[];
  created_at: string;
  updated_at: string;
}

// ---- users & admin (models/user.py + routers/admin.py) ----
export interface Me {
  user_id: string;
  email: string;
  name: string;
  role: string; // admin | consultant | sponsor | student
  verification_status: string; // none | pending | approved | rejected | suspended | revoked
  requested_role: string | null;
  agency_name: string;
  role_chosen: boolean;
}

export interface UserRow {
  user_id: string;
  email: string;
  name: string;
  role: string;
  verification_status: string;
  agency_name: string;
  created_at: string;
}

export interface UsersResponse {
  roles: string[];
  users: UserRow[];
}

export interface AuditEntry {
  id: string;
  actor_id: string;
  actor_email: string;
  action: string;
  target: string;
  details: string;
  created_at: string;
}

export interface ImportErrorItem {
  row: number;
  field: string;
  message: string;
}

export interface ImportResult {
  mode: string;
  dataset: string;
  total_rows: number;
  created: number;
  updated: number;
  errors: ImportErrorItem[];
  preview: Record<string, unknown>[];
}

export function inputsFromProgram(p: Program): AnalysisInput {
  return {
    program_id: p.id,
    title: `${p.name}, ${p.university_name}`,
    tuition_usd: p.tuition_total_usd,
    program_months: p.duration_months,
    living_cost_monthly_usd: p.living_monthly_usd,
    one_time_costs_usd: 3000,
    health_insurance_annual_usd: p.health_insurance_annual_usd ?? 2500,
    forex_buffer_pct: 0.03,
    scholarship_usd: 0,
    personal_savings_usd: 5000,
    loan_interest_rate_annual: 0.08,
    loan_term_months: 120,
    current_salary_home_usd: 12000,
    expected_salary_usd: p.avg_starting_salary_usd,
    salary_growth_rate: 0.05,
    tax_rate_us: 0.25,
    living_cost_us_annual: 24000,
    discount_rate: 0.08,
    horizon_years: 10,
    job_search_months: 3,
  };
}
