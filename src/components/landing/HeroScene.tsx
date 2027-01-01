"use client";

import Image from "next/image";

export default function HeroScene() {
  return (
    <div className="group relative h-full w-full overflow-hidden rounded-xl border border-[#2a2a2f] bg-[#0b0b0d] shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
      <Image
        src="/hero-house.jpg"
        alt="Modern architectural residence"
        fill
        priority
        sizes="(max-width: 1024px) 100vw, 58vw"
        className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a0a0c]/60 via-transparent to-[#0a0a0c]/15" />
      <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-white/10" />
    </div>
  );
}
