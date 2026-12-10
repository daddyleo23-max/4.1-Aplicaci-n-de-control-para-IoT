import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { buildForklift } from "./twin-model.js";
import { TwinMotion } from "./twin-motion.js";
import { TwinPlayground } from "./twin-playground.js";
import { buildPlaygroundView } from "./twin-playground-view.js";
import { TwinSync } from "./twin-sync.js";
import { initializeTwinConnection } from "./twin-connection.js";
import { DIMENSIONS } from "./twin-config.js";
const embedded =
  new URLSearchParams(location.search).get("embedded") === "control" &&
  window.parent !== window;
if (embedded) document.body.classList.add("embedded-control");
let embeddedSync,
  embeddedMode = "DEMO",
  embeddedContext = "";
const $ = (id) => document.getElementById(id);
const viewport = $("viewport"),
  loading = $("loading");
let renderer,
  model,
  controls,
  frame = 0,
  last = performance.now(),
  lastStat = last,
  frames = 0,
  currentView = "iso",
  lastCommand = "Sin movimiento";
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdce2de);
scene.fog = new THREE.Fog(0xdce2de, 8, 20);
const camera = new THREE.PerspectiveCamera(34, 1, 0.005, 12);
const motionLabels = {
  ADELANTE: "Avanzar",
  ATRAS: "Retroceder",
  GIRAR_IZQUIERDA: "Giro izquierdo",
  GIRAR_DERECHA: "Giro derecho",
  SUBIR_HORQUILLA: "Subir gancho",
  BAJAR_HORQUILLA: "Bajar gancho",
  SONIDO: "Claxon",
  VELOCIDAD: "Velocidad",
  DETENER: "DETENER",
};
let motion, playground, yard, connection;
let audioContext;
const sounding = new Set();
function silenceHorn() {
  for (const oscillator of sounding) {
    try {
      oscillator.stop();
    } catch {}
  }
  sounding.clear();
}
async function soundHorn() {
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) throw new Error("Audio no disponible");
    audioContext ||= new Context();
    await audioContext.resume();
    if (document.hidden) return;
    silenceHorn();
    const now = audioContext.currentTime;
    const gain = audioContext.createGain();
    gain.connect(audioContext.destination);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.018);
    gain.gain.setValueAtTime(0.075, now + 0.22);
    gain.gain.linearRampToValueAtTime(0, now + 0.3);
    let remaining = 2;
    for (const frequency of [392, 523]) {
      const oscillator = audioContext.createOscillator();
      oscillator.type = "triangle";
      oscillator.frequency.value = frequency;
      oscillator.connect(gain);
      sounding.add(oscillator);
      oscillator.onended = () => {
        sounding.delete(oscillator);
        oscillator.disconnect();
        if (!--remaining) gain.disconnect();
      };
      oscillator.start(now);
      oscillator.stop(now + 0.32);
    }
    text("last-command", "Claxon local · sonido del navegador");
  } catch {
    text("last-command", "Claxon: el navegador no permitió reproducir audio");
  }
}
function reflectSpeed() {
  if (!motion) return;
  const fast = motion.speedFactor > 1,
    label = fast ? "Velocidad · 2×" : "Velocidad · 1×";
  if ($("speed").textContent !== label) $("speed").textContent = label;
  $("speed").setAttribute("aria-pressed", String(fast));
}
const heldKeys = new Set(),
  heldPointers = new Map();
let driving = false,
  steeringInput = false;
