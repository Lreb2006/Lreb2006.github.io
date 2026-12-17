import { getCollection } from "astro:content";
import { createMarkdownProcessor } from "@astrojs/markdown-remark";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import { dynamicSearchText, dynamicSlug, sortDynamics } from "./dynamic-utils";
import { resolveImageUrl } from "./image-manifest";

export type DynamicEntryData = {
	id: string;
	published: number;
	html: string;
	lang: string;
	images: Array<{ alt: string; src: string; title?: string }>;
	searchText: string;
	pinned: boolean;
	location: string;
	machine?: boolean;
};

const parser = unified().use(remarkParse);

export async function getDynamicData(): Promise<DynamicEntryData[]> {
	const processor = await createMarkdownProcessor();
	const dynamics = sortDynamics(await getCollection("dynamic"));
	return Promise.all(
		dynamics.map(async (entry) => {
			const images: DynamicEntryData["images"] = [];
			const body = entry.body || "";
			let markdown = "";
			let offset = 0;
			const tree = parser.parse(body);
			const definitions = new Map<string, { url: string; title?: string | null }>();
			visit(tree, "definition", (node) => {
				definitions.set(node.identifier, node);
			});
			visit(tree, (node) => {
				if (node.type !== "image" && node.type !== "imageReference") return;
				const image = node.type === "image" ? node : definitions.get(node.identifier);
				if (!image || !node.position) return;
				images.push({
					alt: node.alt || "",
					src: resolveImageUrl(image.url),
					...(image.title ? { title: image.title } : {}),
				});
				markdown += body.slice(offset, node.position.start.offset);
				offset = node.position.end.offset!;
			});
			markdown += body.slice(offset);
			const rendered = await processor.render(markdown);
			return {
				id: dynamicSlug(entry.id),
				published: entry.data.published.getTime(),
				html: rendered.code,
				lang: (entry.data.lang || "zh-CN").replace("_", "-"),
				images,
				searchText: dynamicSearchText(entry),
				pinned: entry.data.pinned || false,
				location: entry.data.location.trim(),
			};
		}),
	);
}
