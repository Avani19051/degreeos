"""Deterministic, explainable education-finance engine for DegreeOS.

Every number the app shows — total cost, EMI, NPV, payback, ROI, affordability,
downside scenarios — is produced here by one pure function. No hidden state, no
network calls, no randomness: the same inputs always produce the same outputs,
and the response carries the formulas and assumptions verbatim so results are
auditable.
"""

from pydantic import BaseModel, Field

# Scenario constants — named, so the "severe" story is explicit in the output.
SEVERE_HOME_SALARY_USD = 26_030.0  # ₹24 LPA at ₹92.2/USD
SEVERE_HOME_TAX_RATE = 0.10
SEVERE_OPT_YEARS = 3
SEVERE_SALARY_FACTOR = 0.70
MODERATE_SALARY_FACTOR = 0.85
MODERATE_RATE = 0.095
MODERATE_MIN_JOB_SEARCH_MONTHS = 6


class CostLine(BaseModel):
    label: str
    amount_usd: float
    formula: str


class FundingOut(BaseModel):
    savings_usd: float
    scholarship_usd: float
    loan_usd: float
    covered_pct: float


class LoanOut(BaseModel):
    principal_usd: float
    emi_monthly_usd: float
    total_repayment_usd: float
    total_interest_usd: float
    payoff_years: float
    dti_ratio: float


class YearRow(BaseModel):
    year: int
    salary_usd: float
    net_usd: float
    baseline_usd: float
    incremental_usd: float
    cumulative_usd: float
    discounted_usd: float


class RoiOut(BaseModel):
    npv_usd: float
    roi_percent: float
    payback_months: float | None
    annual: list[YearRow]


class Affordability(BaseModel):
    verdict: str  # comfortable | stretch | risky
    down_payment_share: float
    dti_ratio: float
    notes: list[str]


class ScenarioResult(BaseModel):
    key: str
    label: str
    description: str
    adjustments: list[str]
    npv_usd: float
    roi_percent: float
    payback_months: float | None
    emi_monthly_usd: float
    annual: list[YearRow] = []


class AssumptionNote(BaseModel):
    label: str
    value: str
    note: str


class FormulaLine(BaseModel):
    name: str
    expression: str
    values: str


class AnalysisInput(BaseModel):
    program_id: str = ""
    title: str = ""
    tuition_usd: float = Field(gt=0)
    program_months: int = Field(gt=0, le=72)
    living_cost_monthly_usd: float = Field(ge=0)
    one_time_costs_usd: float = Field(default=3000, ge=0)
    health_insurance_annual_usd: float = Field(default=2500, ge=0)
    forex_buffer_pct: float = Field(default=0.03, ge=0, le=0.25)
    scholarship_usd: float = Field(default=0, ge=0)
    personal_savings_usd: float = Field(default=0, ge=0)
    loan_interest_rate_annual: float = Field(default=0.08, ge=0, le=0.25)
    loan_term_months: int = Field(default=120, ge=12, le=360)
    current_salary_home_usd: float = Field(default=12000, ge=0)
    expected_salary_usd: float = Field(gt=0)
    salary_growth_rate: float = Field(default=0.05, ge=0, le=0.25)
    tax_rate_us: float = Field(default=0.25, ge=0, le=0.5)
    living_cost_us_annual: float = Field(default=24000, ge=0)
    discount_rate: float = Field(default=0.08, ge=0, le=0.25)
    horizon_years: int = Field(default=10, ge=1, le=20)
    job_search_months: int = Field(default=3, ge=0, le=12)


class AnalysisOutput(BaseModel):
    cost_breakdown: list[CostLine]
    total_cost_usd: float
    funding: FundingOut
    loan: LoanOut
    roi: RoiOut
    affordability: Affordability
    scenarios: list[ScenarioResult]
    assumptions: list[AssumptionNote]
    formulas: list[FormulaLine]


def _r2(x: float) -> float:
    return round(x, 2)


def _emi(principal: float, annual_rate: float, term_months: int) -> float:
    """EMI = P·r·(1+r)^n / ((1+r)^n − 1), monthly compounding."""
    if principal <= 0 or term_months <= 0:
        return 0.0
    r = annual_rate / 12
    if r <= 0:
        return principal / term_months
    f = (1 + r) ** term_months
    return principal * r * f / (f - 1)


