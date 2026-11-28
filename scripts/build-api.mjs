import { stat } from "node:fs/promises";
import { mkdir } from "node:fs/promises";
import { build } from "esbuild";

const outputDirectory = "dist/neon/coloristapi";
const outputFile = `${outputDirectory}/index.mjs`;

await mkdir(outputDirectory, { recursive: true });

await build({
  entryPoints: ["backend/api/src/index.ts"],
  outfile: outputFile,
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  banner: {
    js: 'import{createRequire as ___cr}from"node:module";import{fileURLToPath as ___f}from"node:url";import{dirname as ___d}from"node:path";const require=___cr(import.meta.url);const __filename=___f(import.meta.url);const __dirname=___d(__filename);'
  },
  sourcemap: false,
  logLevel: "info"
});

const output = await stat(outputFile);
if (!output.isFile() || output.size === 0) {
  throw new Error("Neon Function bundle was not created");
}

process.stdout.write(`Neon Function bundle ready: ${outputFile} (${output.size} bytes)\n`);
