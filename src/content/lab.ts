import type { ProjectSlug } from "./projects";

/** A small personal project shown in the island's lab village. */
export type LabProject = {
  slug: string;
  name: string;
  year: string;
  tagline: string;
  stack: readonly string[];
  image: string;
  link: string;
  /** Set when the project also has a case study; the island then shows that project's own copy. */
  projectSlug?: ProjectSlug;
};

export const labProjects = [
  {
    slug: "touchpoint",
    name: "Touchpoint",
    year: "2026–NOW",
    tagline: "유료 미팅 링크를 프로필 하나로 파는 제품. 일정과 결제를 붙였다.",
    stack: ["Next.js", "Supabase", "Vercel"],
    image: "assets/lab/touchpoint.jpg",
    link: "https://touchpoint.bio",
    projectSlug: "touchpoint",
  },
  {
    slug: "hidden-local",
    name: "Hidden Local",
    year: "2026",
    tagline: "관광지 말고 제주의 숨은 곳을, 소수의 혼성 그룹에게 연다.",
    stack: ["Next.js", "Vercel"],
    image: "assets/lab/hidden-local.jpg",
    link: "https://hidden-local.vercel.app",
  },
  {
    slug: "drone-gesture-dss",
    name: "Drone Gesture DSS",
    year: "2021",
    tagline: "손동작으로 DJI Tello를 조종한다. MediaPipe로 랜드마크를 뽑고 TFLite로 분류한다.",
    stack: ["Python", "MediaPipe", "TFLite"],
    image: "assets/lab/drone-gesture-dss.jpg",
    link: "https://github.com/dockyum/drone-gesture-dss",
  },
  {
    slug: "regression-dss",
    name: "Regression DSS",
    year: "2021",
    tagline: "제조사별 실린더 수와 CO2 배출량의 관계를 회귀로 본다.",
    stack: ["Python", "scikit-learn", "Jupyter"],
    image: "assets/lab/regression-dss.jpg",
    link: "https://github.com/dockyum/regression-dss",
  },
] as const satisfies readonly LabProject[];