const floorGroup = new THREE.Group();
scene.add(floorGroup);
const plane = new THREE.Mesh(
  new THREE.PlaneGeometry(8, 8),
  new THREE.MeshStandardMaterial({
    color: 0xd2dbd4,
    roughness: 0.95,
    metalness: 0,
  }),
);
plane.rotation.x = -Math.PI / 2;
plane.position.y = -0.002;
plane.receiveShadow = true;
floorGroup.add(plane);
const contact = new THREE.Group();
floorGroup.add(contact);
const shadowCanvas = document.createElement("canvas");
shadowCanvas.width = 256;
shadowCanvas.height = 128;
const shadowCtx = shadowCanvas.getContext("2d");
if (shadowCtx) {
  shadowCtx.translate(128, 64);
  shadowCtx.scale(1, 0.5);
  const g = shadowCtx.createRadialGradient(0, 0, 8, 0, 0, 115);
  g.addColorStop(0, "rgba(0,0,0,.38)");
  g.addColorStop(0.5, "rgba(0,0,0,.15)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  shadowCtx.fillStyle = g;
  shadowCtx.fillRect(-128, -128, 256, 256);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.39, 0.23),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(shadowCanvas),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      opacity: 0.7,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(-0.015, -0.0013, 0);
  contact.add(shadow);
}
const grid = new THREE.GridHelper(3, 60, 0x9daa9f, 0xb7c3b9);
grid.position.y = -0.0018;
grid.material.transparent = true;
grid.material.opacity = 0.32;
floorGroup.add(grid);
const key = new THREE.DirectionalLight(0xfff7e4, 2.8);
key.position.set(1.1, 2.2, 1.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, {
  left: -1.5,
  right: 1.5,
  top: 1.5,
  bottom: -1.5,
  near: 0.02,
  far: 5,
});
key.shadow.normalBias = 0.0007;
key.shadow.bias = -0.00004;
key.shadow.camera.updateProjectionMatrix();
scene.add(key);
const fill = new THREE.DirectionalLight(0xddeaff, 0.9);
fill.position.set(-0.45, 0.35, -0.45);
scene.add(fill);
scene.add(new THREE.HemisphereLight(0xf9fffa, 0x7e877c, 1.3));
const perspectives = {
  yard: {
    label: "Pista de práctica · física local",
    direction: [0.7, 1.2, 0.9],
  },
  iso: { label: "Perspectiva ¾", direction: [1, 0.65, 1.05] },
  front: { label: "Vista frontal", direction: [1, 0.03, 0] },
  rear: { label: "Vista posterior", direction: [-1, 0.03, 0] },
  left: { label: "Lateral izquierdo", direction: [0, 0.03, 1] },
  right: { label: "Lateral derecho", direction: [0, 0.03, -1] },
  top: { label: "Vista superior", direction: [0, 1, 0.001] },
  bottom: { label: "Vista inferior", direction: [0, -1, 0.001] },
};
function setView(name = "iso") {
  if (!model) return;
  currentView = name;
  const p = perspectives[name] || perspectives.iso;
  model.root.updateMatrixWorld(true);
  const targetObject =
    name === "yard" && yard?.root.visible ? yard.root : model.root;
  const bounds = new THREE.Box3().setFromObject(targetObject),
    center = bounds.getCenter(new THREE.Vector3()),
    size = bounds.getSize(new THREE.Vector3());
  const direction = new THREE.Vector3(...p.direction).normalize();
  camera.up.set(0, 1, 0);
  if (name === "top") camera.up.set(1, 0, 0);
  if (name === "bottom") camera.up.set(-1, 0, 0);
  const right = new THREE.Vector3()
      .crossVectors(camera.up, direction)
      .normalize(),
    up = new THREE.Vector3().crossVectors(direction, right).normalize(),
    tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)),
    tanH = tanV * camera.aspect;
  let distance = 0;
  // Ajustar por cajas de cada pieza, evitando los grandes espacios vacíos de la caja global.
  targetObject.traverse((part) => {
    if (!part.isMesh) return;
    if (part.isInstancedMesh) {
      if (!part.boundingBox) part.computeBoundingBox();
    } else if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
    const box = part.isInstancedMesh
      ? part.boundingBox
      : part.geometry.boundingBox;
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y])
        for (const z of [box.min.z, box.max.z]) {
          const corner = new THREE.Vector3(x, y, z)
              .applyMatrix4(part.matrixWorld)
              .sub(center),
            depth = corner.dot(direction);
          distance = Math.max(
            distance,
            Math.abs(corner.dot(up)) / tanV + depth,
            Math.abs(corner.dot(right)) / tanH + depth,
          );
        }
  });
  camera.position.copy(center).add(direction.multiplyScalar(distance * 1.12));
  camera.lookAt(center);
  // OrbitControls cachea el eje vertical al construirse; recrearlo al cambiar vista.
  controls?.dispose();
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 0.12;
  controls.maxDistance = 7;
  controls.maxPolarAngle = Math.PI;
  controls.target.copy(center);
  controls.update();
  floorGroup.visible = name !== "bottom";
  renderer.render(scene, camera);
  text("view-label", p.label);
  for (const button of document.querySelectorAll("[data-camera]"))
    button.classList.toggle("is-active", button.dataset.camera === name);
}
function text(id, value) {
  $(id).textContent = value;
}
function reflectPose() {
  if (!motion) return;
  $("lift").value = String(
    Math.round((motion.pose.lift / model.spec.liftMax) * 100),
  );
  text("lift-value", Math.round(Number($("lift").value)) + " %");
  $("steer").value = String(
    Math.round((motion.pose.steer / model.spec.maxSteer) * 100),
  );
  text(
    "steer-value",
    Math.round(THREE.MathUtils.radToDeg(motion.pose.steer)) + "°",
  );
}
function resize() {
  const { width, height } = viewport.getBoundingClientRect();
  if (width < 1 || height < 1) return;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}
