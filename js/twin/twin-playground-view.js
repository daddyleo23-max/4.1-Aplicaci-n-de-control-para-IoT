import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export function buildPlaygroundView(physics) {
  const root = new T.Group();
  root.name = "local_practice_yard";
  const scenery = new T.Group();
  root.add(scenery);
  const mat = (color, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness: 0.7, metalness });
  const orange = mat(0xf46622),
    white = mat(0xfff7e0),
    black = mat(0x242c2b),
    yellow = mat(0xf5bf32),
    wood = mat(0xa37745),
    metal = mat(0x778683, 0.5);
  function mesh(g, m, parent, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  const box = (sx, sy, sz, m, p, x = 0, y = 0, z = 0) =>
    mesh(new T.BoxGeometry(sx, sy, sz), m, p, x, y, z);
  const coneViews = physics.cones.map(() => {
    const g = new T.Group();
    root.add(g);
    box(0.056, 0.012, 0.056, black, g);
    mesh(new T.CylinderGeometry(0.004, 0.02, 0.07, 16), orange, g, 0, 0.041);
    mesh(new T.CylinderGeometry(0.009, 0.0115, 0.011, 16), white, g, 0, 0.051);
    mesh(new T.CylinderGeometry(0.014, 0.0165, 0.011, 16), white, g, 0, 0.029);
    return g;
  });
  for (const b of physics.barriers) {
    const half = b.shapes[0].halfExtents,
      g = new T.Group();
    g.position.copy(b.position);
    scenery.add(g);
    box(half.x * 2, 0.09, half.z * 2, yellow, g);
    const alongX = half.x > half.z,
      length = Math.max(half.x, half.z) * 2;
    for (let t = -length / 2 + 0.025; t < length / 2; t += 0.08) {
      if (alongX) {
        box(0.032, 0.065, half.z * 2 + 0.001, black, g, t, 0, 0);
      } else box(half.x * 2 + 0.001, 0.065, 0.032, black, g, 0, 0, t);
    }
  }
  // Painted parking pocket and dashed travel lane. Paint is visual, never a collider.
  for (const z of [-0.125, 0.125])
    box(0.37, 0.001, 0.005, white, scenery, -0.59, 0.0007, z);
  box(0.005, 0.001, 0.255, white, scenery, -0.785, 0.0007, 0);
  for (let x = -0.92; x < 1; x += 0.12)
    box(0.06, 0.001, 0.004, yellow, scenery, x, 0.0007, 0.3);
  const trailer = new T.Group();
  root.add(trailer);
  box(0.224, 0.028, 0.14, black, trailer);
  for (let z = -0.058; z < 0.07; z += 0.029)
    box(0.211, 0.008, 0.025, wood, trailer, 0, 0.019, z);
  box(0.094, 0.016, 0.024, black, trailer, 0.155, -0.01, 0);
  const ring = mesh(
    new T.TorusGeometry(0.01, 0.003, 8, 20),
    metal,
    trailer,
    0.202,
    -0.015,
    0,
  );
  ring.rotation.x = Math.PI / 2;
  const wheelSpins = [];
  for (const z of [-0.078, 0.078]) {
    const g = new T.Group();
    g.position.set(-0.035, -0.025, z);
    trailer.add(g);
    wheelSpins.push(g);
    const tire = mesh(
      new T.CylinderGeometry(0.025, 0.025, 0.016, 20),
      black,
      g,
    );
    tire.rotation.x = Math.PI / 2;
    const hub = mesh(new T.CylinderGeometry(0.012, 0.012, 0.018, 12), metal, g);
    hub.rotation.x = Math.PI / 2;
  }
  for (const z of [-0.062, 0.062]) {
    box(0.009, 0.018, 0.022, orange, trailer, -0.114, 0.003, z);
  }
  const coupler = new T.Group();
  root.add(coupler);
  const marker = mesh(new T.TorusGeometry(0.02, 0.002, 8, 28), yellow, coupler);
  marker.rotation.x = Math.PI / 2;
  let last = physics.trailer.position.clone();
  function sync() {
    physics.cones.forEach((b, i) => {
      coneViews[i].position.copy(b.position);
      coneViews[i].quaternion.copy(b.quaternion);
    });
    trailer.position.copy(physics.trailer.position);
    trailer.quaternion.copy(physics.trailer.quaternion);
    const moved = physics.trailer.position.vsub(last),
      f = physics.trailer.vectorToWorldFrame({ x: 1, y: 0, z: 0 });
    for (const w of wheelSpins) w.rotation.z -= moved.dot(f) / 0.025;
    last.copy(physics.trailer.position);
    coupler.position.copy(physics.hitchPoints().trailer);
    coupler.position.y = 0.012;
    marker.material = physics.attached ? metal : yellow;
  }
  // Merge fixed scenery by material, preserving dynamic cone/trailer nodes.
  scenery.updateMatrixWorld(true);
  const batches = new Map();
  scenery.traverse((o) => {
    if (!o.isMesh) return;
    const geometry = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (!batches.has(o.material)) batches.set(o.material, []);
    batches.get(o.material).push(geometry);
    o.geometry.dispose();
  });
  scenery.clear();
  for (const [material, parts] of batches) {
    mesh(mergeGeometries(parts), material, scenery);
    for (const part of parts) part.dispose();
  }
  sync();
  return { root, sync };
}
