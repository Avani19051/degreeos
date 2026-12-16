// Client list and client detail for verified consultants. The server enforces access; this page explains it.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import AnalysisList from "@/components/finance/AnalysisList";
import { Empty, Loading, Page, Problem } from "@/components/shared/Page";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { useMe } from "@/lib/useMe";
import { cn, shortDate } from "@/lib/utils";
import type { Analysis, Client } from "@/types";

const BLANK = { name: "", email: "", phone: "", target_field: "", intake_term: "" };
const LABELS = { name: "Name", email: "Email", phone: "Phone", target_field: "Field of study", intake_term: "Intake" };
type Details = typeof BLANK;

function DetailsForm({ initial, submit, busy, onSubmit }: { initial: Details; submit: string; busy: boolean; onSubmit: (d: Details) => void }) {
  const [d, setD] = useState(initial);
  useEffect(() => setD(initial), [initial]);
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit({ ...d, name: d.name.trim() }); }}>
      {(Object.keys(LABELS) as (keyof Details)[]).map((k) => (
        <div key={k}><Label htmlFor={`client-${k}`} className="text-xs font-normal text-muted-foreground">{LABELS[k]}</Label>
          <Input id={`client-${k}`} className="mt-1" type={k === "email" ? "email" : "text"} required={k === "name"} maxLength={120} placeholder={k === "intake_term" ? "Fall 2027" : undefined} value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} data-testid={`client-input-${k}`} /></div>
      ))}
      <div className="self-end"><Button type="submit" size="sm" disabled={busy || !d.name.trim()} data-testid="client-submit">{submit}</Button></div>
    </form>
  );
}

function ClientDetail({ client, onDeleted }: { client: Client; onDeleted: () => void }) {
  const cache = useQueryClient();
  const [note, setNote] = useState(""), [confirm, setConfirm] = useState(false);
  const analyses = useQuery({ queryKey: ["client-analyses", client.id], queryFn: () => apiGet<Analysis[]>(`/clients/${client.id}/analyses`) });
  const refresh = () => cache.invalidateQueries({ queryKey: ["clients"] });
  const fail = (e: Error) => { toast.error("That did not work", { description: e.message }); };
  const update = useMutation({ mutationFn: (body: Partial<Client>) => apiPatch<Client>(`/clients/${client.id}`, body), onSuccess: () => { refresh(); toast.success("Client updated"); }, onError: fail });
  const addNote = useMutation({ mutationFn: () => apiPost(`/clients/${client.id}/notes`, { text: note }), onSuccess: () => { setNote(""); refresh(); }, onError: fail });
  const remove = useMutation({ mutationFn: () => apiDelete(`/clients/${client.id}`), onSuccess: () => { refresh(); onDeleted(); toast.success("Client deleted"); }, onError: fail });
  const { name, email, phone, target_field, intake_term } = client;
  const [initial, setInitial] = useState({ name, email, phone, target_field, intake_term });
  useEffect(() => setInitial({ name, email, phone, target_field, intake_term }), [name, email, phone, target_field, intake_term]);
  return (
    <div className="space-y-6" data-testid="client-detail">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">{client.name}</h2>
        <div className="flex flex-wrap gap-2"><ButtonLink size="sm" to={`/financial-planner?client=${client.id}`} data-testid="client-run-analysis">Run an analysis</ButtonLink><Button size="sm" variant="outline" onClick={() => update.mutate({ status: client.status === "active" ? "archived" : "active" })}>{client.status === "active" ? "Archive" : "Make active"}</Button></div></div>
      <section className="rounded-xl border border-slate-800/90 bg-card p-4"><DetailsForm initial={initial} submit="Save details" busy={update.isPending} onSubmit={(d) => update.mutate(d)} /></section>
      <section><h3 className="mb-2 font-bold">Analyses</h3>{analyses.isError ? <Problem error={analyses.error} /> : !analyses.data ? <Loading /> : analyses.data.length ? <AnalysisList items={analyses.data} /> : <p className="text-sm text-muted-foreground">None yet. Run an analysis and save it to this client.</p>}</section>
      <section><h3 className="mb-2 font-bold">Notes</h3>
        <form onSubmit={(e) => { e.preventDefault(); addNote.mutate(); }} className="space-y-2"><Textarea aria-label="New note" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} data-testid="client-note-input" /><Button type="submit" size="sm" variant="outline" disabled={!note.trim() || addNote.isPending} data-testid="client-note-add">Add note</Button></form>
        <ul className="mt-3 space-y-2">{[...client.notes].reverse().map((n) => <li key={n.id} className="rounded-lg bg-[#111C2E] p-3 text-sm whitespace-pre-line">{n.text}<div className="mt-1 text-xs text-muted-foreground">{shortDate(n.created_at)}</div></li>)}</ul></section>
      <section className="border-t border-slate-800 pt-4">{confirm ? <div className="flex flex-wrap items-center gap-2 text-sm">Delete this client and their notes? Saved analyses stay in My Analyses.<Button size="sm" variant="destructive" onClick={() => remove.mutate()}>Delete client</Button><Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Keep</Button></div> : <Button size="sm" variant="destructive" onClick={() => setConfirm(true)}>Delete client</Button>}</section>
    </div>
  );
}

