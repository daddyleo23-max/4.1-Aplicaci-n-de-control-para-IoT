import { mkdir, copyFile, writeFile } from "node:fs/promises";
const directory = new URL("../assets/vendor/cannon-es/", import.meta.url);
await mkdir(directory, { recursive: true });
await copyFile(
  new URL("../node_modules/cannon-es/dist/cannon-es.js", import.meta.url),
  new URL("cannon-es.js", directory),
);
await copyFile(
  new URL("../node_modules/cannon-es/LICENSE", import.meta.url),
  new URL("LICENSE", directory),
);
await writeFile(
  new URL("VERSION", directory),
  "cannon-es 0.20.0\nhttps://github.com/pmndrs/cannon-es\nMIT\n",
);
