import { useQuery } from "@tanstack/react-query";
import AnalysisList from "@/components/finance/AnalysisList";
import { Empty, Loading, Page, Problem } from "@/components/shared/Page";
import { ButtonLink } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import type { Analysis } from "@/types";

export default function MyAnalyses() {
  const q = useQuery({ queryKey: ["analyses"], queryFn: () => apiGet<Analysis[]>("/analyses") });
  return (
    <Page title="My analyses" lead="Each one keeps the numbers as they were on the day you saved it." action={<ButtonLink size="sm" to="/financial-planner">New analysis</ButtonLink>} testid="my-analyses-page">
      {q.isError ? <Problem error={q.error} retry={() => q.refetch()} /> : !q.data ? <Loading /> : q.data.length ? <AnalysisList items={q.data} /> : <Empty title="No saved analyses" action={<ButtonLink to="/financial-planner">Open the planner</ButtonLink>}>Run the numbers on a program, then choose Save analysis.</Empty>}
    </Page>
  );
}
