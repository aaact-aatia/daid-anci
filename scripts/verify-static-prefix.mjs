import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const configuredPrefix = process.env.ELEVENTY_PATH_PREFIX;

if (!configuredPrefix || !configuredPrefix.startsWith("/") || !configuredPrefix.endsWith("/")) {
  throw new Error("ELEVENTY_PATH_PREFIX must be set to an absolute path ending in '/'.");
}

async function findHtmlFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory() ? findHtmlFiles(path) : entry.name.endsWith(".html") ? path : [];
    }),
  );

  return files.flat();
}

const htmlFiles = await findHtmlFiles("dist");
const violations = [];
const rootRelativeString = /(["'])(\/(?!\/)[^"'<>]*?)\1/g;

for (const file of htmlFiles) {
  const html = await readFile(file, "utf8");

  for (const match of html.matchAll(rootRelativeString)) {
    const path = match[2];
    if (!path.startsWith(configuredPrefix)) {
      violations.push(`${file}: ${path}`);
    }
  }
}

if (violations.length > 0) {
  throw new Error(
    `Found internal root-relative URLs outside ${configuredPrefix}:\n${violations.join("\n")}`,
  );
}

console.log(`Verified ${htmlFiles.length} HTML files use paths under ${configuredPrefix}.`);