function stop(reason = "DETENER local") {
  if (embedded && reason === "DETENER local")
    window.parent.postMessage(
      { app: "CONTROL_TWIN_V1", type: "request-stop" },
      location.origin,
    );
  silenceHorn();
  connection?.stop(reason);
  heldKeys.clear();
  heldPointers.clear();
  driving = false;
  steeringInput = false;
  for (const b of document.querySelectorAll("[data-drive]"))
    b.classList.remove("is-held");
  motion?.stop(reason);
  lastCommand = reason;
  text("last-command", reason);
}
function render(now) {
  frame = 0;
  if (document.hidden) return;
  const dt = (now - last) / 1000;
  last = now;
  const pressed = new Set([...heldKeys, ...heldPointers.values()]);
  const enabled = !!motion.environment;
  const direction = enabled
    ? Number(pressed.has("up")) - Number(pressed.has("down"))
    : 0;
  const turn = enabled
    ? Number(pressed.has("left")) - Number(pressed.has("right"))
    : 0;
  if (turn) {
    motion.pose.steer = model.setSteer(
      motion.pose.steer + turn * model.spec.turnRate * Math.min(dt, 0.05),
    );
    steeringInput = true;
  } else if (steeringInput) {
    motion.pose.steer = model.setSteer(
      THREE.MathUtils.damp(motion.pose.steer, 0, 12, Math.min(dt, 0.05)),
    );
    if (Math.abs(motion.pose.steer) < 0.002) {
      motion.pose.steer = model.setSteer(0);
      steeringInput = false;
    }
  }
  if (direction) {
    motion.command(direction > 0 ? "ADELANTE" : "ATRAS", { durationMs: 150 });
    driving = true;
    text(
      "last-command",
      direction > 0 ? "Avance · mantén pulsado" : "Reversa · mantén pulsado",
    );
  } else if (driving) {
    motion.stop();
    driving = false;
    text("last-command", "Mando liberado · DETENER local");
  }
  const previous = { ...motion.pose };
  motion.update(dt);
  if (enabled) {
    yard.sync();
    $("detach-trailer").disabled = !playground.attached;
    text(
      "trailer-state",
      playground.attached
        ? "Remolque enganchado · listo para arrastrar"
        : "Remolque libre · acércate de reversa",
    );
  }
  if ((enabled || connection?.isMonitoring()) && currentView !== "yard") {
    const shift = new THREE.Vector3(
      motion.pose.x - previous.x,
      0,
      motion.pose.z - previous.z,
    );
    controls.target.add(shift);
    camera.position.add(shift);
  }
  contact.position.set(motion.pose.x, 0, motion.pose.z);
  contact.rotation.y = motion.pose.yaw;
  contact.scale.copy(model.root.scale);
  controls.update();
  renderer.render(scene, camera);
  connection?.rendered();
  embeddedSync?.rendered();
  reflectPose();
  reflectSpeed();
  frames++;
  if (now - lastStat >= 1000) {
    const fps = Math.round((frames * 1000) / (now - lastStat));
    text(
      "performance",
      `${fps} FPS · ${Math.round(renderer.info.render.triangles / 1000)}k triángulos · ${renderer.info.render.calls} draws`,
    );
    frames = 0;
    lastStat = now;
  }
  frame = requestAnimationFrame(render);
}
try {
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute(
    "aria-label",
    "Modelo 3D del montacargas amarillo con gancho; arrastra para girar",
  );
  renderer.domElement.tabIndex = 0;
  viewport.prepend(renderer.domElement);
  const pmrem = new THREE.PMREMGenerator(renderer),
    room = new RoomEnvironment(),
    env = pmrem.fromScene(room, 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.65;
  room.dispose();
  pmrem.dispose();
  model = buildForklift();
  scene.add(model.root);
  playground = new TwinPlayground();
  yard = buildPlaygroundView(playground);
  scene.add(yard.root);
  motion = new TwinMotion(model, {
    environment: playground,
    onStop: (reason) => {
      text(
        "last-command",
        reason === "plazo_local"
          ? "Pulso terminado · DETENER local"
          : reason === "limite_visual"
            ? "Límite visual alcanzado · DETENER"
            : lastCommand,
      );
    },
  });
  new ResizeObserver(() => {
    resize();
    if (model) setView(currentView);
  }).observe(viewport);
  resize();
  setView("yard");
  $("scale").disabled = true;
  loading.hidden = true;
  text("model-state", "Modelo listo · DEMO sin red");
  frame = requestAnimationFrame(render);
  renderer.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    stop("Visor detenido: contexto WebGL perdido");
    cancelAnimationFrame(frame);
    frame = 0;
    text("model-state", "WebGL no disponible; recarga para recuperar");
  });
  for (const [label, key, factor = 1] of DIMENSIONS) {
    const dt = document.createElement("dt"),
      dd = document.createElement("dd");
    dt.textContent = label;
    dd.textContent =
      (model.spec[key] * factor * 100).toFixed(1) + " cm · estimado";
    $("dimensions").append(dt, dd);
  }
} catch (e) {
  loading.hidden = false;
  loading.textContent =
    "No se pudo abrir el modelo 3D. Comprueba WebGL y vuelve a cargar la página.";
  text("model-state", "Error al cargar el modelo");
  console.error("Visor 3D:", e);
}
for (const button of document.querySelectorAll("[data-camera]"))
  button.addEventListener("click", () => setView(button.dataset.camera));
