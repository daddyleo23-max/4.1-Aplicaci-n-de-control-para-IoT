import { mkdir, copyFile, readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
const files = [
  "build/three.module.js",
  "build/three.core.js",
  "examples/jsm/controls/OrbitControls.js",
  "examples/jsm/environments/RoomEnvironment.js",
  "examples/jsm/geometries/RoundedBoxGeometry.js",
  "examples/jsm/utils/BufferGeometryUtils.js",
  "examples/jsm/exporters/GLTFExporter.js",
];
for (const file of files) {
  const dest = join("assets/vendor/three", file);
  await mkdir(dirname(dest), { recursive: true });
  await copyFile(join("node_modules/three", file), dest);
}
await copyFile("node_modules/three/LICENSE", "assets/vendor/three/LICENSE");
const p = JSON.parse(await readFile("node_modules/three/package.json", "utf8"));
await writeFile("assets/vendor/three/VERSION", p.version + "\n");
console.log(
  "Three.js " +
    p.version +
    " local; " +
    files.length +
    " módulos, sin CDN en ejecución.",
);
