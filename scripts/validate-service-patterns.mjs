import { readFileSync } from "node:fs";
import { validateDataset } from "./service-patterns.mjs";

const [filename, ...extra] = process.argv.slice(2);
if (!filename || extra.length) {
  console.error(
    "Usage: node scripts/validate-service-patterns.mjs <dataset.json>",
  );
  process.exitCode = 1;
} else {
  try {
    const dataset = JSON.parse(readFileSync(filename, "utf8"));
    validateDataset(dataset);
    console.log(
      `Valid service pattern dataset: ${dataset.revision} (${dataset.kind})`,
    );
  } catch (error) {
    console.error(`${filename}: ${error.message}`);
    process.exitCode = 1;
  }
}
