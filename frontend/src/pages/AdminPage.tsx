import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/shared/Badges";
import { Empty, Loading, Page, Problem } from "@/components/shared/Page";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiGet, apiPatch, apiPost, apiText } from "@/lib/api";
import { useMe } from "@/lib/useMe";
import { shortDate } from "@/lib/utils";
import type { AuditEntry, ImportResult, UserRow, UsersResponse } from "@/types";

const panel = "rounded-xl border border-slate-800/90 bg-card p-4";
const fail = (e: Error) => { toast.error("That did not work", { description: e.message }); };

function Applications() {
  const cache = useQueryClient();
  const [status, setStatus] = useState("pending");
  const q = useQuery({ queryKey: ["applications", status], queryFn: () => apiGet<UserRow[]>(`/consultant-applications?status=${status}`) });
  const decide = useMutation({ mutationFn: (v: { id: string; decision: string }) => apiPost(`/users/${v.id}/consultant-decision`, { decision: v.decision }), onSuccess: () => { for (const k of ["applications", "users", "audit"]) cache.invalidateQueries({ queryKey: [k] }); toast.success("Decision saved"); }, onError: fail });
  const act = (id: string, decision: string, label: string, bad = false) => <Button size="sm" variant={bad ? "destructive" : "default"} disabled={decide.isPending} onClick={() => decide.mutate({ id, decision })} data-testid={`decision-${decision}-${id}`}>{label}</Button>;
  return (
    <div><Label htmlFor="app-status" className="sr-only">Show</Label><NativeSelect id="app-status" className="mb-4 w-56" value={status} onChange={(e) => setStatus(e.target.value)}><option value="pending">Waiting for review</option><option value="approved">Approved</option><option value="suspended">Suspended</option><option value="all">All applications</option></NativeSelect>
      {q.isError ? <Problem error={q.error} /> : !q.data ? <Loading /> : !q.data.length ? <p className="text-sm text-muted-foreground">No applications here.</p> : <ul className="space-y-3">{q.data.map((u) => (
        <li key={u.user_id} className={`${panel} flex flex-wrap items-center justify-between gap-3`}><div><p className="font-medium">{u.agency_name || "No agency name"}</p><p className="text-sm text-muted-foreground">{u.name}, {u.email}. Joined {shortDate(u.created_at)}</p><div className="mt-2"><StatusBadge status={u.verification_status} /></div></div>
          <div className="flex gap-2">{u.verification_status === "approved" ? <>{act(u.user_id, "suspend", "Suspend", true)}{act(u.user_id, "revoke", "Revoke", true)}</> : <>{act(u.user_id, "approve", u.verification_status === "suspended" ? "Restore" : "Approve")}{u.verification_status === "pending" && act(u.user_id, "reject", "Reject", true)}</>}</div></li>))}</ul>}
    </div>
  );
}

function Users() {
  const cache = useQueryClient();
  const q = useQuery({ queryKey: ["users"], queryFn: () => apiGet<UsersResponse>("/users") });
  const set = useMutation({ mutationFn: (v: { id: string; role: string }) => apiPatch(`/users/${v.id}/role`, { role: v.role }), onSuccess: () => toast.success("Role changed"), onError: fail, onSettled: () => { for (const k of ["users", "audit"]) cache.invalidateQueries({ queryKey: [k] }); } });
  if (q.isError) return <Problem error={q.error} />;
  if (!q.data) return <Loading />;
  return <div className="overflow-x-auto rounded-xl border border-slate-800/90 bg-card"><table className="w-full min-w-[36rem] text-sm"><thead><tr className="border-b border-slate-800 text-left text-muted-foreground">{["Person", "Joined", "Consultant status", "Role"].map((h) => <th key={h} scope="col" className="p-3 font-normal">{h}</th>)}</tr></thead>
    <tbody>{q.data.users.map((u) => <tr key={u.user_id} className="border-b border-slate-800/60 last:border-0"><td className="p-3"><div className="font-medium">{u.name || "No name"}</div><div className="text-xs text-muted-foreground">{u.email}</div></td><td className="p-3">{u.created_at && shortDate(u.created_at)}</td><td className="p-3">{u.verification_status === "none" ? <span className="text-muted-foreground">None</span> : <StatusBadge status={u.verification_status} />}</td>
      <td className="p-3"><NativeSelect aria-label={`Role for ${u.name || u.email}`} className="w-36" value={u.role} disabled={set.isPending} onChange={(e) => set.mutate({ id: u.user_id, role: e.target.value })}>{q.data.roles.map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>)}</NativeSelect></td></tr>)}</tbody></table></div>;
}

