// Program & university discovery with filters, sort, load-more — and demo-data
// labels everywhere. Public: browsing needs no account.
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Filter, Loader2, MapPin, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ProgramCard from "@/components/programs/ProgramCard";
import { Problem } from "@/components/shared/Page";
import { MetaBadges } from "@/components/shared/Badges";
import { apiGet } from "@/lib/api";
import { useDebounced } from "@/lib/debounce";
import type { ProgramList, University } from "@/types";

const SORTS: { value: string; label: string }[] = [
  { value: "ranking", label: "Real data first" },
  { value: "tuition_asc", label: "Tuition: low to high" },
  { value: "salary_desc", label: "Salary: high to low" },
  { value: "duration_asc", label: "Shortest first" },
  { value: "name", label: "Name A–Z" },
];
const PAGE = 24;

function FilterSelect({
  label,
  value,
  onChange,
  options,
  testid,
  allLabel,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  testid: string;
  allLabel?: string;
}) {
  return (
    <div>
      <Label className="overline-label">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger size="sm" aria-label={label} className="mt-1 w-full" data-testid={testid}>
          <SelectValue>{(v: string) => (v ? options.find((o) => o.value === v)?.label ?? v : allLabel)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {allLabel && <SelectItem value="">{allLabel}</SelectItem>}
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function numParam(v: string): number | undefined {
  const n = Number(v);
  return v !== "" && Number.isFinite(n) && n > 0 ? n : undefined;
}

export default function ProgramDiscovery() {
  const [search, setSearch] = useSearchParams();
  const [tab, setTab] = useState("programs");
  const [q, setQ] = useState("");
  const [field, setField] = useState("");
  const [state, setState] = useState("");
  const [uniType, setUniType] = useState("");
  const [data, setData] = useState("");
  const [maxTuition, setMaxTuition] = useState("");
  const [minSalary, setMinSalary] = useState("");
  const [sort, setSort] = useState("ranking");
  const universityId = search.get("university_id") ?? "";
  const setUniversityId = (id: string) => setSearch(id ? { university_id: id } : {}, { replace: true });

  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (field) params.set("field", field);
  if (state) params.set("state", state);
  if (uniType) params.set("uni_type", uniType);
  if (data) params.set("data", data);
  if (universityId) params.set("university_id", universityId);
  const maxT = numParam(maxTuition);
  const minS = numParam(minSalary);
  if (maxT) params.set("max_tuition", String(maxT));
  if (minS) params.set("min_salary", String(minS));
  params.set("sort", sort);

  const filters = useDebounced(params.toString(), 250);
  const listQuery = useInfiniteQuery({
    queryKey: ["programs", filters],
    queryFn: ({ pageParam }) => apiGet<ProgramList>(`/programs?${filters}&limit=${PAGE}&offset=${pageParam}`),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (pages.length * PAGE < last.total ? pages.length * PAGE : undefined),
    placeholderData: keepPreviousData,
  });

  const fieldsQuery = useQuery({ queryKey: ["program-fields"], queryFn: () => apiGet<string[]>("/programs/fields") });
  const unisQuery = useQuery({ queryKey: ["universities", 300], queryFn: () => apiGet<University[]>("/universities?limit=300") });
  const states = useMemo(
    () => Array.from(new Set((unisQuery.data ?? []).map((u) => u.state))).sort(),
    [unisQuery.data],
  );

  const items = listQuery.data?.pages.flatMap((p) => p.items) ?? [];
  const total = listQuery.data?.pages[0].total ?? 0;

  const resetFilters = () => {
    setQ(""); setField(""); setState(""); setUniType(""); setData(""); setMaxTuition(""); setMinSalary("");
    setSort("ranking"); setUniversityId("");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8" data-testid="program-discovery-page">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">Program discovery</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {total} STEM programs. Cards marked "Sourced" use real published costs. Cards marked "Demo data" are invented universities for trying the tool.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={resetFilters} data-testid="discovery-reset-button">
          <RotateCcw className="h-4 w-4" /> Reset filters
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mt-6">
        <TabsList data-testid="discovery-tabs">
          <TabsTrigger value="programs">Programs</TabsTrigger>
          <TabsTrigger value="universities">Universities</TabsTrigger>
        </TabsList>

        <TabsContent value="programs" className="mt-4">
          <div className="rounded-xl border border-slate-800/90 bg-card p-4" data-testid="discovery-filters">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-48 flex-1">
                <Label htmlFor="filter-q" className="overline-label">Search</Label>
                <Input id="filter-q" placeholder="Program, university or city…" value={q} onChange={(e) => { setQ(e.target.value); }} className="mt-1" data-testid="filter-search-input" />
              </div>
              <div className="w-36">
                <FilterSelect
                  label="Data" value={data} onChange={setData}
                  options={[{ value: "real", label: "Real only" }, { value: "demo", label: "Demo only" }]}
                  allLabel="All data" testid="filter-data-select"
                />
              </div>
              <div className="w-40">
                <FilterSelect
                  label="Field" value={field} onChange={(v) => { setField(v); }}
                  options={(fieldsQuery.data ?? []).map((f) => ({ value: f, label: f }))}
                  allLabel="All fields" testid="filter-field-select"
                />
              </div>
              <div className="w-40">
                <FilterSelect
                  label="State" value={state} onChange={(v) => { setState(v); }}
                  options={states.map((s) => ({ value: s, label: s }))}
                  allLabel="All states" testid="filter-state-select"
                />
              </div>
              <div className="w-36">
                <FilterSelect
                  label="Type" value={uniType} onChange={(v) => { setUniType(v); }}
                  options={[{ value: "public", label: "Public" }, { value: "private", label: "Private" }]}
                  allLabel="All types" testid="filter-type-select"
                />
              </div>
              <div className="w-36">
                <Label htmlFor="filter-tuition" className="overline-label">Tuition up to</Label>
                <Input id="filter-tuition" type="number" min="0" placeholder="Any $" value={maxTuition} onChange={(e) => { setMaxTuition(e.target.value); }} className="num mt-1" data-testid="filter-max-tuition-input" />
              </div>
              <div className="w-36">
                <Label htmlFor="filter-salary" className="overline-label">Salary from</Label>
                <Input id="filter-salary" type="number" min="0" placeholder="Any $" value={minSalary} onChange={(e) => { setMinSalary(e.target.value); }} className="num mt-1" data-testid="filter-min-salary-input" />
              </div>
              <div className="w-44">
                <FilterSelect
                  label="Sort" value={sort} onChange={(v) => { setSort(v); }}
                  options={SORTS} testid="filter-sort-select"
                />
              </div>
              {universityId && (
                <Button variant="secondary" size="sm" onClick={() => setUniversityId("")} data-testid="filter-university-clear">
                  Clear university filter
                </Button>
              )}
            </div>
          </div>

          {listQuery.isError ? <div className="mt-4"><Problem error={listQuery.error} retry={() => listQuery.refetch()} /></div> : listQuery.isLoading ? (
            <div className="flex items-center gap-2 py-16 text-muted-foreground" data-testid="discovery-loading">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading programs
            </div>
          ) : (
            <>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="program-grid">
                {items.map((p) => <ProgramCard key={p.id} program={p} />)}
              </div>
              {items.length === 0 && (
                <p className="py-16 text-center text-muted-foreground" data-testid="discovery-empty">
                  No programs match these filters. <Filter className="inline h-4 w-4" /> Reset and try again.
                </p>
              )}
              {items.length < total && (
                <div className="mt-6 text-center">
                  <Button variant="outline" disabled={listQuery.isFetchingNextPage} onClick={() => listQuery.fetchNextPage()} data-testid="discovery-load-more">
                    Load more ({total - items.length} left)
                  </Button>
                </div>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="universities" className="mt-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="university-grid">
            {(unisQuery.data ?? []).map((u) => (
              <article key={u.id} className="rounded-xl border border-slate-800/90 bg-card p-4 transition-all duration-200 hover:-translate-y-1" data-testid={`university-card-${u.id}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-heading text-base font-bold">{u.name}</h3>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="h-3 w-3" /> {u.city}, {u.state} · {u.type}
                    </p>
                  </div>
                  <MetaBadges meta={u.meta} compact />
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{u.meta.verification === "demo" ? "Demo rank" : "Rank"} <span className="num text-foreground">{u.ranking >= 999 ? "n/a" : `#${u.ranking}`}</span></span>
                  <span className="text-muted-foreground">Acceptance <span className="num text-foreground">{u.acceptance_rate == null ? "n/a" : `${Math.round(u.acceptance_rate * 100)}%`}</span></span>
                  <Button size="xs" variant="outline" onClick={() => { setUniversityId(u.id); setTab("programs"); }} data-testid={`university-view-programs-${u.id}`}>
                    Programs
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
