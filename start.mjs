import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const serverEntry = [".output/server/index.mjs", "dist/server/index.mjs"]
  .map((entry) => resolve(entry))
  .find(existsSync);

if (!serverEntry) {
  throw new Error("Built Nitro server entry not found. Run the production build first.");
}

await import(pathToFileURL(serverEntry).href);
