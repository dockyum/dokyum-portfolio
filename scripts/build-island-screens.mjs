// Builds the small pictures the island landing loads first: the screen on each site in the 3D world and the thumbnail in
// its panel. Each source is scaled to 768 px on its long side (never enlarged) and written as WebP, quality 80, to
// public/island/screens/, with the sizes recorded in src/island/screens.json. The story sheet and the project pages keep
// using the originals.
//
// Run it after changing a card or lab image: node scripts/build-island-screens.mjs
// sharp is the copy Next.js installs for its own image pipeline, so the project needs no extra dependency.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "package.json"));
const sharp = createRequire(require.resolve("next/package.json"))("sharp");

const LONG_SIDE = 768;
const QUALITY = 80;

// output name -> source under public/. Project cards keep the project slug; lab shots get a "lab-" prefix, because
// Touchpoint is both a project (card) and a lab entry (shot).
const sources = {
  snode: "assets/projects/snode/card.jpg",
  coffeeting: "assets/projects/coffeeting/card.jpg",
  "matching-admin": "assets/projects/matching-admin/card-anonymized.png",
  moum: "assets/projects/moum/card.png",
  butlerlee: "assets/projects/butlerlee/card.png",
  touchpoint: "assets/projects/touchpoint/card.jpg",
  "lab-touchpoint": "assets/lab/touchpoint.jpg",
  "lab-hidden-local": "assets/lab/hidden-local.jpg",
  "lab-drone-gesture-dss": "assets/lab/drone-gesture-dss.jpg",
  "lab-regression-dss": "assets/lab/regression-dss.jpg",
};

const outDir = join(root, "public/island/screens");
mkdirSync(outDir, { recursive: true });

const manifest = {};
for (const [name, source] of Object.entries(sources)) {
  const { width, height, size } = await sharp(join(root, "public", source))
    .resize({ width: LONG_SIDE, height: LONG_SIDE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: QUALITY })
    .toFile(join(outDir, `${name}.webp`));

  manifest[name] = { source, width, height };
  console.log(`${name}.webp ${width}x${height} ${(size / 1024).toFixed(1)} KB <- ${source}`);
}

writeFileSync(join(root, "src/island/screens.json"), `${JSON.stringify(manifest, null, 2)}\n`);