$("home-view").onclick = () => setView();
$("lift").oninput = () => {
  if (!motion) return;
  motion.setLift((Number($("lift").value) / 100) * model.spec.liftMax);
  reflectPose();
  renderer.render(scene, camera);
  text("last-command", "Elevación ajustada localmente");
};
$("steer").oninput = () => {
  if (!motion) return;
  motion.setSteer((Number($("steer").value) / 100) * model.spec.maxSteer);
  reflectPose();
  renderer.render(scene, camera);
  text("last-command", "Dirección trasera ajustada localmente");
};
$("show-load").onchange = () => model?.setLoadVisible($("show-load").checked);
$("scale").oninput = () => {
  const v = Number($("scale").value) / 100;
  model?.setScale(v);
  text("scale-value", v.toFixed(2) + "×");
};
$("horn").onclick = () => {
  if (motion?.command("SONIDO")) void soundHorn();
};
$("speed").onclick = () => {
  if (motion?.command("VELOCIDAD")) {
    reflectSpeed();
    text(
      "last-command",
      motion.speedFactor > 1
        ? "Velocidad rápida · 2×"
        : "Velocidad normal · 1×",
    );
  }
};
$("stop").onclick = () => stop();
$("reset-pose").onclick = () => {
  stop();
  motion?.reset();
  yard?.sync();
  reflectPose();
  setView();
  text("last-command", "Pose virtual restablecida; sin efecto físico");
};
for (const button of document.querySelectorAll("[data-command]"))
  button.onclick = () => {
    if (motion?.command(button.dataset.command)) {
      lastCommand = motionLabels[button.dataset.command] + " · pulso local";
      text("last-command", lastCommand);
    }
  };
