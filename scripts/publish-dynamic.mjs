/** Publish only an already-pushed Git snapshot. No uncommitted content is read. */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { loadEnvFile } from "node:process";
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { slug } from "github-slugger";
import matter from "gray-matter";
import { renderDynamics } from "../src/utils/render-dynamics.ts";

const key = "feeds/dynamic-v1.json";
const base = "https://assets.charlore.cn";
const directory = "src/content/dynamic/";
const git = (...args) => execFileSync("git", args, {
	encoding: "utf8", windowsHide: true, maxBuffer: 64 * 1024 * 1024,
	timeout: 30000, stdio: ["ignore", "pipe", "pipe"],
});

function sources(revision) {
	const files = git("ls-tree", "-r", "--name-only", "-z", revision, "--", directory)
		.split("\0").filter((name) => name.endsWith(".md") && !name.slice(directory.length).startsWith("."));
	const ids = new Set();
	return files.map((filePath) => {
		const raw = git("show", revision + ":" + filePath).replace(/\r\n/g, "\n");
		const { data, content: body, matter: header } = matter(raw);
		const local = header.match(/^published:[ \t]*["']?(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d)["']?[ \t]*$/m);
		const published = local ? new Date(local[1]+"T"+local[2]+"+08:00") : new Date(data.published);
		const id = data.slug || filePath.slice(directory.length, -3).split("/").map((s) => slug(s)).join("/").replace(/\/index$/, "");
		if (!id || ids.has(id) || !Number.isFinite(published.getTime())) throw Error("Invalid dynamic id or date");
		ids.add(id);
		return { id, body, data: { published, lang: data.lang ?? "zh-CN", pinned: data.pinned ?? false, location: data.location ?? "" } };
	});
}

async function snapshot(revision) {
	const manifest = JSON.parse(git("show", revision + ":src/data/image-manifest.json"));
	const entries = await renderDynamics(sources(revision), (src) => manifest[src]?.url ?? src);
	const revisions = git("rev-list", "--first-parent", "--max-count=256", revision).trim().split("\n");
	return { version: 1, revisions, entries };
}

function assertPushed(revision) {
	const remote = git("remote", "get-url", "--push", "origin").trim();
	if (!/^(https:\/\/github\.com\/|git@github\.com:)Lreb2006\/Lreb2006\.github\.io(?:\.git)?$/i.test(remote))
		throw Error("Unexpected blog remote");
	if (git("ls-remote", "--exit-code", remote, "refs/heads/main").split(/\s/)[0] !== revision)
		throw Error("Only the current origin/main commit can refresh the live feed");
}

async function publish(revision, body) {
	loadEnvFile(".env");
	const endpoint = process.env.R2_ENDPOINT;
	if (!/^https:\/\/[a-f0-9]{32}(\.(eu|fedramp))?\.r2\.cloudflarestorage\.com\/?$/i.test(endpoint) ||
		process.env.R2_PUBLIC_URL?.replace(/\/$/, "") !== base) throw Error("Unexpected R2 endpoint or public URL");
	const client = new S3Client({
		region: "auto", endpoint, maxAttempts: 2,
		requestHandler: { connectionTimeout: 8000, requestTimeout: 20000 },
		credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY },
	});
	const target = { Bucket: process.env.R2_BUCKET, Key: key };
	try {
		let old;
		try {
			old = await client.send(new HeadObjectCommand(target));
		} catch (error) {
			if (error.$metadata?.httpStatusCode !== 404) throw error;
		}
		if (old && old.Metadata?.publisher !== "charlore-v1") throw Error("Feed path is occupied");
		assertPushed(revision);
		const digest = createHash("sha256").update(body).digest("hex");
		if (old?.Metadata?.sha256 !== digest) {
			await client.send(new PutObjectCommand({
				...target, Body: body, ContentType: "application/json; charset=utf-8",
				CacheControl: "no-store, max-age=0, must-revalidate",
				Metadata: { publisher: "charlore-v1", revision, sha256: digest },
				...(old ? { IfMatch: old.ETag } : { IfNoneMatch: "*" }),
			}));
		}
		const response = await fetch(base + "/" + key + "?revision=" + revision, { signal: AbortSignal.timeout(15000) });
		if (!response.ok || await response.text() !== body) throw Error("R2 public verification failed");
	} finally {
		client.destroy();
	}
}

const [action, revision] = process.argv.slice(2);
if (!["--publish", "--check"].includes(action) || !/^[a-f0-9]{40}$/.test(revision)) throw Error("Specify --check or --publish and a full SHA");
try {
	const data = await snapshot(revision);
	if (action === "--publish") await publish(revision, JSON.stringify(data));
	else {
		const live = await fetch("https://lreb2006.github.io/api/dynamic.json?rev="+revision, {signal:AbortSignal.timeout(15000)});
		if (!live.ok) throw Error("Cannot compare GitHub Pages output");
		const entries = await live.json();
		if (JSON.stringify(entries) !== JSON.stringify(data.entries)) {
			const mismatches = data.entries.flatMap((entry,i)=>Object.keys(entry).filter(k=>JSON.stringify(entry[k])!==JSON.stringify(entries[i]?.[k])));
			throw Error("Static output differs: "+[...new Set(mismatches)].join(", "));
		}
	}
	console.log(action, data.entries.length, "entries verified", revision);
} catch (error) {
	// Do not print SDK request details or content.
	console.error(error.name === "Error" && !error.message.startsWith("Command failed") ? error.message.split("\n")[0].slice(0,180) :
		"Dynamic feed: " + error.name + " HTTP " + (error.$metadata?.httpStatusCode || error.cause?.code || "unknown"));
	process.exitCode = 1;
}
