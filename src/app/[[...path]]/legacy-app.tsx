"use client";

import dynamic from "next/dynamic";

const LegacyApp = dynamic(
  () => import("../../App").then((module) => module.App),
  {
    ssr: false,
    loading: () => <main className="next-loading" aria-label="Loading Hush" />,
  },
);

export function LegacyAppClient() {
  return <LegacyApp />;
}

