import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const desktopDir = path.resolve(__dirname, "..");
const webDir = path.resolve(desktopDir, "..", "web");
const webDistSource = path.join(webDir, "dist");
const targetWebDist = path.join(desktopDir, "web-dist");

const forceRebuild = process.argv.includes("--rebuild");

function runWebBuild() {
  const tscBin = path.join(webDir, "node_modules", "typescript", "bin", "tsc");
  const viteBin = path.join(webDir, "node_modules", "vite", "bin", "vite.js");
  if (fs.existsSync(tscBin) && fs.existsSync(viteBin)) {
    execSync(`"${process.execPath}" "${tscBin}" -b && "${process.execPath}" "${viteBin}" build`, {
      cwd: webDir,
      stdio: "inherit",
    });
    return;
  }
  execSync("npm run build", { cwd: webDir, stdio: "inherit" });
}

if (forceRebuild || !fs.existsSync(path.join(webDistSource, "index.html"))) {
  console.log("[desktop] Building apps/web before syncing bundle...");
  runWebBuild();
}

if (!fs.existsSync(path.join(webDistSource, "index.html"))) {
  console.error("[desktop] ERROR: apps/web/dist/index.html not found after build.");
  process.exit(1);
}

fs.rmSync(targetWebDist, { recursive: true, force: true });
fs.cpSync(webDistSource, targetWebDist, { recursive: true });
console.log(`[desktop] Synced web build -> ${targetWebDist}`);
