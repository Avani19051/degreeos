import pytest
from fastapi import HTTPException

from lib.finance import AnalysisInput, compute_analysis

INPUT = dict(tuition_usd=50_000, program_months=20, living_cost_monthly_usd=1_800, expected_salary_usd=105_000, personal_savings_usd=10_000)


def run(**change):
    return compute_analysis(AnalysisInput(**{**INPUT, **change}))


# --- engine ---
def test_total_cost_by_hand():
    out = run()
    assert out.total_cost_usd == pytest.approx((50_000 + 36_000 + 2_500 * 20 / 12 + 3_000) * 1.03, abs=0.01)
    assert sum(c.amount_usd for c in out.cost_breakdown) == pytest.approx(out.total_cost_usd, abs=0.05)
    assert out.funding.loan_usd == pytest.approx(out.total_cost_usd - 10_000, abs=0.01)


def test_emi_matches_the_standard_formula():
    # 50,00,000 at 10% for 120 months is 66,075 a month
    out = run(tuition_usd=5_000_000, living_cost_monthly_usd=0, one_time_costs_usd=0, health_insurance_annual_usd=0, forex_buffer_pct=0, personal_savings_usd=0, loan_interest_rate_annual=0.10)
    assert round(out.loan.emi_monthly_usd) == 66_075


def test_payback_counts_the_job_search_once():
    # No tax, living or growth. Cost 60,000. Year 1 earns 9 of 12 months: 90,000 of 120,000.
    base = dict(tuition_usd=60_000, program_months=12, living_cost_monthly_usd=0, one_time_costs_usd=0, health_insurance_annual_usd=0, forex_buffer_pct=0,
                expected_salary_usd=120_000, salary_growth_rate=0, tax_rate_us=0, living_cost_us_annual=0, current_salary_home_usd=0, job_search_months=3)
    assert run(**base).roi.payback_months == pytest.approx(12 + 12 * 60_000 / 90_000)


@pytest.mark.parametrize("rate", [0.05, 0.095, 0.14])
def test_stress_is_never_kinder_than_base(rate):
    base, moderate, severe = run(loan_interest_rate_annual=rate).scenarios
    assert moderate.npv_usd < base.npv_usd and severe.npv_usd < base.npv_usd
    assert moderate.emi_monthly_usd >= base.emi_monthly_usd


def test_no_loan_when_funded():
    out = run(personal_savings_usd=500_000)
    assert out.loan.emi_monthly_usd == 0 and out.affordability.verdict == "comfortable"


# --- catalog ---
def test_catalog_size_and_labels(api):
    page = api.get("/api/programs?limit=100&data=demo").json()
    assert page["total"] == 200 and {p["meta"]["verification"] for p in page["items"]} == {"demo"}
    assert len(api.get("/api/universities?limit=300").json()) == 57
    detail = api.get(f"/api/programs/{page['items'][0]['id']}").json()
    assert detail == page["items"][0]


def test_real_programs_come_first_and_show_their_sources(api):
    real = api.get("/api/programs?limit=100&data=real").json()
    assert real["total"] == 11
    for p in real["items"]:
        assert p["meta"]["verification"] == "sourced" and len(p["sources"]) >= 2 and all(s["url"].startswith("https://") for s in p["sources"])
        assert "not this university's graduate salary" in p["salary_note"] and p["placement_rate"] is None
    first = api.get("/api/programs?limit=12").json()["items"]
    assert [p["meta"]["verification"] for p in first] == ["sourced"] * 11 + ["demo"]
    asu = next(p for p in real["items"] if p["university_name"].startswith("Arizona"))
    # 43,750 published for 2027-28 then +4%, with fees of 2,057 rising 4% a year from 2026-27
    assert asu["tuition_total_usd"] == pytest.approx(43_750 * 2.04 + 2_057 * (1.04 + 1.04**2), abs=1)


def test_filters(api):
    items = api.get("/api/programs?data=demo&field=Computer Science&max_tuition=50000&sort=tuition_asc").json()["items"]
    prices = [p["tuition_total_usd"] for p in items]
    assert items and prices == sorted(prices) and max(prices) <= 50_000
    assert api.get("/api/programs?q=.*").json()["total"] == 0


# --- access ---
def test_signed_out(api):
    for path in ("/me", "/analyses", "/clients", "/users", "/audit-log"):
        assert api.get(f"/api{path}").status_code == 401, path
    assert api.get("/api/me", headers={"Authorization": "Bearer nonsense"}).status_code == 401
    assert api.post("/api/analyze", json=INPUT).status_code == 200


def test_roles(as_):
    assert as_("demo_student")("get", "/clients").status_code == 403
    assert as_("demo_student")("get", "/users").status_code == 403
    assert as_("demo_consultant")("get", "/users").status_code == 403
    assert as_("demo_admin")("get", "/users").status_code == 200


