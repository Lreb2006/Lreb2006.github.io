import { isArticleText, untranslatedClasses, untranslatedTags } from "@/i18n/article-translation";
import { normalizeSiteLang } from "@/utils/site-config-utils";

// Limit both Google's input length and the encoded URL. Split long entries
// at natural boundaries where possible, without breaking surrogate pairs.
function chunks(text: string): string[] {
	const parts: string[] = [];
	let part = "";
	let size = 0;
	let boundary = 0;
	for (const char of text) {
		const encoded = encodeURIComponent(char).length;
		if (size + encoded > 6000 || part.length + char.length > 4500) {
			const cut = boundary > part.length / 2 ? boundary : part.length;
			parts.push(part.slice(0, cut));
			part = part.slice(cut);
			size = encodeURIComponent(part).length;
			boundary = 0;
		}
		part += char;
		size += encoded;
		if (/[\s。！？.!?]/u.test(char)) boundary = part.length;
	}
	if (part) parts.push(part);
	return parts;
}

export function attachTranslation(root: HTMLElement, content: HTMLElement) {
	const controls = root.querySelector<HTMLElement>("[data-google-target]");
	const target = controls?.dataset.googleTarget;
	const link = controls?.querySelector("a");
	if (!controls || !link || !target) return;

	// Only read this entry's body, never the header, geotag or comments.
	const body = content.cloneNode(true) as HTMLElement;
	const omit = [
		...untranslatedTags,
		...Array.from(untranslatedClasses, (name) => "." + name),
		"[translate=no]", "[hidden]",
	];
	for (const node of body.querySelectorAll(omit.join(","))) node.remove();
	for (const node of body.querySelectorAll("br,p,li,div,blockquote,h1,h2,h3,h4,h5,h6"))
		node.after("\n");
	const text = body.textContent?.trim() ?? "";
	if (target === normalizeSiteLang(content.lang) || !isArticleText(text)) {
		controls.remove();
		return;
	}

	const parts = chunks(text);
	controls.replaceChildren();
	for (const [index, part] of parts.entries()) {
		const button = link.cloneNode(true) as HTMLAnchorElement;
		const query = new URLSearchParams({ sl: "auto", tl: target, text: part, op: "translate" });
		button.href = "https://translate.google.com/?" + query;
		if (parts.length > 1) button.append(` (${index + 1}/${parts.length})`);
		controls.append(button);
	}
}
