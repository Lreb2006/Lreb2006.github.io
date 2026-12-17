import type { DynamicEntryData } from "./render-dynamics";
import { fetchWithDedup } from "./fetch-dedup";

type LiveFeed = {
	version: number;
	revisions: string[];
	entries: DynamicEntryData[];
};

function isValid(entry: DynamicEntryData): boolean {
	return Boolean(entry && typeof entry.id === "string" &&
		Number.isFinite(entry.published) && typeof entry.html === "string" &&
		typeof entry.searchText === "string" && typeof entry.location === "string" &&
		Array.isArray(entry.images) && entry.images.every((image) => typeof image?.src === "string"));
}

let pending: Promise<LiveFeed> | undefined;

async function liveFeed(): Promise<LiveFeed> {
	// The asset CDN overrides R2's no-store header with a one-day cache.
	// Share a key for nearby requests, never for an entire deployment.
	const windowId = Math.floor(Date.now() / 5000);
	const response = await fetch("/api/live/dynamic.json?v=" + windowId, {
		cache: "no-store",
		signal: AbortSignal.timeout(3500),
	});
	if (!response.ok) throw new Error("Feed unavailable");
	return response.json();
}

export async function fetchDynamics(
	source: string,
	revision?: string,
): Promise<DynamicEntryData[]> {
	// Only the original local feed can use the Vercel same-origin proxy.
	if (source === "/api/dynamic.json" && revision) {
		try {
			pending ??= liveFeed().finally(() => { pending = undefined; });
			const feed = await pending;
			// Never let an older R2 snapshot mask a newer build or a manual deletion.
			if (feed.version === 1 && Array.isArray(feed.revisions) &&
				feed.revisions.includes(revision) && Array.isArray(feed.entries) &&
				feed.entries.every(isValid)) return feed.entries;
		} catch {
			// A cold proxy, a timeout or an invalid response uses the built-in feed.
		}
	}
	return fetchWithDedup<DynamicEntryData[]>(source);
}
