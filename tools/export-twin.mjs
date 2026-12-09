import { mkdir, writeFile } from "node:fs/promises";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { buildForklift } from "../js/twin/twin-model.js";
// GLTFExporter utiliza FileReader para ensamblar Blob; Node ofrece Blob pero no FileReader.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((data) => {
      this.result = data;
      this.onloadend?.();
    });
  }
};
const model = buildForklift();
const output = await new GLTFExporter().parseAsync(model.root, {
  binary: true,
  onlyVisible: true,
  trs: true,
});
await mkdir("assets/models", { recursive: true });
await writeFile("assets/models/montacargas-gancho.glb", Buffer.from(output));
console.log(
  "GLB creado:",
  (output.byteLength / 1024 / 1024).toFixed(2),
  "MB · escala provisional · nodos articulados conservados.",
);
model.dispose();
