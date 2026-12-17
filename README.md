# dokyum kim — Product Portfolio

제품 너머 병목까지 찾아, 사업이 성장하는 구조를 만드는 dokyum kim의 포트폴리오입니다.

Live site: https://dokyum-portfolio.vercel.app

## Stack

- Next.js 16.3.3 (native App Router)
- React 19.2.6
- TypeScript 5.9
- pnpm 11
- Upstash Redis for the anonymous visitor counter

## Local setup

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

개발 서버는 기본적으로 `http://localhost:3000`에서 실행됩니다.

## Environment variables

`.env.local`에 다음 값을 설정합니다.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | canonical URL과 소셜 메타데이터에 사용할 사이트 주소 |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST endpoint |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST 인증 토큰 |
| `TWIN_API_URL` | ai-twin 호스트. 비우면 `/work`의 Ask docky 채팅이 렌더되지 않습니다 |
| `TWIN_PROXY_SECRET` | 선택. ai-twin 프록시 호출을 식별하는 공유 시크릿 |
| `ASK_MODEL` | 선택. `/api/ask`가 부를 AI Gateway 모델. 기본 `openai/gpt-5-mini`(무료 등급). Anthropic 모델은 Gateway 크레딧이 필요합니다 |

`NEXT_PUBLIC_SITE_URL`이 없으면 Vercel의 `VERCEL_PROJECT_PRODUCTION_URL`을 사용하고, 그 값도 없으면 `http://localhost:3000`을 사용합니다.

## Routes

- `/` — 포트폴리오 홈. 프로젝트 현장이 놓인 3D 섬(three.js r170, `src/island/engine.js`)이며 질문 입력창은 `/api/ask`를 씁니다. `?view=<slug>`, `?hour=`, `?intro=`, `?q=high|low`, `?story=1&slide=n` 쿼리를 받습니다
  - 섬의 현장 스크린과 패널 썸네일은 카드·랩 이미지를 줄인 `public/island/screens/*.webp`를 씁니다. 카드나 랩 이미지를 바꾸면 `node scripts/build-island-screens.mjs`로 다시 만듭니다
- `/work` — 프로젝트 목록(시간 순서 카드)
- `/career` — 경력 및 타임라인
- `/work/snode`
- `/work/coffeeting`
- `/work/matching-admin`
- `/work/moum`
- `/work/butlerlee`
- `/work/touchpoint`
- `/api/visitors` — 익명 방문자 수 API
- `/api/chat` — ai-twin 프록시 (`/work`의 Ask docky 채팅)
- `/api/ask` — 포트폴리오 콘텐츠만 근거로 답하는 질문 API. `{ question, history? }` → `{ answer, grounded, slugs }`. 방문자당 시간 20회, 사이트 하루 400회

- `/dokyum-kim-portfolio.pdf` — 포트폴리오 PDF

## Verification

```bash
pnpm verify
```

`/api/ask` 답변 판정(실제 모델 호출, 12문항: 숫자가 사이트 문구에 있는지, 사이트에 없는 질문을 모른다고 하는지):

```bash
vercel env pull .env.local   # VERCEL_OIDC_TOKEN
set -a; . ./.env.local; set +a
ASK_EVAL=1 pnpm vitest run src/ask/answer.eval.test.ts
```

## Privacy

이 저장소에는 이력서와 전화번호를 포함하지 않습니다.