const WAITING: Record<string, [string, string]> = {
  pending: ["Your application is being reviewed", "An administrator checks every consultant before client records unlock. The catalog and the planner work in the meantime."],
  rejected: ["Your application was not approved", "Contact the administrator if you think this is a mistake."], suspended: ["Your consultant access is paused", "Contact the administrator to restore it. Your client records are kept."],
  revoked: ["Your consultant access was removed", "Contact the administrator if you think this is a mistake."],
};

export default function ConsultantWorkspace() {
  const { me, isConsultant, isError, error } = useMe();
  const cache = useQueryClient();
  const [selected, setSelected] = useState(""), [adding, setAdding] = useState(false), [status, setStatus] = useState("active");
  const q = useQuery({ queryKey: ["clients"], queryFn: () => apiGet<Client[]>("/clients"), enabled: isConsultant });
  const create = useMutation({ mutationFn: (d: Details) => apiPost<Client>("/clients", d), onSuccess: (c) => { cache.invalidateQueries({ queryKey: ["clients"] }); setAdding(false); setSelected(c.id); toast.success("Client added"); }, onError: (e) => toast.error("Could not add the client", { description: e.message }) });
  if (isError) return <Page title="Consultant workspace"><Problem error={error} /></Page>;
  if (!me) return <Page title="Consultant workspace"><Loading /></Page>;
  if (!isConsultant) { const [title, body] = WAITING[me.verification_status] ?? ["This workspace is for verified consultants", "Choose the consultant pathway when you create an account to apply."]; return <Page title="Consultant workspace" testid="consultant-locked"><Empty title={title} action={<ButtonLink to="/programs">Browse programs</ButtonLink>}>{body}</Empty></Page>; }
  const list = (q.data ?? []).filter((c) => c.status === status), client = q.data?.find((c) => c.id === selected);
  return (
    <Page title={me.agency_name || "Consultant workspace"} lead="Only you can see these clients." testid="consultant-page" action={<Button size="sm" onClick={() => { setAdding(true); setSelected(""); }} data-testid="client-add-button">Add client</Button>}>
      <div className="grid gap-6 lg:grid-cols-[17rem_1fr]">
        <aside><Label htmlFor="client-status" className="sr-only">Show</Label><NativeSelect id="client-status" value={status} onChange={(e) => setStatus(e.target.value)} className="mb-3"><option value="active">Active clients</option><option value="archived">Archived clients</option></NativeSelect>
          {q.isError ? <Problem error={q.error} /> : !q.data ? <Loading /> : <ul className="space-y-1.5">{list.map((c) => <li key={c.id}><button type="button" aria-current={c.id === selected} onClick={() => { setSelected(c.id); setAdding(false); }} className={cn("w-full cursor-pointer rounded-lg border px-3 py-2 text-left text-sm", c.id === selected ? "border-accent/60 bg-accent/10" : "border-slate-800 hover:border-slate-700")}><span className="font-medium">{c.name}</span><span className="block text-xs text-muted-foreground">{[c.target_field, c.intake_term].filter(Boolean).join(", ") || "No details yet"}</span></button></li>)}{!list.length && <li className="text-sm text-muted-foreground">No {status} clients.</li>}</ul>}</aside>
        <div className="min-w-0">{adding ? <section className="rounded-xl border border-slate-800/90 bg-card p-4"><h2 className="mb-3 font-bold">New client</h2><DetailsForm initial={BLANK} submit="Add client" busy={create.isPending} onSubmit={(d) => create.mutate(d)} /></section> : client ? <ClientDetail key={client.id} client={client} onDeleted={() => setSelected("")} /> : <Empty title={q.data?.length ? "Choose a client" : "Add your first client"} action={!q.data?.length && <Button onClick={() => setAdding(true)}>Add client</Button>}>Their details, notes and analyses open here.</Empty>}</div>
      </div>
    </Page>
  );
}