const keyMap = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  s: "down",
  a: "left",
  d: "right",
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    stop();
    return;
  }
  if (
    !motion?.environment ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    $("reference-dialog").open ||
    e.target.closest("input,textarea,select,[contenteditable]")
  )
    return;
  const action = keyMap[e.key] || keyMap[e.key.toLowerCase()];
  if (action) {
    e.preventDefault();
    if (!e.repeat || heldKeys.has(action)) heldKeys.add(action);
  }
});
document.addEventListener("keyup", (e) => {
  const action = keyMap[e.key] || keyMap[e.key.toLowerCase()];
  if (action) {
    heldKeys.delete(action);
    if ((action === "up" || action === "down") && driving) {
      motion?.stop();
      driving = false;
    }
  }
});
for (const b of document.querySelectorAll("[data-drive]")) {
  b.addEventListener("pointerdown", (e) => {
    if (!motion?.environment) return;
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    heldPointers.set(e.pointerId, b.dataset.drive);
    b.classList.add("is-held");
  });
  const release = (e) => {
    heldPointers.delete(e.pointerId);
    b.classList.remove("is-held");
    if (driving) {
      motion?.stop();
      driving = false;
    }
  };
  b.addEventListener("pointerup", release);
  b.addEventListener("pointercancel", release);
  b.addEventListener("lostpointercapture", release);
}
$("yard-view").onclick = () => setView("yard");
$("reset-yard").onclick = () => {
  stop();
  playground.reset();
  motion.reset();
  yard.sync();
  reflectPose();
  setView("yard");
};
$("detach-trailer").onclick = () => {
  stop();
  playground.detach();
  text("trailer-state", "Remolque desenganchado");
};
$("yard-enabled").onchange = () => {
  stop();
  const enabled = $("yard-enabled").checked;
  motion.environment = enabled ? playground : null;
  motion.reset();
  playground.reset();
  yard.sync();
  yard.root.visible = enabled;
  $("drive-pad").hidden = !enabled;
  $("scale").disabled = enabled;
  $("yard-view").disabled = !enabled;
  $("reset-yard").disabled = !enabled;
  $("detach-trailer").disabled = true;
  model.setScale(1);
  $("scale").value = "100";
  text("scale-value", "1.00×");
  text(
    "trailer-state",
    enabled
      ? "Remolque libre · acércate de reversa"
      : "Pista desactivada · inspección del modelo",
  );
  setView(enabled ? "yard" : "iso");
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stop("Pausa de pestaña · DETENER local");
    cancelAnimationFrame(frame);
    frame = 0;
  } else if (renderer && motion && !frame) {
    last = performance.now();
    lastStat = last;
    frames = 0;
    frame = requestAnimationFrame(render);
  }
});
window.addEventListener("blur", () => stop("Pérdida de foco · DETENER local"));
window.addEventListener("pagehide", () => {
  stop();
  cancelAnimationFrame(frame);
});
$("fullscreen").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (viewport.requestFullscreen) await viewport.requestFullscreen();
    else
      text("last-command", "Pantalla completa no disponible en este navegador");
  } catch {
    text("last-command", "El navegador no permitió pantalla completa");
  }
};
$("export-model").onclick = async () => {
  if (!model) return;
  const button = $("export-model");
  button.disabled = true;
  stop("Exportación · DETENER local");
  try {
    const data = await new GLTFExporter().parseAsync(model.root, {
      binary: true,
      onlyVisible: true,
      trs: true,
    });
    const blob = new Blob([data], { type: "model/gltf-binary" }),
      url = URL.createObjectURL(blob),
      link = document.createElement("a");
    link.href = url;
    link.download = "montacargas-gancho-proporciones-estimadas.glb";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    text(
      "last-command",
      `GLB exportado · ${(blob.size / 1024 / 1024).toFixed(2)} MB`,
    );
  } catch (e) {
    text("last-command", "No se pudo exportar el GLB.");
    console.error("Exportación GLB:", e);
  } finally {
    button.disabled = false;
  }
};
const refs = {
  left: "lateral-izquierdo.png",
  front: "frente.png",
  right: "lateral-derecho.png",
  rear: "atras.png",
  top: "arriba.png",
  bottom: "abajo.png",
};
function showRef(view = "left") {
  $("reference-missing").hidden = true;
  $("reference-image").hidden = false;
  $("reference-image").src = "./.referencias/" + refs[view];
  $("reference-image").alt = "Tu montacargas · " + perspectives[view].label;
  setView(view);
}
$("reference-image").onerror = () => {
  $("reference-image").hidden = true;
  $("reference-missing").hidden = false;
};
$("reference").onclick = () => {
  stop("Comparación · DETENER local");
  showRef();
  $("reference-dialog").showModal();
};
$("close-reference").onclick = () => $("reference-dialog").close();
for (const button of document.querySelectorAll("[data-ref]"))
  button.onclick = () => showRef(button.dataset.ref);

