import type { Metadata } from "next";

import { CareerTimeline } from "@/components/career/career-timeline";
import { careerEntries, educationEntries, independentEntries } from "@/content/career";

export const metadata: Metadata = {
  title: "커리어",
  description: "제품과 운영을 함께 설계해 온 dokyum kim의 커리어 타임라인입니다.",
  alternates: {
    canonical: "/career",
  },
};

export default function CareerPage() {
  return (
    <main className="career-page">
      <div className="page-wrap">
        <header className="career-hero">
          <p className="page-eyebrow career-hero-kicker">
            <b aria-hidden="true" />
            CAREER / PRODUCT / OPERATIONS
          </p>
          <h1>2018 — NOW</h1>
          <p className="career-hero-summary">
            운영 병목을 제품으로 바꾸고, 비용과 매출을 숫자로 증명해 왔습니다.
          </p>
        </header>

        <CareerTimeline
          careers={careerEntries}
          independent={independentEntries}
          education={educationEntries}
        />

        <section className="career-cta" aria-labelledby="career-cta-heading">
          <p className="career-section-kicker">LET&apos;S WORK TOGETHER</p>
          <h2 id="career-cta-heading">함께 풀어볼 문제가 있나요?</h2>
          <a href="mailto:snfltptkd91@gmail.com">
            이메일로 연락하기 <span aria-hidden="true">↗</span>
          </a>
        </section>
      </div>
    </main>
  );
}
