import { Camera } from "./vision/camera.js";
import { HandTracker, connections } from "./vision/hand-tracker.js";
import { anatomy, interpret, calibrate } from "./vision/gesture-engine.js";
import { gestureTable } from "./vision/config.js";
import { StableInput } from "./stable-input.js?v=workspace-20261210-r2";
export function cameraInput({ router, notice }) {
  const $ = (id) => document.getElementById(id),
    video = $("input-video"),
    canvas = $("input-landmarks");
  const camera = new Camera(video);
  let tracker = null,
    running = false,
    starting = false,
    epoch = 0,
    reference = null,
    samples = null,
    last = 0,
    previous = null;
  const gate = new StableInput({
    source: "camera",
    router,
    onState: (s) => ($("camera-arm-state").textContent = s),
  });
  const state = (s) => ($("camera-status").textContent = s);
  function draw(hands) {
    const w = video.videoWidth,
      h = video.videoHeight;
    if (!w || !h) return;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    for (const hand of hands) {
      ctx.strokeStyle = hand.side === "Left" ? "#ffd047" : "#79e2bc";
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = 3;
      for (const [a, b] of connections) {
        ctx.beginPath();
        ctx.moveTo((1 - hand.points[a].x) * w, hand.points[a].y * h);
        ctx.lineTo((1 - hand.points[b].x) * w, hand.points[b].y * h);
        ctx.stroke();
      }
      for (const p of hand.points) {
        ctx.beginPath();
        ctx.arc((1 - p.x) * w, p.y * h, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  function frame(hands, time) {
    if (!running) return;
    last = time;
    if ($("camera-swap").checked)
      hands = hands.map((h) => ({
        ...h,
        side: h.side === "Left" ? "Right" : "Left",
      }));
    draw(hands);
    if (samples) {
      if (
        hands.length !== 2 ||
        hands.some((h) => !anatomy(h.points)?.fingers.slice(1).every(Boolean))
      )
        samples = [];
      else samples.push(hands);
      state(`Calibrando palmas ${samples.length}/20`);
      if (samples.length >= 20) {
        try {
          reference = calibrate(samples);
          state("Palmas calibradas.");
        } catch (error) {
          notice(error.message);
        }
        samples = null;
      }
    }
    const result = interpret(hands, reference, {
      mirrorView: true,
      invertDrive: $("camera-invert-drive").checked,
      invertSteering: $("camera-invert-turn").checked,
      previousDrive: previous,
    });
    previous = result.command;
    state(result.label);
    gate.update(result, time);
  }
  async function close() {
    epoch++;
    gate.cancel();
    running = starting = false;
    tracker?.close();
    tracker = null;
    camera.close();
    reference = null;
    samples = null;
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
    state("Cámara apagada.");
    $("camera-start").disabled = false;
    $("camera-calibrate").disabled = true;
    $("camera-arm").disabled = true;
  }
  $("camera-start").onclick = async () => {
    if (router.source !== "camera" || starting || running) return;
    const generation = ++epoch,
      t = new HandTracker();
    tracker = t;
    starting = true;
    $("camera-start").disabled = true;
    state("Cargando reconocimiento de manos…");
    try {
      await t.load();
      if (generation !== epoch) {
        t.close();
        return;
      }
      if (!(await camera.start()) || generation !== epoch) return;
      running = true;
      last = performance.now();
      $("camera-calibrate").disabled = false;
      state("Cámara activa; calibra ambas palmas.");
      t.start(video, frame, (error) => {
        void close();
        void router.stop("camera");
        notice(error.message);
      });
    } catch (error) {
      if (generation === epoch) {
        await close();
        notice(error.message);
      }
    } finally {
      if (generation === epoch) starting = false;
    }
  };
  $("camera-close").onclick = () => {
    void gate.disarm();
    void close();
    void router.stop("camera");
  };
  $("camera-calibrate").onclick = () => {
    if (!running) return;
    gate.disarm();
    reference = null;
    samples = [];
    state("Muestra ambas palmas abiertas y quietas.");
    $("camera-arm").disabled = false;
  };
  $("camera-arm").onclick = () => {
    if (running && reference) gate.requestArm();
    else notice("Termina la calibración de ambas palmas primero.");
  };
  for (const id of ["camera-swap", "camera-invert-drive", "camera-invert-turn"])
    $(id).onchange = () => {
      gate.disarm();
      reference = null;
      $("camera-arm").disabled = true;
      state("Ajuste cambiado: vuelve a calibrar.");
    };
  const watchdog = setInterval(() => {
    if (running && performance.now() - last > 600)
      gate.disarm("Cámara sin fotogramas recientes; vuelve a habilitar.");
  }, 150);
  for (const row of gestureTable) {
    const tr = document.createElement("tr");
    for (const value of row) {
      const td = document.createElement("td");
      td.textContent = value;
      tr.append(td);
    }
    $("camera-gesture-table").append(tr);
  }
  return {
    close: () => {
      void close();
    },
    cancel: () => gate.cancel(),
    dispose: () => {
      clearInterval(watchdog);
      void close();
    },
  };
}
