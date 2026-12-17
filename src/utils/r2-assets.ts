import type { ImageMetadata } from "astro";
import { resolveImageUrl } from "./image-manifest";

const R2_BASE_URL = "https://assets.charlore.cn";

export function r2Asset(key: string): string {
	return resolveImageUrl(
		`${R2_BASE_URL}/${key.split("/").map(encodeURIComponent).join("/")}`,
	);
}

// Keep local dimensions while resolving optimized R2 images.
export function r2Image(image: ImageMetadata, filename: string): ImageMetadata {
	const src = r2Asset(`images/charlore/${filename}`);
	return {
		...image,
		src,
		format: src.endsWith(".webp") ? "webp" : image.format,
	};
}

// Match only the immutable derivatives produced by image-pipeline --hero.
export function heroVariant(filename: string, width: number) {
	const key = `${R2_BASE_URL}/images/charlore/${filename}?w=${width}`;
	const url = resolveImageUrl(key);
	return url === key ? undefined : url;
}

export function heroSrcset(filename: string, original: ImageMetadata): string {
	const widths = filename === "home-aquarium.webp" ? [960, 1280, 1600, 1920] : [768];
	const candidates: string[] = [];
	for (const width of widths) {
		const url = heroVariant(filename, width);
		if (url && width < original.width) candidates.push(`${url} ${width}w`);
	}
	candidates.push(`${original.src} ${original.width}w`);
	return candidates.join(", ");
}

export const homeHeroSizes = "max(calc(100vw - 260px), calc(150svh - 150px))";
export const innerHeroSizes = "max(100vw, 138svh)";
