"""Who may do what. One table covers every protected route, so a new route without a rule fails here."""
import base64
import hashlib
import hmac
import json
import time
from types import SimpleNamespace as NS

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import serialization

import clerk_auth
from lib import authz, demo_auth
from lib.db import db

INPUT = {"tuition_usd": 40_000, "program_months": 20, "living_cost_monthly_usd": 1500, "expected_salary_usd": 90_000}
ANYONE = {"/api/health", "/api/analyze", "/api/chat", "/api/programs", "/api/programs/{program_id}", "/api/universities", "/api/data-sources", "/api/clerk/config", "/api/__clerk/{path}",
          "/api/demo/config", "/api/demo/session/{persona}", "/api/docs", "/api/openapi.json", "/api/universities/{uni_id}", "/api/programs/fields"}
CONSULTANT = [("get", "/clients"), ("post", "/clients"), ("get", "/clients/x"), ("patch", "/clients/x"), ("delete", "/clients/x"), ("post", "/clients/x/notes"), ("get", "/clients/x/analyses")]
ADMIN = [("get", "/users"), ("patch", "/users/demo_student/role"), ("get", "/audit-log"), ("get", "/consultant-applications"), ("post", "/users/demo_student/consultant-decision"), ("get", "/admin/import/template"), ("post", "/admin/import")]
SIGNED_IN = [("get", "/me"), ("post", "/me/pathway"), ("get", "/analyses"), ("post", "/analyses"), ("get", "/analyses/x"), ("delete", "/analyses/x")]


def status(call, method, path):
    body = {"json": {}} if method in ("post", "patch") else {}
    return call(method, path, **body).status_code


def test_every_protected_route_refuses_the_signed_out(api):
    for method, path in CONSULTANT + ADMIN + SIGNED_IN:
        kw = {"json": {}} if method in ("post", "patch") else {}
        assert getattr(api, method)(f"/api{path}", **kw).status_code == 401, (method, path)


@pytest.mark.parametrize("who", ["demo_student", "demo_sponsor", "demo_admin"])
def test_client_workspace_is_for_consultants_only(as_, who):
    assert {status(as_(who), m, p) for m, p in CONSULTANT} == {403}


@pytest.mark.parametrize("who", ["demo_student", "demo_sponsor", "demo_consultant"])
def test_admin_routes_are_for_admins_only(as_, who):
    assert {status(as_(who), m, p) for m, p in ADMIN} == {403}


def test_every_route_has_a_rule(api):
    """A new endpoint must be listed above, as public or with a role."""
    listed = {p.replace("/x", "").replace("/demo_student", "") for _, p in CONSULTANT + ADMIN + SIGNED_IN}
    for path in api.get("/api/openapi.json").json()["paths"]:
        plain = "/".join(s for s in path.removeprefix("/api").split("/") if not s.startswith("{"))
        assert path in ANYONE or plain in listed, f"{path} has no access rule in test_access.py"


# --- consultants ---
@pytest.fixture
def consultant(as_):
    """A consultant with one client and one report, approved again afterwards."""
    me, admin = as_("demo_consultant"), as_("demo_admin")
    decide = lambda d: admin("post", "/users/demo_consultant/consultant-decision", json={"decision": d})  # noqa: E731
    client = me("post", "/clients", json={"name": "Access Test"}).json()
    report = me("post", "/analyses", json={"title": "Report", "program_id": "", "client_id": client["id"], "inputs": INPUT}).json()
    yield NS(call=me, decide=decide, client=client, report=report)
    decide("approve")


@pytest.mark.parametrize("decision", ["suspend", "revoke"])
def test_losing_approval_closes_client_reports_too(consultant, decision):
    c = consultant
    assert c.decide(decision).status_code == 200
    assert c.call("get", "/clients").status_code == 403
    assert c.report["id"] not in [a["id"] for a in c.call("get", "/analyses").json()]
    assert c.call("get", f"/analyses/{c.report['id']}").status_code == 404
    assert c.call("delete", f"/analyses/{c.report['id']}").status_code == 404
    c.decide("approve")
    assert c.call("get", f"/analyses/{c.report['id']}").status_code == 200  # nothing was lost


@pytest.mark.parametrize("change", [{"name": ""}, {"name": "   "}, {"name": "x" * 200}, {"email": "x" * 5000}, {"phone": "1" * 500}, {"status": "admin"}])
def test_bad_client_edits_are_refused(consultant, change):
    assert consultant.call("patch", f"/clients/{consultant.client['id']}", json=change).status_code == 422


def test_owner_fields_cannot_be_set_from_outside(as_, consultant):
    made = consultant.call("post", "/clients", json={"name": "B", "tenant_id": "demo_admin", "owner_id": "demo_admin"}).json()
    assert made["tenant_id"] == made["owner_id"] == "demo_consultant"
    moved = consultant.call("patch", f"/clients/{made['id']}", json={"tenant_id": "demo_admin"}).json()
    assert moved["tenant_id"] == "demo_consultant"
    sneaky = as_("demo_sponsor")("post", "/me/pathway", json={"role": "sponsor", "verification_status": "approved", "role_chosen": True}).json()
    assert (sneaky["role"], sneaky["verification_status"]) == ("sponsor", "none")


# --- admins ---
def test_admin_reading_a_private_report_is_logged(as_, consultant):
    admin = as_("demo_admin")
    assert admin("get", f"/analyses/{consultant.report['id']}").status_code == 200
    top = admin("get", "/audit-log").json()[0]
    assert (top["action"], top["target"], top["actor_id"]) == ("analysis_viewed_by_admin", consultant.report["id"], "demo_admin")