function Import() {
  const cache = useQueryClient();
  const [dataset, setDataset] = useState("programs"), [file, setFile] = useState<File | null>(null), [result, setResult] = useState<ImportResult | null>(null);
  const run = useMutation({ mutationFn: (mode: string) => { const form = new FormData(); form.append("file", file!); return apiPost<ImportResult>(`/admin/import?dataset=${dataset}&mode=${mode}`, form); },
    onSuccess: (r) => { setResult(r); if (r.mode === "commit" && !r.errors.length) { cache.invalidateQueries(); toast.success(`${r.created} added, ${r.updated} updated`); } }, onError: (e) => { setResult(null); fail(e); } });
  const template = async () => { try { const url = URL.createObjectURL(new Blob([await apiText(`/admin/import/template?dataset=${dataset}`)], { type: "text/csv" })); Object.assign(document.createElement("a"), { href: url, download: `degreeos_${dataset}_template.csv` }).click(); setTimeout(() => URL.revokeObjectURL(url), 1000); } catch (e) { fail(e as Error); } };
  return (
    <div className="grid gap-5 lg:grid-cols-[20rem_1fr]">
      <div className={`${panel} space-y-4 self-start`}>
        <div><Label htmlFor="import-dataset">What are you importing?</Label><NativeSelect id="import-dataset" className="mt-1" value={dataset} onChange={(e) => { setDataset(e.target.value); setResult(null); }}><option value="universities">Universities</option><option value="programs">Programs</option></NativeSelect></div>
        <div><Label htmlFor="import-file">CSV or Excel file</Label><Input id="import-file" type="file" accept=".csv,.xlsx" className="mt-1 h-auto py-1.5" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null); }} data-testid="import-file-input" /></div>
        <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={!file || run.isPending} onClick={() => run.mutate("validate")} data-testid="import-validate">Check file</Button><Button size="sm" disabled={result?.mode !== "validate" || result.errors.length > 0 || run.isPending} onClick={() => run.mutate("commit")} data-testid="import-commit">Import</Button></div>
        <button type="button" className="cursor-pointer text-sm text-[#38BDF8] underline" onClick={template}>Download a template</button>
        <p className="text-xs text-muted-foreground">Import universities before their programs. Rows that name a source are marked verified; the rest are marked imported.</p>
      </div>
      <div className="min-w-0" aria-live="polite">{!result ? <p className="text-sm text-muted-foreground">Check the file first. Nothing is saved until you choose Import.</p> : result.errors.length ? (
        <div className={panel}><h3 className="font-bold text-[#F87171]">{result.errors.length} problems. Nothing was imported</h3><ul className="mt-2 space-y-1 text-sm">{result.errors.slice(0, 50).map((e, i) => <li key={i}>Row {e.row}, {e.field.replaceAll("_", " ")}: {e.message}</li>)}</ul></div>
      ) : <div className={panel} data-testid="import-result"><h3 className="font-bold text-[#34D399]">{result.mode === "commit" ? `Imported: ${result.created} added, ${result.updated} updated` : `${result.total_rows} rows are ready to import`}</h3><ul className="mt-2 space-y-1 text-sm text-muted-foreground">{result.preview.map((p, i) => <li key={i}>{String(p.name)}{p.university_name ? `, ${p.university_name}` : ""}</li>)}</ul></div>}</div>
    </div>
  );
}

function Audit() {
  const q = useQuery({ queryKey: ["audit"], queryFn: () => apiGet<AuditEntry[]>("/audit-log") });
  if (q.isError) return <Problem error={q.error} />;
  if (!q.data) return <Loading />;
  return <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800/90 bg-card px-4 text-sm">{q.data.map((a) => <li key={a.id} className="py-3"><span className="font-medium">{a.action.replaceAll("_", " ")}</span><span className="text-muted-foreground"> by {a.actor_email || a.actor_id}, {new Date(a.created_at).toLocaleString("en-IN")}</span>{a.details && <div className="break-words text-muted-foreground">{a.details}</div>}</li>)}{!q.data.length && <li className="py-3 text-muted-foreground">Nothing recorded yet.</li>}</ul>;
}

export default function AdminPage() {
  const { me, isAdmin, isError, error } = useMe();
  if (isError) return <Page title="Admin"><Problem error={error} /></Page>;
  if (!me) return <Page title="Admin"><Loading /></Page>;
  if (!isAdmin) return <Page title="Admin"><Empty title="Administrators only" action={<ButtonLink to="/programs">Browse programs</ButtonLink>}>Your account does not have access to this page.</Empty></Page>;
  return <Page title="Admin" testid="admin-page"><Tabs defaultValue="applications"><TabsList><TabsTrigger value="applications">Consultants</TabsTrigger><TabsTrigger value="users">People</TabsTrigger><TabsTrigger value="import">Import data</TabsTrigger><TabsTrigger value="audit">Activity</TabsTrigger></TabsList>
    <TabsContent value="applications" className="mt-5"><Applications /></TabsContent><TabsContent value="users" className="mt-5"><Users /></TabsContent><TabsContent value="import" className="mt-5"><Import /></TabsContent><TabsContent value="audit" className="mt-5"><Audit /></TabsContent></Tabs></Page>;
}
