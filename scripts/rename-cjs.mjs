import fs from "node:fs";
import path from "node:path";

const dir = path.resolve("dist-electron");
for (const name of ["main", "preload"]) {
  const jsPath = path.join(dir, `${name}.js`);
  const cjsPath = path.join(dir, `${name}.cjs`);
  if (fs.existsSync(jsPath)) {
    fs.renameSync(jsPath, cjsPath);
  }
}
