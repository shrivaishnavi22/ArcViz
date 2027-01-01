"use client";

import { use, useEffect, useState } from "react";
import { Navbar, PageShell, Loading, ProjectNav } from "@/components/ui";
import BudgetPanel from "@/components/BudgetPanel";

export default function BudgetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [project, setProject] = useState<{ estimatedBudget: number; name: string } | null>(null);

  useEffect(() => {
    (async () => {
      const r = await fetch(`/api/projects/${id}`);
      const j = await r.json();
      if (j.success) setProject(j.data.project);
    })();
  }, [id]);

  if (!project) return <div className="min-h-screen"><Navbar /><div className="mx-auto max-w-7xl px-5 py-6"><Loading /></div></div>;

  return (
    <div className="min-h-screen">
      <Navbar />
      <PageShell title="Budget & Material Intelligence" sub={`${project.name} — quantities computed from real geometry; prices editable; estimates labeled as estimates.`}>
        <ProjectNav id={id} />
        <BudgetPanel projectId={id} budgetLimit={Number(project.estimatedBudget)} />
      </PageShell>
    </div>
  );
}