def _total_cost(inp: AnalysisInput) -> float:
    years = inp.program_months / 12
    gross = (
        inp.tuition_usd
        + inp.living_cost_monthly_usd * inp.program_months
        + inp.health_insurance_annual_usd * years
        + inp.one_time_costs_usd
    )
    return gross * (1 + inp.forex_buffer_pct)


def _year_profiles(inp: AnalysisInput, variant: str) -> list[tuple[float, float, float]]:
    """Per post-graduation year: (gross salary, tax rate, living cost)."""
    profiles: list[tuple[float, float, float]] = []
    for t in range(1, inp.horizon_years + 1):
        if variant == "severe":
            if t <= SEVERE_OPT_YEARS:
                gross = inp.expected_salary_usd * SEVERE_SALARY_FACTOR * (1 + inp.salary_growth_rate) ** (t - 1)
                if t == 1:
                    gross *= (12 - inp.job_search_months) / 12
                profiles.append((gross, inp.tax_rate_us, inp.living_cost_us_annual))
            else:
                # H1B missed: back to India on the home baseline, no US living cost.
                profiles.append((SEVERE_HOME_SALARY_USD, SEVERE_HOME_TAX_RATE, 0.0))
            continue
        factor = MODERATE_SALARY_FACTOR if variant == "moderate" else 1.0
        gross = inp.expected_salary_usd * factor * (1 + inp.salary_growth_rate) ** (t - 1)
        if t == 1:
            gross *= (12 - inp.job_search_months) / 12
        profiles.append((gross, inp.tax_rate_us, inp.living_cost_us_annual))
    return profiles


def _flow_rows(profiles: list[tuple[float, float, float]], baseline_net: float, discount_rate: float) -> list[YearRow]:
    rows: list[YearRow] = []
    cum = 0.0
    for i, (gross, tax, living) in enumerate(profiles, start=1):
        net = gross * (1 - tax) - living
        incremental = net - baseline_net
        cum += incremental
        discounted = incremental / ((1 + discount_rate) ** i)
        rows.append(YearRow(
            year=i, salary_usd=_r2(gross), net_usd=_r2(net), baseline_usd=_r2(baseline_net),
            incremental_usd=_r2(incremental), cumulative_usd=_r2(cum), discounted_usd=_r2(discounted),
        ))
    return rows


def _payback_months(total_cost: float, increments: list[float], program_months: int) -> float | None:
    """Months from program start until cumulative net gains recover the investment.

    The job search is not added here: year 1 already earns only (12 - job search) months of salary."""
    if total_cost <= 0:
        return None
    cum = 0.0
    for i, inc in enumerate(increments, start=1):
        prev = cum
        cum += inc
        if cum >= total_cost:
            shortfall = total_cost - prev
            months_into_year = (shortfall / inc) * 12 if inc > 0 else 12.0
            return _r2(program_months + (i - 1) * 12 + months_into_year)
    return None  # not within the horizon


def _scenario_result(inp: AnalysisInput, variant: str, key: str, label: str, description: str,
                     adjustments: list[str], total_cost: float, loan: float) -> ScenarioResult:
    profiles = _year_profiles(inp, variant)
    rows = _flow_rows(profiles, inp.current_salary_home_usd, inp.discount_rate)
    npv = -total_cost + sum(r.discounted_usd for r in rows)
    increments = [r.incremental_usd for r in rows]
    payback = _payback_months(total_cost, increments, inp.program_months)
    roi = (npv / total_cost * 100) if total_cost > 0 else 0.0
    emi = _emi(loan, inp.loan_interest_rate_annual, inp.loan_term_months)
    return ScenarioResult(
        key=key, label=label, description=description, adjustments=adjustments,
        npv_usd=_r2(npv), roi_percent=_r2(roi), payback_months=payback, emi_monthly_usd=_r2(emi), annual=rows,
    )


