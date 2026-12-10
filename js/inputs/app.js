import {
  inputUnitMode,
  remoteInputAllowed,
  inputUnitConfirmation,
} from "./unit-policy.js";
import { ControlArbiter } from "./control-arbiter.js";
import { cameraInput } from "./camera-input.js?v=workspace-20261210-r2";
import { sensorInput } from "./sensor-input.js?v=sensor-buttons-20261210-r5";
import { voiceInput } from "./voice-input.js";
import { twinBridge } from "./twin-bridge.js";
import { currentToken } from "../account-session.js";
import { config, hasSelectedVehicle } from "../config.js";
import { hasControlGrant } from "../control-session.js";
const labels = {
  joystick: "Joysticks",
  camera: "Cámara",
  sensors: "Sensores",
  voice: "Voz IA",
};
export function initializeInputs({
  commands,
  sendRemote,
  stopRemote,
  bindings,
}) {
  const $ = (id) => document.getElementById(id);
  let wsOnline = false,
    adapters = [],
    bridge,
    scopeVersion = 0,
    lastState = "";
  const log = (message) => {
    const row = document.createElement("li");
    row.textContent = new Date().toLocaleTimeString("es-MX") + " · " + message;
    $("input-log").prepend(row);
    while ($("input-log").children.length > 40)
      $("input-log").lastChild.remove();
  };
  const notice = (message) => {
    $("input-notice").textContent = message;
  };
  const ready = (source) =>
    Boolean(
      currentToken() &&
      hasSelectedVehicle() &&
      commands().length &&
      wsOnline &&
      hasControlGrant() &&
      remoteInputAllowed(source, scope().unit, $("input-test-unit").checked),
    );
  function render(state) {
    document.body.dataset.inputSource = state.source;
    $("input-source").value = state.source;
    $("input-source").disabled = state.switching;
    $("input-remote").checked = state.remote;
    $("input-remote").disabled =
      state.switching || (!state.remote && !ready(state.source));
    $("input-test-label").hidden = state.source === "joystick";
    $("input-unit-confirmation").textContent = inputUnitConfirmation(
      scope().unit,
    );
    $("input-test-unit").disabled =
      inputUnitMode(scope().unit) === "unsupported";
    $("input-mode-label").textContent =
      (state.remote
        ? scope().unit === 1
          ? "AWS · FÍSICO"
          : scope().unit === 25
            ? "AWS · PRUEBA"
            : "AWS"
        : "DEMO") +
      " · " +
      labels[state.source];
    for (const source of ["camera", "sensors", "voice"])
      $("input-" + source).hidden = state.source !== source;
    const signature = state.source + "|" + state.remote;
    if (signature !== lastState && !state.switching) {
      lastState = signature;
      log(
        "Modalidad " +
          labels[state.source] +
          " · " +
          (state.remote ? "AWS" : "DEMO local"),
      );
      notice(
        state.remote
          ? "AWS habilitado para la unidad " +
              config.vehicleId +
              (config.vehicleId === 1
                ? " · MONT-001 FÍSICO. Las órdenes llegan al ESP32 mediante el puente USB."
                : ". Una sola fuente activa; el gemelo espera eventos WSS.")
          : "DEMO local: las órdenes sólo animan el gemelo. AWS desactivado.",
      );
      bindings();
    }
    if (state.reason) notice(state.reason);
    bridge?.context();
  }
  const router = new ControlArbiter({
    ready,
    commands,
    sendRemote,
    stopRemote,
    sendLocal: (name, options) => {
      bridge?.local(name, options);
      document.querySelector("#current-command").textContent = name;
      document.querySelector("#action-feedback").textContent =
        "DEMO local · sin envío a AWS";
      log("DEMO · " + name);
    },
    stopLocal: () => bridge?.stop(),
    onInvalidate: (reason = {}) => {
      document.dispatchEvent(new CustomEvent("iot:stop-inputs"));
      for (const adapter of adapters)
        reason.sourceChange || reason.closeInputs
          ? adapter.close()
          : adapter.cancel();
    },
    onState: render,
    onFault: (error) => {
      notice(error.message);
      log(error.message);
    },
  });
  const scope = () => ({
    token: currentToken(),
    unit: hasSelectedVehicle() ? config.vehicleId : null,
    key:
      scopeVersion + ":" + (hasSelectedVehicle() ? config.vehicleId : "none"),
  });
  bridge = twinBridge({
    frame: $("control-twin"),
    onStop: () => void router.emergency("DETENER desde el visor 3D."),
    context: () => ({
      mode: router.remote ? "AWS" : "DEMO",
      source: router.source,
      unit: scope().unit,
      catalog: commands(),
      online: wsOnline,
      armed: router.remote && ready(router.source),
    }),
  });
  adapters = [
    cameraInput({ router, notice }),
    sensorInput({ router, notice }),
    voiceInput({ router, notice, session: scope, commands }),
  ];
  $("input-source").onchange = () =>
    void router.change({ source: $("input-source").value, remote: false });
  $("input-remote").onchange = () =>
    void router.change({ remote: $("input-remote").checked });
  $("input-test-unit").onchange = () => {
    if (
      !$("input-test-unit").checked &&
      router.remote &&
      router.source !== "joystick"
    )
      void router.emergency(
        "Confirmación de operación retirada; AWS desactivado.",
      );
    render(router.state());
  };
  $("input-emergency").onclick = () =>
    void router.emergency(
      "DETENER solicitado. AWS desactivado; vuelve a habilitar para continuar.",
    );
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      void router.emergency("DETENER prioritario con Escape.");
    }
  });
  document.addEventListener("iot:ws-message", (event) => {
    if (router.remote) bridge.event(event.detail);
  });
  document.addEventListener("iot:ws-state", (event) => {
    wsOnline = event.detail?.state === "online";
    if (!wsOnline && router.remote)
      void router.emergency(
        "WSS desconectado; envío desactivado. STOP remoto puede no haberse confirmado.",
      );
    bridge.context();
    render(router.state());
  });
  document.addEventListener("iot:control-grant", (event) => {
    if (!event.detail?.authorized && router.remote)
      void router.change({ remote: false, skipStop: true });
    render(router.state());
  });
  const reset = () => {
    scopeVersion++;
    wsOnline = false;
    $("input-test-unit").checked = false;
    void router.change({ remote: false, skipStop: true, closeInputs: true });
  };
  document.addEventListener("iot:account-session", reset);
  document.addEventListener("iot:select-vehicle", reset);
  document.addEventListener("iot:view", (event) => {
    if (event.detail?.name !== "control")
      void router.emergency("Fuera de CONTROL; entradas desactivadas.");
    else
      notice(
        router.remote
          ? "AWS habilitado."
          : "DEMO local: los controles sólo animan el gemelo.",
      );
  });
  const pause = () => {
    if (document.hidden) for (const adapter of adapters) adapter.close();
    if (router.remote || router.source !== "joystick")
      void router.emergency(
        "Pausa de ventana/pestaña. Vuelve a habilitar manualmente.",
      );
    else {
      document.dispatchEvent(new CustomEvent("iot:stop-inputs"));
      void router.stop();
    }
  };
  window.addEventListener("blur", pause);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  window.addEventListener(
    "offline",
    () => void router.emergency("Sin red. STOP remoto sin confirmar."),
  );
  window.addEventListener("pagehide", () => {
    for (const adapter of adapters) adapter.dispose();
    void router.emergency("Página cerrada.");
    bridge.dispose();
  });
  render(router.state());
  return {
    router,
    dispatch: (name, options = {}) => router.send("joystick", name, options),
    stopJoystick: () => router.stop("joystick"),
    refresh: () => {
      render(router.state());
      bridge.context();
    },
    emergency: () => router.emergency(),
  };
}