def test_demo_sign_in_is_off_once_clerk_is_configured(api, as_, monkeypatch):
    student = as_("demo_student")
    assert student("get", "/me").status_code == 200
    monkeypatch.setenv("CLERK_SECRET_KEY", "sk_test_x")
    assert api.post("/api/demo/session/demo_admin").status_code == 404
    assert api.get("/api/demo/config").json() == {"enabled": False, "personas": []}
    import clerk_auth

    def reject(_):
        raise HTTPException(401)

    monkeypatch.setattr(clerk_auth, "verify_session_token", reject)
    assert student("get", "/me").status_code == 401


def save(call, api, **extra):
    pid = api.get("/api/programs?limit=1").json()["items"][0]["id"]
    return call("post", "/analyses", json={"title": "Plan A", "program_id": pid, "inputs": INPUT, **extra})


def test_saved_analyses_are_private_and_recalculated(api, as_):
    student, sponsor, admin = as_("demo_student"), as_("demo_sponsor"), as_("demo_admin")
    saved = save(student, api).json()
    assert saved["outputs"] == api.post("/api/analyze", json=INPUT).json()
    assert student("get", "/analyses").json()[0]["id"] == saved["id"]
    assert sponsor("get", f"/analyses/{saved['id']}").status_code == 404
    assert sponsor("delete", f"/analyses/{saved['id']}").status_code == 404
    assert admin("get", f"/analyses/{saved['id']}").status_code == 200
    assert save(student, api, client_id="x").status_code == 403
    assert student("delete", f"/analyses/{saved['id']}").status_code == 200


def test_consultant_client_flow(api, as_):
    c = as_("demo_consultant")
    client = c("post", "/clients", json={"name": "Asha", "target_field": "Data Science"}).json()
    assert c("post", f"/clients/{client['id']}/notes", json={"text": "Called"}).json()["notes"][0]["text"] == "Called"
    assert save(c, api, client_id=client["id"]).json()["client_name"] == "Asha"
    assert len(c("get", f"/clients/{client['id']}/analyses").json()) == 1
    assert save(c, api, client_id="someone-else").status_code == 404
    assert c("patch", f"/clients/{client['id']}", json={"status": "archived"}).json()["status"] == "archived"


def test_application_approval_and_tenant_isolation(api, as_):
    new, admin = as_("demo_new"), as_("demo_admin")
    assert new("post", "/me/pathway", json={"role": "admin"}).status_code == 422
    assert new("post", "/me/pathway", json={"role": "consultant", "agency_name": "New Co"}).json()["verification_status"] == "pending"
    assert new("get", "/clients").status_code == 403
    assert "demo_new" in [a["user_id"] for a in admin("get", "/consultant-applications").json()]
    admin("post", "/users/demo_new/consultant-decision", json={"decision": "approve"})
    assert new("get", "/clients").json() == []  # sees none of the other consultant's clients
    admin("post", "/users/demo_new/consultant-decision", json={"decision": "revoke"})
    assert new("get", "/clients").status_code == 403
    assert admin("get", "/audit-log").json()[0]["action"] == "consultant_revoke"


def test_last_admin_stays(as_):
    assert as_("demo_admin")("patch", "/users/demo_admin/role", json={"role": "student"}).status_code == 409


# --- import ---
def upload(admin, dataset, text, mode="commit", name="data.csv"):
    return admin("post", f"/admin/import?dataset={dataset}&mode={mode}", files={"file": (name, text)})


def test_import(api, as_):
    admin = as_("demo_admin")
    for kind in ("universities", "programs"):
        template = admin("get", f"/admin/import/template?dataset={kind}").text
        check = upload(admin, kind, template, mode="validate").json()
        assert check["errors"] == [] and check["created"] == 0
        assert upload(admin, kind, template).json()["created"] == 2
        assert upload(admin, kind, template).json()["updated"] == 2
    found = {p["name"]: p for p in api.get("/api/programs?q=Sample University").json()["items"]}
    sourced, unsourced = found["MS Computer Science"], found["MS Data Science"]
    assert sourced["meta"]["verification"] == "verified" and unsourced["meta"]["verification"] == "imported"
    assert unsourced["placement_rate"] is None  # a blank stays blank instead of becoming a made-up 85%
    assert api.get(f"/api/programs/{sourced['id']}").status_code == 200
    moved = "name,city,state,type,ranking\nSample University,Sample City,California,private,7\n"
    upload(admin, "universities", moved)
    assert api.get(f"/api/programs/{sourced['id']}").json()["ranking"] == 7


def test_import_rejects_bad_rows_as_a_whole(api, as_):
    admin, before = as_("demo_admin"), api.get("/api/health").json()["programs"]
    text = "name,university_name,field,duration_months,tuition_total_usd,living_monthly_usd,avg_starting_salary_usd\nMS Good,Sample University,Robotics,20,1000,1000,90000\nMS Bad,Sample University,Robotics,20,abc,1000,\n"
    errors = upload(admin, "programs", text).json()["errors"]
    assert {e["field"] for e in errors} == {"tuition_total_usd", "avg_starting_salary_usd"}
    assert api.get("/api/health").json()["programs"] == before
    assert upload(admin, "programs", "x", name="data.txt").status_code == 400


def test_opening_the_backend_leads_to_the_app(api):
    r = api.get("/", follow_redirects=False)
    assert (r.status_code, r.headers["location"]) == (307, "http://localhost:3000")