def compute_analysis(inp: AnalysisInput) -> AnalysisOutput:
    """The single source of truth for every financial figure in DegreeOS."""
    years = inp.program_months / 12
    total_cost = _total_cost(inp)

    tuition = inp.tuition_usd
    living_study = inp.living_cost_monthly_usd * inp.program_months
    insurance = inp.health_insurance_annual_usd * years
    one_time = inp.one_time_costs_usd
    gross_cost = total_cost / (1 + inp.forex_buffer_pct) if (1 + inp.forex_buffer_pct) else total_cost
    forex_buffer = total_cost - gross_cost

    upfront = inp.scholarship_usd + inp.personal_savings_usd
    loan = max(0.0, total_cost - upfront)
    surplus = max(0.0, upfront - total_cost)
    covered_pct = min(100.0, (upfront / total_cost * 100) if total_cost > 0 else 100.0)

    emi = _emi(loan, inp.loan_interest_rate_annual, inp.loan_term_months)
    total_repayment = emi * inp.loan_term_months
    total_interest = max(0.0, total_repayment - loan)

    base_profiles = _year_profiles(inp, "base")
    net_y1 = base_profiles[0][0] * (1 - inp.tax_rate_us) - inp.living_cost_us_annual
    dti = (emi * 12 / net_y1) if net_y1 > 0 else 10.0

    funding = FundingOut(
        savings_usd=_r2(inp.personal_savings_usd), scholarship_usd=_r2(inp.scholarship_usd),
        loan_usd=_r2(loan), covered_pct=_r2(covered_pct),
    )
    loan_out = LoanOut(
        principal_usd=_r2(loan), emi_monthly_usd=_r2(emi), total_repayment_usd=_r2(total_repayment),
        total_interest_usd=_r2(total_interest), payoff_years=_r2(inp.loan_term_months / 12), dti_ratio=_r2(dti),
    )

    base_rows = _flow_rows(base_profiles, inp.current_salary_home_usd, inp.discount_rate)
    base_npv = -total_cost + sum(r.discounted_usd for r in base_rows)
    base_payback = _payback_months(
        total_cost, [r.incremental_usd for r in base_rows], inp.program_months,
    )
    roi = RoiOut(
        npv_usd=_r2(base_npv),
        roi_percent=_r2(base_npv / total_cost * 100 if total_cost > 0 else 0.0),
        payback_months=base_payback,
        annual=base_rows,
    )

    verdict = "comfortable" if dti < 0.35 else ("stretch" if dti <= 0.55 else "risky")
    notes: list[str] = []
    if loan <= 0:
        notes.append("Savings and scholarship cover the full cost — no loan needed.")
    if surplus > 0:
        notes.append(f"Upfront funds exceed total cost by ${surplus:,.0f}.")
    if 0 < covered_pct < 20:
        notes.append("Upfront funding covers under 20% of total cost; borrowing is heavy.")
    if dti > 0.5:
        notes.append("EMI exceeds 50% of expected first-year net income — consider a longer tenure or more scholarship.")
    affordability = Affordability(
        verdict=verdict, down_payment_share=_r2(covered_pct / 100), dti_ratio=_r2(dti), notes=notes,
    )

    # A stress test must never be kinder than the base case, so a higher stated rate is kept.
    moderate_rate = max(MODERATE_RATE, inp.loan_interest_rate_annual)
    moderate_search = max(MODERATE_MIN_JOB_SEARCH_MONTHS, inp.job_search_months)
    moderate_inp = inp.model_copy(update={
        "expected_salary_usd": inp.expected_salary_usd * MODERATE_SALARY_FACTOR,
        "job_search_months": max(MODERATE_MIN_JOB_SEARCH_MONTHS, inp.job_search_months),
        "loan_interest_rate_annual": moderate_rate,
    })
    severe_inp = inp.model_copy(update={
        "job_search_months": max(MODERATE_MIN_JOB_SEARCH_MONTHS, inp.job_search_months),
    })

    scenarios = [
        _scenario_result(
            inp, "base", "base", "Base case",
            "Your stated assumptions, unmodified.", [], total_cost, loan,
        ),
        _scenario_result(
            moderate_inp, "moderate", "moderate", "Moderate stress",
            f"15% lower starting salary, a {moderate_search}-month job search and {moderate_rate * 100:g}% loan pricing.",
            ["Starting salary × 0.85", f"Job search {moderate_search} months", f"Loan rate {moderate_rate * 100:g}%"],
            total_cost, loan,
        ),
        _scenario_result(
            severe_inp, "severe", "severe", "Severe downside (H1B miss)",
            "H1B lottery missed: 3 OPT years at 70% of target salary, then return to India on a ₹24 LPA baseline.",
            ["US salary × 0.70 during OPT", "Return to India after year 3 (₹24 LPA baseline)", f"Job search {moderate_search} months"],
            total_cost, loan,
        ),
    ]

    cost_breakdown = [
        CostLine(label="Tuition (full program)", amount_usd=_r2(tuition), formula="tuition_usd"),
        CostLine(
            label="Living costs during study",
            amount_usd=_r2(living_study),
            formula=f"${inp.living_cost_monthly_usd:,.0f}/mo × {inp.program_months} months",
        ),
        CostLine(
            label="Health insurance",
            amount_usd=_r2(insurance),
            formula=f"${inp.health_insurance_annual_usd:,.0f}/yr × {years:.2f} yrs",
        ),
        CostLine(label="One-time costs (visa, travel, deposits)", amount_usd=_r2(one_time), formula="one_time_costs_usd"),
        CostLine(
            label="Forex / price buffer",
            amount_usd=_r2(forex_buffer),
            formula=f"${gross_cost:,.0f} × {inp.forex_buffer_pct * 100:.1f}%",
        ),
    ]

    formulas = [
        FormulaLine(
            name="Total cost of attendance",
            expression="(tuition + living/mo × months + insurance/yr × yrs + one-time) × (1 + forex buffer)",
            values=(
                f"({tuition:,.0f} + {inp.living_cost_monthly_usd:,.0f} × {inp.program_months}"
                f" + {inp.health_insurance_annual_usd:,.0f} × {years:.2f} + {one_time:,.0f})"
                f" × (1 + {inp.forex_buffer_pct:.3f}) = ${total_cost:,.0f}"
            ),
        ),
        FormulaLine(
            name="Loan EMI",
            expression="EMI = P·r·(1+r)ⁿ / ((1+r)ⁿ − 1)",
            values=(
                f"P = ${loan:,.0f}, r = {inp.loan_interest_rate_annual:.3f}/12, n = {inp.loan_term_months}"
                f" → ${emi:,.0f}/month"
            ),
        ),
        FormulaLine(
            name="Net present value",
            expression="NPV = Σₜ CFₜ / (1+d)ᵗ − Total cost",
            values=f"CFₜ = net salaryₜ − home baseline; d = {inp.discount_rate:.2f}; t = 1…{inp.horizon_years}",
        ),
        FormulaLine(
            name="Payback period",
            expression="program months + months until cumulative net gain ≥ total cost",
            values=f"{inp.program_months} + recovery → {base_payback or '> horizon'} months (year 1 earns {12 - inp.job_search_months} of 12 months)",
        ),
        FormulaLine(
            name="ROI over horizon",
            expression="ROI = NPV / Total cost × 100",
            values=f"{base_npv:,.0f} / {total_cost:,.0f} × 100 = {roi.roi_percent:.1f}%",
        ),
        FormulaLine(
            name="Debt-to-income (affordability)",
            expression="DTI = (EMI × 12) / (first-year salary after tax and US living costs)",
            values=f"({emi:,.0f} × 12) / {net_y1:,.0f} = {dti:.2f}",
        ),
    ]

    assumptions = [
        AssumptionNote(label="US tax", value=f"{inp.tax_rate_us * 100:.0f}% effective",
                       note="Flat effective rate on US salary; the home baseline is treated as net."),
        AssumptionNote(label="Salary growth", value=f"{inp.salary_growth_rate * 100:.1f}%/yr",
                       note="Applied from year 2 of post-graduation employment."),
        AssumptionNote(label="Discount rate", value=f"{inp.discount_rate * 100:.1f}%",
                       note="Time value of money used for NPV over the horizon."),
        AssumptionNote(label="Home baseline", value=f"${inp.current_salary_home_usd:,.0f} net/yr",
                       note="Net opportunity cost of leaving the home job; not compounded."),
        AssumptionNote(label="Not counted", value="Salary given up while studying",
                       note="Home pay you miss during the program, and loan interest, are outside NPV. Real returns are lower."),
        AssumptionNote(label="Currency", value="USD",
                       note="All math runs in USD; INR display converts at your chosen rate."),
        AssumptionNote(label="Data provenance", value="See the program's label",
                       note="Programs marked demo use illustrative values. Figures you typed in are your own."),
    ]

    return AnalysisOutput(
        cost_breakdown=cost_breakdown, total_cost_usd=_r2(total_cost), funding=funding, loan=loan_out,
        roi=roi, affordability=affordability, scenarios=scenarios, assumptions=assumptions, formulas=formulas,
    )
