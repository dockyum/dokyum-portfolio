import { IslandLanding } from "@/components/island/island-landing";
import { buildIslandData, islandHeadline } from "@/island/data";

import "@/island/island.css";

export default function HomePage() {
  return <IslandLanding data={buildIslandData()} headline={islandHeadline} />;
}
