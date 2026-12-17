import { dynamicConfig, siteConfig } from "@/config";
import { activeLocale } from "@/i18n/locale-routes";
import { useOriginalContent } from "@/i18n/article-translation";
import { url } from "./url-utils";

export function getDynamicApiUrl(): string {
	const configured = dynamicConfig.apiUrl || "/api/dynamic.json";
	const locale = activeLocale(siteConfig.lang);
	if (configured !== "/api/dynamic.json" || useOriginalContent(locale)) return url(configured);
	return url(`/api/dynamic/${locale}.json`);
}
