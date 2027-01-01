"use client";

import { use, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Navbar, Loading } from "@/components/ui";
import type { DesignState } from "@/lib/types";

const Viewer3D = dynamic(() => import("@/components/Viewer3D"), { ssr: false, loading: () => <Loading label="Loading shared model…" /> });

export default function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [data, setData] = useState<{ project: { name: string; buildingType: string }; design: DesignState } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const r = await fetch(`/api/share/${token}`);
      const j = await r.json();
      if (!j.success) { setError(j.error || "Invalid link"); return; }
      setData({ project: j.data.project, design: j.data.design });
    })();
  }, [token]);

  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="mx-auto max-w-7xl px-5 py-6">
        {error ? (
          <div className="panel rounded-lg p-8 text-center text-sm text-red-300">{error} <Link href="/" className="ml-2 underline">Home</Link></div>
        ) : !data ? <Loading label="Loading client review…" /> : !data.design ? (
          <div className="panel rounded-lg p-8 text-center text-sm">This project has no saved design yet.</div>
        ) : (
          <>
            <h1 className="text-2xl font-semibold">{data.project.name}</h1>
            <p className="mb-4 text-sm text-[#a8a6a0]">Client review · {data.project.buildingType} · read-only shared snapshot</p>
            <Viewer3D design={data.design} height={600} />
          </>
        )}
      </div>
    </div>
  );
}