def test_role_and_approval_stay_in_step(as_):
    admin, sponsor = as_("demo_admin"), as_("demo_sponsor")
    role = lambda r: admin("patch", "/users/demo_sponsor/role", json={"role": r})  # noqa: E731
    role("consultant")
    assert sponsor("get", "/clients").status_code == 200  # an admin making someone a consultant is the approval
    role("student")
    assert sponsor("get", "/me").json()["verification_status"] == "none"
    assert sponsor("get", "/clients").status_code == 403
    role("sponsor")


def test_rejecting_an_application_keeps_the_old_role(as_):
    admin, sponsor = as_("demo_admin"), as_("demo_sponsor")
    sponsor("post", "/me/pathway", json={"role": "consultant", "agency_name": "A"})
    admin("post", "/users/demo_sponsor/consultant-decision", json={"decision": "reject"})
    assert sponsor("get", "/me").json()["role"] == "sponsor"
    sponsor("post", "/me/pathway", json={"role": "sponsor"})


def test_someone_who_never_applied_cannot_be_approved(as_):
    assert as_("demo_admin")("post", "/users/demo_student/consultant-decision", json={"decision": "approve"}).status_code == 409


# --- sign-in tokens ---
def test_demo_sign_in_is_off_when_hosted(api, monkeypatch):
    monkeypatch.setenv("STATIC_DIR", "/site")  # set by the Docker image
    assert demo_auth.demo_enabled() is False
    assert api.post("/api/demo/session/demo_admin").status_code == 404


def test_demo_people_are_kept_apart_from_real_accounts():
    assert authz.ENV == "demo"


@pytest.fixture
def clerk(api, monkeypatch):
    """Clerk switched on, with our own key pair standing in for Clerk's."""
    ours, theirs = (rsa.generate_private_key(public_exponent=65537, key_size=2048) for _ in range(2))
    monkeypatch.setenv("CLERK_SECRET_KEY", "sk_test_x")
    monkeypatch.setattr(clerk_auth, "_jwks_client", lambda _: NS(get_signing_key_from_jwt=lambda t: NS(key=ours.public_key())))
    monkeypatch.setattr(authz, "_clerk_identity", lambda uid: (f"{uid}@example.com", "Real Person", False))

    def get(claims=None, key=ours, algorithm="RS256", path="/me"):
        body = {"sub": "user_real", "exp": time.time() + 60, **(claims or {})}
        token = jwt.encode({k: v for k, v in body.items() if v is not None}, key, algorithm=algorithm)
        return api.get(f"/api{path}", headers={"Authorization": f"Bearer {token}"})

    def forged():
        """The classic trick: sign with the public key and claim the token is HS256."""
        part = lambda d: base64.urlsafe_b64encode(d if isinstance(d, bytes) else json.dumps(d).encode()).rstrip(b"=")  # noqa: E731
        pem = ours.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
        body = part({"alg": "HS256", "typ": "JWT"}) + b"." + part({"sub": "demo_admin", "exp": int(time.time()) + 60})
        token = body + b"." + part(hmac.new(pem, body, hashlib.sha256).digest())
        return api.get("/api/me", headers={"Authorization": f"Bearer {token.decode()}"})

    yield NS(get=get, theirs=theirs, forged=forged)
    api.portal.call(lambda: db.users.delete_many({"user_id": "user_real"}))


def test_a_real_clerk_token_signs_in_as_a_student(clerk):
    r = clerk.get()
    assert (r.status_code, r.json()["role"], r.json()["role_chosen"]) == (200, "student", False)
    assert clerk.get({"role": "admin", "public_metadata": {"role": "admin"}}).json()["role"] == "student"  # claims never give a role
    assert clerk.get(path="/users").status_code == 403


def test_bad_clerk_tokens_are_refused(clerk, monkeypatch):
    assert clerk.get(key=clerk.theirs).status_code == 401  # signed by someone else
    assert clerk.get({"exp": time.time() - 60}).status_code == 401  # expired
    assert clerk.get({"exp": None}).status_code == 401
    assert clerk.get(key=None, algorithm="none").status_code == 401
    assert clerk.forged().status_code == 401
    monkeypatch.setenv("APP_ORIGINS", "https://degreeos.example")
    assert clerk.get({"azp": "https://evil.example"}).status_code == 401  # made for another site
    assert clerk.get({"azp": "https://degreeos.example"}).status_code == 200


def test_a_clerk_outage_is_not_a_sign_out(clerk, monkeypatch):
    def down(_):
        raise jwt.PyJWKClientConnectionError("down")

    monkeypatch.setattr(clerk_auth, "_jwks_client", lambda _: NS(get_signing_key_from_jwt=down))
    assert clerk.get().status_code == 503


def test_security_headers(api):
    h = api.get("/api/health").headers
    assert h["x-content-type-options"] == "nosniff" and "frame-ancestors 'none'" in h["content-security-policy"]
    assert h["referrer-policy"] == "strict-origin-when-cross-origin"


def test_admin_email_added_after_signing_up(api, clerk, monkeypatch):
    clerk.get()  # signed up as an ordinary student
    monkeypatch.setattr(authz, "IN_ENV", {"user_id": "user_real"})
    monkeypatch.setenv("ADMIN_EMAIL", "user_real@example.com")
    run = lambda: api.portal.call(authz.promote_first_admin)  # noqa: E731
    run()
    assert clerk.get().json()["role"] == "student"  # the address is not verified
    monkeypatch.setattr(authz, "_clerk_identity", lambda uid: ("user_real@example.com", "Real Person", True))
    run()
    assert clerk.get().json()["role"] == "admin"