if (motion && !embedded)
  connection = initializeTwinConnection({
    motion,
    setMode(monitor) {
      stop("Cambio de modo · animación detenida");
      motion.environment = monitor
        ? null
        : $("yard-enabled").checked
          ? playground
          : null;
      motion.reset();
      playground.reset();
      yard.sync();
      yard.root.visible = !monitor && $("yard-enabled").checked;
      for (const id of [
        "lift",
        "steer",
        "scale",
        "yard-enabled",
        "yard-view",
        "reset-yard",
        "detach-trailer",
        "horn",
        "speed",
      ])
        $(id).disabled = monitor;
      if (!monitor) {
        $("scale").disabled = $("yard-enabled").checked;
        $("detach-trailer").disabled = true;
      }
      for (const button of document.querySelectorAll("[data-command]"))
        button.disabled = monitor;
      $("drive-pad").hidden = monitor || !$("yard-enabled").checked;
      model.setScale(1);
      $("scale").value = "100";
      text("scale-value", "1.00×");
      text("mode-label", monitor ? "WSS · SÓLO ESCUCHA" : "DEMO LOCAL");
      text(
        "pose-state",
        monitor
          ? "Pose estimada · posición física desconocida"
          : "Pose virtual estimada",
      );
      text(
        "model-state",
        monitor
          ? "Escucha WSS · sin control físico"
          : "Modelo listo · DEMO sin red",
      );
      setView(monitor ? "iso" : $("yard-enabled").checked ? "yard" : "iso");
    },
    onObserved(event) {
      text(
        "last-command",
        "WSS · " +
          event.comando +
          (event.comandos?.[1] ? " + " + event.comandos[1].comando : "") +
          " · unidad " +
          event.id_vehiculo,
      );
      if (event.comando === "SONIDO") void soundHorn();
      reflectSpeed();
    },
  });

if (motion && embedded) {
  const ready = () =>
    window.parent.postMessage(
      { app: "CONTROL_TWIN_V1", type: "ready" },
      location.origin,
    );
  embeddedSync = new TwinSync(motion, {
    onStatus: (message) => text("pose-state", message),
    onCommand: (event) => {
      text(
        "last-command",
        "WSS · " +
          event.comando +
          (event.comandos?.[1] ? " + " + event.comandos[1].comando : ""),
      );
      if (event.comando === "SONIDO") void soundHorn();
    },
    onLatency: (ms) =>
      text(
        "pose-state",
        "Pose estimada · WSS → render " + ms.toFixed(1) + " ms",
      ),
  });
  $("drive-pad").hidden = true;
  yard.root.visible = false;
  motion.environment = null;
  setView("iso");
  window.addEventListener("message", (event) => {
    if (
      event.origin !== location.origin ||
      event.source !== window.parent ||
      event.data?.app !== "CONTROL_TWIN_V1"
    )
      return;
    const data = event.data;
    if (data.type === "hello") {
      ready();
      return;
    }
    if (data.type === "stop") {
      motion.stop();
      text("last-command", "DETENER local");
      return;
    }
    if (data.type === "context") {
      const signature = JSON.stringify(data);
      if (signature === embeddedContext) return;
      embeddedContext = signature;
      const changedMode = embeddedMode !== data.mode,
        previousEnvironment = motion.environment;
      embeddedMode = data.mode;
      motion.stop();
      motion.environment = data.mode === "DEMO" ? playground : null;
      yard.root.visible = data.mode === "DEMO";
      if (changedMode || previousEnvironment !== motion.environment) {
        motion.reset();
        yard.sync();
        setView(data.mode === "DEMO" ? "yard" : "iso");
      }
      if (data.mode === "AWS") {
        try {
          embeddedSync.configure(
            data.unit,
            Array.isArray(data.catalog) ? data.catalog : [],
          );
          embeddedSync.connection(data.online === true);
          if (data.armed === true) embeddedSync.arm();
        } catch {
          embeddedSync.disarm("Catálogo o sesión sin verificar.");
        }
        text("model-state", "AWS · animación sólo por WSS");
      } else {
        embeddedSync.disarm("DEMO local · sin órdenes físicas");
        text("model-state", "DEMO · " + (data.source || "joystick"));
      }
      return;
    }
    if (data.type === "event" && embeddedMode === "AWS") {
      embeddedSync.receive(data.event);
      return;
    }
    if (data.type === "local" && embeddedMode === "DEMO") {
      if (motion.command(data.name, data.options || {})) {
        text("last-command", "DEMO · " + data.name);
        if (data.name === "SONIDO") void soundHorn();
      }
    }
  });
  ready();
}
