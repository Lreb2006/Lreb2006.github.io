import { getCollection } from "astro:content";
import { resolveImageUrl } from "./image-manifest";
import { renderDynamics, type DynamicEntryData } from "./render-dynamics";

export type { DynamicEntryData } from "./render-dynamics";

export async function getDynamicData(): Promise<DynamicEntryData[]> {
	return renderDynamics(await getCollection("dynamic"), resolveImageUrl);
}
