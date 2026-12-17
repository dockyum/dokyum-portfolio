import Link from "next/link";

export default function NotFound() {
  return (
    <main className="not-found-page">
      <div className="not-found-card">
        <p>404</p>
        <h1>프로젝트를 찾을 수 없습니다.</h1>
        <Link href="/">전체 프로젝트로 돌아가기 →</Link>
      </div>
    </main>
  );
}
