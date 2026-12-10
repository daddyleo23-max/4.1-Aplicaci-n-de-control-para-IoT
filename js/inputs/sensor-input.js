import { SensorManager } from "./sensors/sensor-manager.js";
import {
  validOrientation,
  smooth,
  calibrate,
  interpret,
  verticalAcceleration,
} from "./sensors/orientation-engine.js?v=workspace-20261210-r2";
import { initialShake, detectShake } from "./sensors/shake-engine.js";
import { StableInput } from "./stable-input.js?v=workspace-20261210-r2";
export function sensorInput({ router, notice }) {
  const $ = (id) => document.getElementById(id);
  let sample = null,
    motion = null,
    filtered = null,
    reference = null,
    samples = null,
    result = { kind: "invalid" },
    shake = initialShake(),
    pointer = null,
    pulsing = false,
    auxiliaryEpoch = 0,
    previous = null,
    shakeNeutralRequired = false;
  const angle = () => screen.orientation?.angle ?? window.orientation ?? 0;
  const gate = new StableInput({
    source: "sensors",
    router,
    lossMs: 450,
    recoverableKinds: ["conflict"],
    onState: (s) => ($("sensor-arm-state").textContent = s),
  });
  const recent = () =>
    validOrientation(sample) &&
    motion &&
    performance.now() - sample.time < 600 &&
    performance.now() - motion.time < 600;
  const manager = new SensorManager({
    onOrientation: (value) => {
      sample = value;
      if (value) filtered = smooth(value, filtered);
    },
    onMotion: (value) => {
      motion = value;
      if (
        router.source !== "sensors" ||
        !gate.armed ||
        !recent() ||
        pulsing ||
        shakeNeutralRequired
      )
        return;
      const vertical = verticalAcceleration(value.acceleration, sample);
      if (!Number.isFinite(vertical)) {
        shake = initialShake();
        return; // No linear acceleration: tilt still works, but no shake is inferred.
      }
      const found = detectShake(shake, { vertical, time: value.time });
      shake = found.state;
      if (found.kind === "pending") gate.pauseMotion();
      else if (found.kind === "command") {
        gate.cancel();
        pulsing = true;
        $("sensor-arm-state").textContent =
          "Sacudida confirmada · pulso de 500 ms";
        void router.pulse("sensors", found.command, 500).finally(() => {
          pulsing = false;
          if (router.source === "sensors" && !router.switching)
            notice("Pulso terminado. Suelta y vuelve a mantener habilitación.");
        });
      } else if (["rejected", "invalid"].includes(found.kind)) {
        gate.pauseMotion();
        shakeNeutralRequired = true;
        $("sensor-arm-state").textContent =
          "Sacudida no confirmada. Vuelve a neutral sin soltar.";
      }
    },
    onFault: (error) => {
      gate.disarm();
      notice(error.message);
    },
  });
  function close() {
    auxiliaryEpoch++;
    gate.cancel();
    manager.stop();
    sample = motion = filtered = reference = samples = null;
    shake = initialShake();
    shakeNeutralRequired = false;
    previous = null;
    pointer = null;
    pulsing = false;
    $("sensor-status").textContent = "Sensores apagados.";
    $("sensor-enable").disabled = false;
  }
  $("sensor-enable").onclick = async () => {
    if (router.source !== "sensors") return;
    try {
      if (await manager.start()) {
        sample = motion = filtered = null;
        $("sensor-enable").disabled = true;
        $("sensor-status").textContent =
          "Sensores activos; espera lecturas y calibra.";
      }
    } catch (error) {
      manager.stop();
      notice(error.message);
    }
  };
  $("sensor-close").onclick = () => {
    gate.disarm();
    close();
    void router.stop("sensors");
  };
  $("sensor-calibrate").onclick = () => {
    if (!manager.active || !recent() || angle() !== 0) {
      notice("Activa los sensores y mantén el teléfono en vertical.");
      return;
    }
    gate.disarm();
    samples = [];
    shake = initialShake();
    $("sensor-status").textContent = "Capturando 20 muestras estables…";
  };
  function press(event) {
    if (
      router.source !== "sensors" ||
      pointer !== null ||
      !manager.active ||
      !reference ||
      !recent() ||
      pulsing
    )
      return;
    event.preventDefault();
    try {
      gate.armNeutral(result);
      pointer = event.pointerId ?? "keyboard";
      if (event.pointerId !== undefined)
        $("sensor-hold").setPointerCapture(event.pointerId);
    } catch (error) {
      notice(error.message);
    }
  }
  function release(event) {
    if (
      pointer === null ||
      (event?.pointerId !== undefined && pointer !== event.pointerId)
    )
      return;
    pointer = null;
    shake = initialShake();
    shakeNeutralRequired = false;
    gate.disarm("Habilitación liberada.");
  }
  $("sensor-hold").onpointerdown = press;
  $("sensor-hold").onpointerup = release;
  $("sensor-hold").onpointercancel = release;
  $("sensor-hold").onlostpointercapture = release;
  $("sensor-hold").onkeydown = (e) => {
    if ([" ", "Enter"].includes(e.key) && !e.repeat) press(e);
  };
  $("sensor-hold").onkeyup = (e) => {
    if ([" ", "Enter"].includes(e.key)) release();
  };
  $("sensor-hold").onblur = () => {
    if (pointer === "keyboard") release();
  };
  $("sensor-hold").oncontextmenu = (e) => e.preventDefault();
  const timer = setInterval(() => {
    if (router.source !== "sensors" || !manager.active) return;
    if (samples && recent()) {
      samples.push({ ...sample });
      $("sensor-status").textContent =
        `Calibrando neutral ${samples.length}/20`;
      if (samples.length >= 20) {
        try {
          reference = calibrate(samples);
          $("sensor-status").textContent = "Neutral guardado.";
        } catch (error) {
          notice(error.message);
        }
        samples = null;
      }
    }
    result = interpret(filtered, reference, {
      now: performance.now(),
      screenAngle: angle(),
      previous,
      tiltEnter: Number($("sensor-sensitivity").value),
      tiltExit: Number($("sensor-sensitivity").value) * 0.7,
      invertForward: $("sensor-invert-drive").checked,
      invertTurn: $("sensor-invert-turn").checked,
    });
    if (!recent())
      result = { kind: "invalid", label: "Sin lecturas recientes" };
    previous = result.kind === "conflict" ? previous : result.command;
    if (shakeNeutralRequired && result.kind === "neutral") {
      shakeNeutralRequired = false;
      shake = initialShake();
    }
    $("sensor-reading").textContent =
      result.label +
      (result.delta
        ? ` · β ${result.delta.beta.toFixed(1)}° · γ ${result.delta.gamma.toFixed(1)}°`
        : "");
    $("sensor-hold").disabled =
      !reference ||
      angle() !== 0 ||
      (pointer === null && (!recent() || pulsing));
    if (!pulsing && !shake.phase && !shakeNeutralRequired) gate.update(result);
  }, 50);
  for (const id of [
    "sensor-sensitivity",
    "sensor-invert-drive",
    "sensor-invert-turn",
  ])
    $(id).onchange = () => {
      const n = Number($("sensor-sensitivity").value);
      if (!Number.isFinite(n) || n < 7 || n > 25)
        $("sensor-sensitivity").value = "12";
      gate.disarm("Ajuste cambiado; vuelve a neutral y habilita.");
    };
  // Auxiliary buttons are bounded one-shot inputs, independent of the tilt deadman.
  // Handle pointerdown directly: a second touch is not guaranteed to produce click.
  for (const [id, name] of [
    ["sensor-horn", "SONIDO"],
    ["sensor-speed", "VELOCIDAD"],
  ]) {
    const activate = async () => {
      if (router.source !== "sensors" || router.switching || pulsing) return;
      gate.cancel();
      pointer = null;
      shake = initialShake();
      shakeNeutralRequired = false;
      pulsing = true;
      const epoch = ++auxiliaryEpoch;
      const label = name === "SONIDO" ? "Claxon" : "Velocidad";
      $("sensor-arm-state").textContent = label + " · pulso de 500 ms";
      try {
        if (await router.stop("sensors")) {
          if (
            epoch !== auxiliaryEpoch ||
            router.source !== "sensors" ||
            router.switching
          )
            return;
          const ok = await router.pulse("sensors", name, 500);
          if (epoch === auxiliaryEpoch) {
            const message = ok
              ? label +
                " finalizado. Vuelve a mantener habilitación para inclinar."
              : label + " cancelado o sin confirmar.";
            $("sensor-arm-state").textContent = message;
            notice(message);
          }
        } else if (epoch === auxiliaryEpoch) {
          const message =
            "STOP sin confirmar. No se envió " + label.toLowerCase() + ".";
          $("sensor-arm-state").textContent = message;
          notice(message);
        }
      } finally {
        if (epoch === auxiliaryEpoch) pulsing = false;
      }
    };
    $(id).onpointerdown = (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      event.preventDefault();
      void activate();
    };
    $(id).onclick = (event) => {
      if (event.detail === 0) void activate(); // keyboard / assistive activation
    };
  }
  const rotate = () =>
    gate.disarm("Pantalla girada. Vuelve a vertical; neutral conservado.");
  screen.orientation?.addEventListener("change", rotate);
  window.addEventListener("orientationchange", rotate);
  return {
    close,
    cancel: () => {
      auxiliaryEpoch++;
      pulsing = false;
      gate.cancel();
      pointer = null;
      shake = initialShake();
      shakeNeutralRequired = false;
    },
    dispose: () => {
      clearInterval(timer);
      close();
      screen.orientation?.removeEventListener("change", rotate);
      window.removeEventListener("orientationchange", rotate);
    },
  };
}
