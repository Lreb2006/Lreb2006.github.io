import { dynamicConfig } from "@/config";
import { url } from "./url-utils";

export function getDynamicApiUrl(): string {
	return url(dynamicConfig.apiUrl || "/api/dynamic.json");
}
