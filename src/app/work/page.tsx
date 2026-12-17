import type { Metadata } from "next";

import { AskDocky } from "@/components/landing/ask-docky";
import { AskDockyTrigger } from "@/components/landing/ask-docky-trigger";
import { ProjectList } from "@/components/work/project-list";
import { projects } from "@/content/projects";

export const metadata: Metadata = {
  title: "WORK",
  alternates: {
    canonical: "/work",
  },
};

export default function WorkPage() {
  const twinConnected = Boolean(process.env.TWIN_API_URL);

  return (
    <main className="landing-page">
      <div className="page-wrap">
        <ProjectList projects={projects} />
        {twinConnected ? <AskDocky /> : null}
      </div>
      {twinConnected ? <AskDockyTrigger /> : null}
    </main>
  );
}
