import type { SiteConfig } from "../types/siteConfig";

// Chinese interfaces show each author's original text, including foreign-language posts.
export function useOriginalContent(locale?: string): boolean {
	return locale === "zh_CN" || locale === "zh_TW";
}

export const googleTranslateLabels: Partial<Record<SiteConfig["lang"], string>> = {
	en: "Translate with Google",
	ru: "Перевести в Google",
	fr: "Traduire avec Google",
	es: "Traducir con Google",
	de: "Mit Google übersetzen",
	ja: "Google 翻訳で見る",
	ko: "Google 번역으로 보기",
};

export const untranslatedTags: ReadonlySet<string> = new Set([
	"code",
	"pre",
	"script",
	"style",
	"template",
	"svg",
	"math",
	"iframe",
	"input",
	"select",
	"textarea",
	"button",
]);

export const untranslatedClasses: ReadonlySet<string> = new Set([
	"anchor",
	"katex",
	"katex-display",
	"expressive-code",
	"mermaid",
]);

export function skipArticleElement(
	tag: string,
	classes: Iterable<string>,
): boolean {
	return (
		untranslatedTags.has(tag) ||
		Array.from(classes).some((name) => untranslatedClasses.has(name))
	);
}

export function isArticleText(value: string): boolean {
	return /\p{L}/u.test(value);
}
