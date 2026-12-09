import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { MODEL_SPEC } from "./twin-config.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

export function buildForklift(options = {}) {
  const spec = { ...MODEL_SPEC, ...options.spec };
  const root = new THREE.Group();
  root.name = "forklift_root";
  root.userData = {
    model: "Montacargas amarillo propio con accesorio de gancho",
    version: "5.4-fase-1",
    measured: false,
    units: "m",
    proportions: "Estimadas a partir de fotografías; pendientes de medir",
  };
  const materials = {
    yellow: new THREE.MeshPhysicalMaterial({
      color: 0xd09a04,
      metalness: 0.24,
      roughness: 0.28,
      clearcoat: 0.55,
      clearcoatRoughness: 0.21,
    }),
    yellowEdge: new THREE.MeshStandardMaterial({
      color: 0xf0b51b,
      metalness: 0.18,
      roughness: 0.32,
    }),
    black: new THREE.MeshStandardMaterial({
      color: 0x171b20,
      metalness: 0.13,
      roughness: 0.39,
    }),
    soft: new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: 0.68 }),
    rubber: new THREE.MeshStandardMaterial({
      color: 0x25282a,
      roughness: 0.94,
    }),
    tread: new THREE.MeshStandardMaterial({ color: 0x303336, roughness: 0.9 }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xdce0e3,
      metalness: 0.97,
      roughness: 0.19,
    }),
    darkMetal: new THREE.MeshStandardMaterial({
      color: 0x4b5056,
      metalness: 0.72,
      roughness: 0.32,
    }),
    bolt: new THREE.MeshStandardMaterial({
      color: 0xa3a7ab,
      metalness: 0.9,
      roughness: 0.25,
    }),
  };
  const nodes = {};
  function group(name, parent = root) {
    const g = new THREE.Group();
    g.name = name;
    parent.add(g);
    nodes[name] = g;
    return g;
  }
  function mesh(name, geo, mat, parent, pos) {
    const m = new THREE.Mesh(
      geo,
      typeof mat === "string" ? materials[mat] : mat,
    );
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    if (pos) m.position.set(...pos);
    parent.add(m);
    return m;
  }
  function box(name, size, pos, mat = "black", parent = chassis, r = 0.001) {
    return mesh(
      name,
      new RoundedBoxGeometry(
        ...size,
        2,
        Math.min(r, ...size.map((x) => x / 3)),
      ),
      mat,
      parent,
      pos,
    );
  }
  function cylinder(
    name,
    radius,
    length,
    pos,
    mat = "black",
    parent = chassis,
    axis = "y",
    segments = 24,
  ) {
    const m = mesh(
      name,
      new THREE.CylinderGeometry(radius, radius, length, segments),
      mat,
      parent,
      pos,
    );
    if (axis === "z") m.rotation.x = Math.PI / 2;
    if (axis === "x") m.rotation.z = Math.PI / 2;
    return m;
  }
  function beam(name, a, b, r = 0.0015, mat = "black", parent = chassis) {
    const va = V(...a),
      vb = V(...b),
      d = vb.clone().sub(va);
    const m = cylinder(
      name,
      r,
      d.length(),
      va.add(vb).multiplyScalar(0.5).toArray(),
      mat,
      parent,
    );
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    return m;
  }
  function extrude(
    name,
    shape,
    depth,
    mat,
    parent = chassis,
    z = -depth / 2,
    bevel = 0.0008,
  ) {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      steps: 1,
      curveSegments: 20,
    });
    return mesh(name, geo, mat, parent, [0, 0, z]);
  }
  function bolt(name, pos, parent = chassis, axis = "z", radius = 0.0025) {
    return cylinder(name, radius, 0.0018, pos, "bolt", parent, axis, 6);
  }
  function curveTube(
    name,
    points,
    radius,
    mat = "black",
    parent = chassis,
    closed = false,
  ) {
    return mesh(
      name,
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          points.map((p) => V(...p)),
          closed,
          "centripetal",
        ),
        Math.max(16, points.length * 6),
        radius,
        8,
        closed,
      ),
      mat,
      parent,
    );
  }
  const chassis = group("chassis");
  box("underbody", [0.243, 0.02, 0.091], [-0.01, 0.03, 0], "black");
  box(
    "floor_platform",
    [0.095, 0.013, 0.098],
    [0.026, 0.065, 0],
    "black",
    chassis,
    0.003,
  );
  // Silueta lateral con pasos de rueda abiertos, basada en ambas fotos laterales.
  function sideProfile() {
    const s = new THREE.Shape();
    s.moveTo(-0.145, 0.033);
    s.lineTo(-0.129, 0.033);
    s.absarc(-0.097, 0.033, 0.032, Math.PI, 0, true);
    s.lineTo(-0.065, 0.024);
    s.lineTo(0.035, 0.024);
    s.lineTo(0.035, 0.037);
    s.absarc(0.077, 0.037, 0.042, Math.PI, 0, true);
    s.lineTo(0.126, 0.037);
    s.lineTo(0.126, 0.077);
    s.quadraticCurveTo(0.108, 0.089, 0.087, 0.087);
    s.lineTo(0.045, 0.087);
    s.quadraticCurveTo(0.031, 0.086, 0.029, 0.068);
    s.lineTo(-0.023, 0.068);
    s.lineTo(-0.031, 0.093);
    s.lineTo(-0.061, 0.111);
    s.lineTo(-0.064, 0.126);
    s.quadraticCurveTo(-0.114, 0.135, -0.135, 0.124);
    s.quadraticCurveTo(-0.148, 0.12, -0.148, 0.104);
    s.lineTo(-0.148, 0.05);
    s.quadraticCurveTo(-0.148, 0.035, -0.145, 0.033);
    return s;
  }
  for (const side of [-1, 1]) {
    extrude(
      "yellow_body_side_" + side,
      sideProfile(),
      0.007,
      "yellow",
      chassis,
      side > 0 ? 0.048 : -0.055,
    );
    const arch = new THREE.Shape();
    arch.absarc(0.077, 0.037, 0.044, 0, Math.PI, false);
    arch.absarc(0.077, 0.037, 0.038, Math.PI, 0, true);
    arch.closePath();
    extrude(
      "front_fender_" + side,
      arch,
      0.014,
      "yellow",
      chassis,
      side > 0 ? 0.042 : -0.056,
      0.0007,
    );
  }
  box(
    "rear_counterweight",
    [0.081, 0.046, 0.102],
    [-0.109, 0.104, 0],
    "yellow",
    chassis,
    0.009,
  );
  box(
    "rear_cap",
    [0.027, 0.073, 0.098],
    [-0.137, 0.081, 0],
    "yellow",
    chassis,
    0.009,
  );
  box(
    "seat_pedestal",
    [0.065, 0.03, 0.091],
    [-0.058, 0.108, 0],
    "yellow",
    chassis,
    0.004,
  );
  box(
    "pedestal_shoulder",
    [0.05, 0.007, 0.092],
    [-0.057, 0.124, 0],
    "yellowEdge",
    chassis,
    0.002,
  );
  for (let i = 0; i < 14; i++)
    box(
      "floor_rib_" + i,
      [0.002, 0.001, 0.084],
      [0.006 + i * 0.004, 0.0728, 0],
      "darkMetal",
      chassis,
      0.0002,
    );
  for (const z of [-0.046, 0.046])
    for (let i = 0; i < 8; i++)
      box(
        "step_grip",
        [0.003, 0.001, 0.006],
        [-0.016 + i * 0.004, 0.071, z],
        "yellowEdge",
        chassis,
        0.0002,
      );
  // Contrapeso abombado y rejilla curva de la vista posterior propia.
  const backShell = mesh(
    "rear_rounded_shell",
    new THREE.SphereGeometry(1, 32, 20),
    "yellow",
    chassis,
    [-0.125, 0.087, 0],
  );
  backShell.scale.set(0.029, 0.041, 0.054);
  const positions = [],
    uv = [],
    indices = [],
    segments = 32;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments,
      phi = (t - 0.5) * 2.34;
    for (let j = 0; j < 2; j++) {
      positions.push(
        -0.125 - 0.03 * Math.cos(phi),
        j
          ? 0.111 - 0.004 * (phi / 1.17) ** 2
          : 0.069 + 0.006 * (phi / 1.17) ** 2,
        0.055 * Math.sin(phi),
      );
      uv.push(t, j);
    }
    if (i < segments) {
      const n = i * 2;
      indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    }
  }
  const grille = new THREE.BufferGeometry();
  grille.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  grille.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  grille.setIndex(indices);
  grille.computeVertexNormals();
  mesh("curved_rear_grille", grille, "black", chassis);
  for (let k = 0; k < 3; k++) {
    const points = [];
    for (let i = 0; i <= 12; i++) {
      const phi = -1.05 + (i * 2.1) / 12;
      points.push([
        -0.125 - 0.031 * Math.cos(phi),
        0.077 + k * 0.01,
        0.056 * Math.sin(phi),
      ]);
    }
    curveTube("curved_grille_louvre", points, 0.0012, "soft");
  }
  for (const top of [false, true]) {
    const points = [];
    for (let i = 0; i <= 14; i++) {
      const phi = -1.17 + (i * 2.34) / 14;
      points.push([
        -0.125 - 0.031 * Math.cos(phi),
        top
          ? 0.112 - 0.004 * (phi / 1.17) ** 2
          : 0.068 + 0.006 * (phi / 1.17) ** 2,
        0.056 * Math.sin(phi),
      ]);
    }
    curveTube("grille_border", points, 0.001, "darkMetal");
  }
  box(
    "rear_hitch_arm",
    [0.036, 0.007, 0.016],
    [-0.17, 0.027, 0],
    "black",
    chassis,
    0.001,
  );
  box(
    "rear_hitch_upstand",
    [0.007, 0.026, 0.016],
    [-0.187, 0.038, 0],
    "black",
    chassis,
    0.0015,
  );
  box(
    "rear_hitch_cap",
    [0.012, 0.005, 0.02],
    [-0.187, 0.052, 0],
    "black",
    chassis,
    0.002,
  );
  // Cabina abierta, techo ranurado, pilares delanteros inclinados.
  const cabin = group("cabin", chassis);
  for (const z of [-0.054, 0.054]) {
    const shape = new THREE.Shape();
    shape.moveTo(-0.119, 0.116);
    shape.lineTo(-0.119, 0.267);
    shape.lineTo(-0.032, 0.267);
    shape.quadraticCurveTo(-0.012, 0.267, -0.001, 0.25);
    shape.lineTo(0.075, 0.108);
    shape.lineTo(0.061, 0.104);
    shape.lineTo(-0.01, 0.242);
    shape.quadraticCurveTo(-0.018, 0.254, -0.034, 0.254);
    shape.lineTo(-0.107, 0.254);
    shape.lineTo(-0.107, 0.116);
    shape.closePath();
    extrude(
      "cabin_side_frame",
      shape,
      0.009,
      "black",
      cabin,
      z - 0.0045,
      0.001,
    );
    box(
      "mirror_frame",
      [0.018, 0.019, 0.008],
      [0.034, 0.217, z * 1.15],
      "black",
      cabin,
      0.002,
    );
    box(
      "mirror_glass",
      [0.012, 0.013, 0.001],
      [0.034, 0.217, z * 1.15 + Math.sign(z) * 0.0045],
      "darkMetal",
      cabin,
      0.001,
    );
  }
  box(
    "roof_rear_crossmember",
    [0.018, 0.01, 0.113],
    [-0.11, 0.262, 0],
    "black",
    cabin,
    0.0015,
  );
  box(
    "roof_front_crossmember",
    [0.014, 0.01, 0.114],
    [-0.023, 0.259, 0],
    "black",
    cabin,
    0.0015,
  );
  for (let i = 0; i < 6; i++)
    box(
      "roof_slat_" + i,
      [0.078, 0.005, 0.006],
      [-0.066, 0.265, -0.041 + i * 0.0164],
      "black",
      cabin,
      0.001,
    );
  for (const z of [-0.041, 0.041])
    bolt("roof_fixing", [-0.109, 0.269, z], cabin, "y", 0.002);
  // Asiento negro con respaldo curvo y costuras discretas.
  box(
    "seat_cushion",
    [0.057, 0.014, 0.072],
    [-0.052, 0.136, 0],
    "soft",
    cabin,
    0.005,
  );
  const back = box(
    "seat_backrest",
    [0.014, 0.062, 0.066],
    [-0.083, 0.172, 0],
    "soft",
    cabin,
    0.005,
  );
  back.rotation.z = -0.12;
  box(
    "seat_bottom_shell",
    [0.062, 0.006, 0.079],
    [-0.055, 0.127, 0],
    "black",
    cabin,
    0.002,
  );
  for (const z of [-0.029, 0.029])
    curveTube(
      "seat_stitch",
      [
        [-0.079, 0.148, z],
        [-0.078, 0.182, z],
        [-0.084, 0.197, z],
      ],
      0.0005,
      "darkMetal",
      cabin,
    );
  // Columna, tablero y volante de tres radios.
  // Caja de apoyo que une el tablero y los pilares inclinados con la plataforma.
  box(
    "dashboard_support_box",
    [0.060, 0.036, 0.112],
    [0.065, 0.090, 0],
    "black",
    cabin,
    0.002,
  );
  const dash = box(
    "dashboard_column",
    [0.018, 0.071, 0.051],
    [0.042, 0.119, 0],
    "black",
    cabin,
    0.002,
  );
  dash.rotation.z = 0.38;
  box(
    "dashboard_recess",
    [0.006, 0.031, 0.032],
    [0.025, 0.14, 0],
    "soft",
    cabin,
    0.001,
  );
  const steering = group("steering_wheel", cabin);
  steering.position.set(0.007, 0.182, 0);
  steering.quaternion.setFromUnitVectors(V(0, 0, 1), V(-0.38, 0.925, 0));
  const steeringSpin = group("steering_wheel_spin", steering);
  mesh(
    "steering_rim",
    new THREE.TorusGeometry(0.016, 0.0019, 8, 40),
    "black",
    steeringSpin,
  );
  cylinder("steering_hub", 0.004, 0.005, [0, 0, 0], "black", steeringSpin, "z");
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    beam(
      "steering_spoke",
      [0, 0, 0],
      [Math.cos(a) * 0.015, Math.sin(a) * 0.015, 0],
      0.0011,
      "black",
      steeringSpin,
    );
  }
  beam(
    "steering_shaft",
    [0.007, 0.182, 0],
    [0.043, 0.102, 0],
    0.0025,
    "black",
    cabin,
  );
  // Mástil fijo; el carro cuelga de sus guías, sin inventar inclinación motorizada.
  const mast = group("mast", chassis);
  for (const z of [-0.034, 0.034]) {
    box(
      "mast_outer_rail",
      [0.012, 0.254, 0.011],
      [0.132, 0.151, z],
      "black",
      mast,
      0.001,
    );
    box(
      "mast_channel_lip",
      [0.017, 0.254, 0.003],
      [0.135, 0.151, z + Math.sign(z) * 0.005],
      "black",
      mast,
      0.0005,
    );
    cylinder(
      "mast_polished_guide",
      0.0022,
      0.237,
      [0.143, 0.155, z * 0.63],
      "chrome",
      mast,
    );
    box(
      "mast_runner",
      [0.005, 0.238, 0.004],
      [0.145, 0.155, z * 0.78],
      "darkMetal",
      mast,
      0.0003,
    );
  }
  box(
    "mast_top_crossbar",
    [0.029, 0.012, 0.09],
    [0.137, 0.28, 0],
    "black",
    mast,
    0.0015,
  );
  box(
    "mast_top_cover",
    [0.027, 0.005, 0.077],
    [0.137, 0.289, 0],
    "black",
    mast,
    0.001,
  );
  box(
    "mast_lower_crossbar",
    [0.023, 0.012, 0.083],
    [0.13, 0.03, 0],
    "black",
    mast,
    0.001,
  );
  box(
    "mast_mid_tie",
    [0.01, 0.007, 0.08],
    [0.13, 0.229, 0],
    "black",
    mast,
    0.0005,
  );
  for (const z of [-0.032, 0.032]) {
    bolt("mast_top_hex", [0.138, 0.293, z], mast, "y", 0.003);
    cylinder(
      "mast_mount_pin",
      0.009,
      0.015,
      [0.122, 0.078, z * 1.5],
      "black",
      mast,
      "z",
    );
    bolt("mast_mount_hex", [0.122, 0.078, z * 1.74], mast, "z", 0.0045);
  }
  // Cable central visible en la referencia frontal; las dos guías cromadas son fijas.
  const liftCable = cylinder(
    "central_lift_cable",
    0.0009,
    0.176,
    [0.143, 0.185, 0],
    "black",
    mast,
  );
  nodes.liftCable = liftCable;
  liftCable.userData.articulated = true;
  // Carro, rejilla y accesorio de gancho: todos hijos de la misma traslación.
  const carriage = group("lift_carriage", chassis);
  carriage.position.set(0.151, spec.carriageBase, 0);
  for (const z of [-0.047, 0.047])
    box(
      "load_guard_edge",
      [0.008, 0.084, 0.006],
      [0, 0.044, z],
      "black",
      carriage,
      0.001,
    );
  for (const y of [0.005, 0.047, 0.083])
    box(
      "load_guard_crossbar",
      [0.009, 0.006, 0.099],
      [0, y, 0],
      "black",
      carriage,
      0.001,
    );
  for (const z of [-0.025, 0, 0.025])
    box(
      "load_guard_bar",
      [0.006, 0.071, 0.004],
      [0, 0.044, z],
      "black",
      carriage,
      0.0004,
    );
  for (const z of [-0.032, 0.032])
    cylinder(
      "carriage_roller",
      0.006,
      0.009,
      [-0.009, 0.038, z],
      "darkMetal",
      carriage,
      "z",
    );
  const jib = group("hook_jib", carriage);
  const arm = new THREE.Shape();
  arm.moveTo(0.001, 0.004);
  arm.lineTo(0.02, 0.004);
  arm.quadraticCurveTo(0.031, 0.004, 0.033, 0.018);
  arm.lineTo(0.033, 0.116);
  arm.quadraticCurveTo(0.033, 0.126, 0.044, 0.126);
  arm.lineTo(0.108, 0.126);
  arm.lineTo(0.108, 0.116);
  arm.lineTo(0.121, 0.116);
  arm.lineTo(0.121, 0.135);
  arm.quadraticCurveTo(0.121, 0.145, 0.107, 0.145);
  arm.lineTo(0.028, 0.145);
  arm.quadraticCurveTo(0.015, 0.145, 0.015, 0.13);
  arm.lineTo(0.015, 0.018);
  arm.lineTo(0.001, 0.018);
  arm.closePath();
  extrude("hook_jib_profile", arm, 0.022, "black", jib, -0.011, 0.0018);
  for (const z of [-0.012, 0.012])
    curveTube(
      "jib_moulding",
      [
        [0.022, 0.02, z],
        [0.024, 0.073, z],
        [0.024, 0.125, z],
        [0.035, 0.136, z],
        [0.078, 0.136, z],
        [0.111, 0.136, z],
      ],
      0.00065,
      "darkMetal",
      jib,
    );
  const hook = group("hook_swivel", jib);
  hook.position.set(0.109, 0.117, 0);
  cylinder("hook_swivel_pin", 0.0035, 0.011, [0, 0, 0], "black", hook);
  curveTube(
    "hook_curve",
    [
      [0, -0.003, 0],
      [-0.004, -0.009, 0],
      [0.002, -0.015, 0],
      [0.01, -0.025, 0],
      [0.008, -0.034, 0],
      [-0.001, -0.035, 0],
      [-0.005, -0.029, 0],
    ],
    0.0028,
    "black",
    hook,
  );
  const load = group("demo_load", hook);
  load.position.set(0.002, -0.064, 0);
  load.rotation.x = 0.15;
  load.rotation.z = -0.08;
  // La pieza amarilla de botones es carga, no interfaz ni articulación accionada.
  curveTube(
    "load_carrier_outline",
    [
      [0, 0.035, 0],
      [0, 0.015, -0.04],
      [0, -0.03, -0.037],
      [0, -0.043, 0],
      [0, -0.028, 0.038],
      [0, 0.016, 0.035],
    ],
    0.0027,
    "yellowEdge",
    load,
    true,
  );
  const buttons = [
    [0.029, 0, 0.012],
    [0.001, -0.027, 0.009],
    [0.004, 0.026, 0.009],
    [-0.025, -0.022, 0.009],
    [-0.027, 0, 0.009],
    [-0.025, 0.026, 0.009],
  ];
  for (let i = 0; i < buttons.length; i++) {
    const [y, z, r] = buttons[i];
    beam("load_carrier_spoke", [0, 0, 0], [0, y, z], 0.002, "yellowEdge", load);
    cylinder(
      "load_button_mount_" + i,
      r + 0.001,
      0.012,
      [0.001, y, z],
      "yellow",
      load,
      "x",
    );
    cylinder(
      "load_button_face_" + i,
      r * 0.88,
      0.002,
      [0.008, y, z],
      "yellowEdge",
      load,
      "x",
    );
    const face = group("load_button_symbol_" + i, load);
    face.position.set(0.0093, y, z);
    // Marcas en relieve: líneas y cheurones, sin texturas externas.
    if (i === 4) {
      const ring = mesh(
        "load_gear",
        new THREE.TorusGeometry(0.0038, 0.00065, 5, 12),
        "darkMetal",
        face,
      );
      ring.rotation.y = Math.PI / 2;
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4;
        box(
          "gear_tooth",
          [0.0008, 0.0016, 0.0016],
          [0, Math.sin(a) * 0.0046, Math.cos(a) * 0.0046],
          "darkMetal",
          face,
          0.0001,
        );
      }
    } else
      for (let j = 0; j < 2; j++) {
        const yy = (j - 0.5) * 0.0025;
        beam(
          "button_chevron",
          [0, yy + 0.0017, -0.003],
          [0, yy, 0],
          0.0006,
          "darkMetal",
          face,
        );
        beam(
          "button_chevron",
          [0, yy, 0],
          [0, yy + 0.0017, 0.003],
          0.0006,
          "darkMetal",
          face,
        );
      }
  }
  // Ruedas separadas: eje trasero orientable, delanteras de mayor diámetro.
  function wheel(name, parent, pos, r, width) {
    const pivot = group(name, parent);
    pivot.position.set(...pos);
    const spin = group(name + "_spin", pivot);
    const profile = [
      [0.59, -0.5],
      [0.8, -0.5],
      [0.94, -0.43],
      [1, -0.28],
      [1, 0.28],
      [0.94, 0.43],
      [0.8, 0.5],
      [0.59, 0.5],
      [0.59, -0.5],
    ].map(([a, b]) => new THREE.Vector2(a * r, b * width));
    const tire = mesh(
      name + "_tire",
      new THREE.LatheGeometry(profile, 48),
      "rubber",
      spin,
    );
    tire.rotation.x = Math.PI / 2;
    cylinder(
      "wheel_rim",
      r * 0.65,
      width * 0.88,
      [0, 0, 0],
      "chrome",
      spin,
      "z",
      48,
    );
    const lugGeo = new THREE.BoxGeometry(r * 0.19, r * 0.055, width * 0.42),
      lug = new THREE.InstancedMesh(lugGeo, materials.tread, 88);
    lug.name = name + "_tread";
    lug.castShadow = true;
    lug.receiveShadow = true;
    const dummy = new THREE.Object3D();
    let n = 0;
    for (let i = 0; i < 44; i++)
      for (const side of [-1, 1]) {
        const a = (i * Math.PI * 2) / 44;
        dummy.position.set(
          Math.cos(a) * r,
          Math.sin(a) * r,
          side * width * 0.23,
        );
        dummy.rotation.set(0, side * 0.32, a - Math.PI / 2);
        dummy.updateMatrix();
        lug.setMatrixAt(n++, dummy.matrix);
      }
    spin.add(lug);
    for (const side of [-1, 1]) {
      cylinder(
        "wheel_flange",
        r * 0.6,
        0.0015,
        [0, 0, side * width * 0.46],
        "chrome",
        spin,
        "z",
        48,
      );
      const cap = mesh(
        "wheel_hubcap",
        new THREE.SphereGeometry(r * 0.27, 16, 12),
        "chrome",
        spin,
        [0, 0, side * width * 0.51],
      );
      cap.scale.z = 0.26;
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        cylinder(
          "rim_recess",
          r * 0.07,
          0.001,
          [Math.cos(a) * r * 0.47, Math.sin(a) * r * 0.47, side * width * 0.5],
          "black",
          spin,
          "z",
          12,
        );
      }
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        bolt(
          "hub_bolt",
          [Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32, side * width * 0.52],
          spin,
          "z",
          r * 0.027,
        );
      }
    }
    return { pivot, spin, radius: r };
  }
  const rearSteer = group("rear_steer_pivot", chassis);
  rearSteer.position.x = spec.rearAxleX;
  box(
    "rear_axle",
    [0.014, 0.01, 0.123],
    [0, 0.03, 0],
    "darkMetal",
    rearSteer,
    0.001,
  );
  cylinder(
    "rear_steer_mount",
    0.016,
    0.012,
    [spec.rearAxleX, 0.025, 0],
    "black",
    chassis,
    "y",
  );
  box(
    "front_axle",
    [0.014, 0.012, 0.127],
    [spec.frontAxleX, 0.037, 0],
    "darkMetal",
    chassis,
    0.001,
  );
  const wheels = [];
  for (const side of [-1, 1]) {
    wheels.push(
      wheel(
        "wheel_front_" + (side > 0 ? "left" : "right"),
        chassis,
        [spec.frontAxleX, spec.frontWheelRadius, (side * spec.wheelTrack) / 2],
        spec.frontWheelRadius,
        spec.frontWheelWidth,
      ),
    );
    wheels.push(
      wheel(
        "wheel_rear_" + (side > 0 ? "left" : "right"),
        rearSteer,
        [0, spec.rearWheelRadius, (side * spec.wheelTrack) / 2],
        spec.rearWheelRadius,
        spec.rearWheelWidth,
      ),
    );
  }
  // Detalles inferiores visibles en la sexta referencia.
  box(
    "battery_cover",
    [0.092, 0.004, 0.075],
    [-0.018, 0.017, 0],
    "black",
    chassis,
    0.001,
  );
  for (const x of [-0.055, 0.022])
    for (const z of [-0.03, 0.03])
      bolt("underbody_screw", [x, 0.014, z], chassis, "y", 0.0025);
  box(
    "power_switch",
    [0.013, 0.004, 0.009],
    [-0.071, 0.013, 0],
    "soft",
    chassis,
    0.0004,
  );
  for (const sign of [-1, 1])
    beam(
      "underbody_brace",
      [-0.06, 0.014, sign * 0.03],
      [0.02, 0.014, -sign * 0.03],
      0.001,
      "soft",
    );
  const scale = options.scale ?? 1;
  root.scale.setScalar(scale);
  const fixedGroups = [
    load,
    jib,
    carriage,
    mast,
    cabin,
    rearSteer,
    chassis,
    ...wheels.map((w) => w.spin),
  ];
  // Agrupar geometría estática por material, manteniendo nodos articulados.
  if (options.optimize !== false)
    for (const target of fixedGroups) mergeStatic(target);
  root.updateMatrixWorld(true);
  return {
    root,
    nodes,
    wheels,
    materials,
    spec,
    setLift(meters) {
      if (!Number.isFinite(meters))
        return carriage.position.y - spec.carriageBase;
      const value = THREE.MathUtils.clamp(meters, 0, spec.liftMax);
      carriage.position.y = spec.carriageBase + value;
      liftCable.scale.y = (0.176 - value) / 0.176;
      liftCable.position.y = 0.185 + value / 2;
      return value;
    },
    setSteer(angle) {
      if (!Number.isFinite(angle)) return -wheels[1].pivot.rotation.y;
      const value = THREE.MathUtils.clamp(angle, -spec.maxSteer, spec.maxSteer);
      for (const w of wheels)
        if (w.pivot.name.startsWith("wheel_rear_")) w.pivot.rotation.y = -value;
      steeringSpin.rotation.z = value * 2.5;
      return value;
    },
    setLoadVisible(value) {
      load.visible = Boolean(value);
    },
    setScale(value) {
      if (!Number.isFinite(value)) return;
      root.scale.setScalar(THREE.MathUtils.clamp(value, 0.25, 4));
    },
    dispose() {
      const geometries = new Set(),
        mats = new Set();
      root.traverse((o) => {
        if (o.geometry) geometries.add(o.geometry);
        for (const m of Array.isArray(o.material)
          ? o.material
          : o.material
            ? [o.material]
            : [])
          mats.add(m);
      });
      geometries.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

function mergeStatic(parent) {
  const buckets = new Map();
  parent.updateMatrixWorld(true);
  // Se consolidan sólo hijos Mesh directos; los grupos articulados se preservan.
  for (const child of [...parent.children]) {
    if (
      !child.isMesh ||
      child.isInstancedMesh ||
      child.userData.articulated ||
      Array.isArray(child.material)
    )
      continue;
    const key = child.material.uuid;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(child);
  }
  for (const parts of buckets.values()) {
    if (parts.length < 2) continue;
    const geometries = parts.map((p) => {
      p.updateMatrix();
      const g = p.geometry.clone().applyMatrix4(p.matrix);
      if (g.index) {
        const flat = g.toNonIndexed();
        g.dispose();
        return flat;
      }
      return g;
    });
    const combined = mergeGeometries(geometries, false);
    geometries.forEach((g) => g.dispose());
    if (!combined) continue;
    const merged = new THREE.Mesh(combined, parts[0].material);
    merged.name = parent.name + "_" + parts[0].material.color.getHexString();
    merged.userData.parts = parts.map((p) => p.name);
    merged.castShadow = true;
    merged.receiveShadow = true;
    for (const p of parts) {
      parent.remove(p);
      p.geometry.dispose();
    }
    parent.add(merged);
  }
}
