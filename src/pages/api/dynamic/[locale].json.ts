import type { GetStaticPaths } from "astro";
import { languages } from "@/i18n/locale-routes";
import { getDynamicData } from "@/utils/dynamic-data";

// Keep old localized feed URLs working for cached clients, always with originals.
export const getStaticPaths: GetStaticPaths = () =>
	languages.map((locale) => ({ params: { locale } }));

export async function GET(): Promise<Response> {
	return Response.json(await getDynamicData());
}
