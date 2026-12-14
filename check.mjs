// Run with: node check.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const errors = [];

const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
if (!scriptMatch) {
  errors.push("index.html: inline language script not found");
} else {
  const script = scriptMatch[1];
  const start = script.indexOf("const translations = ");
  const end = script.indexOf(";\n\n      const langButtons", start);
  if (start < 0 || end < 0) {
    errors.push("index.html: translations object not found");
  } else {
    const source = script.slice(start + "const translations = ".length, end);
    const translations = new Function("return (" + source + ");")();
    const keys = new Set([...html.matchAll(/data-i18n(?:-aria)?="([^"]+)"/g)].map((m) => m[1]));
    for (const lang of ["de", "en"]) {
      if (!translations[lang]) {
        errors.push("missing language dictionary: " + lang);
        continue;
      }
      for (const key of keys) {
        if (!(key in translations[lang])) errors.push(lang + ": missing translation key \"" + key + "\"");
      }
      for (const key of ["pageTitle", "metaDescription"]) {
        if (!(key in translations[lang])) errors.push(lang + ": missing \"" + key + "\"");
      }
    }
  }
}

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const idSet = new Set(ids);
for (const dup of [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))]) {
  errors.push("duplicate id: " + dup);
}
for (const m of html.matchAll(/href="#([^"]+)"/g)) {
  if (!idSet.has(m[1])) errors.push("missing anchor target: #" + m[1]);
}
for (const m of html.matchAll(/(?:href|src)="(\.\/[^"#?]+)"/g)) {
  if (!fs.existsSync(path.join(root, m[1]))) errors.push("missing local file: " + m[1]);
}

if (errors.length) {
  console.error("Portfolio checks failed:\n" + errors.map((e) => " - " + e).join("\n"));
  process.exit(1);
}
console.log("OK: " + ids.length + " ids, all translation keys, anchors, and local files resolve.");
