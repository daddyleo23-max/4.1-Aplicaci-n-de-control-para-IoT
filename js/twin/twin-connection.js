import { config, selectVehicle, clearVehicleSelection } from "../config.js";
import { request, api } from "../api-client.js";
import { currentToken, setAccountSession } from "../account-session.js";
import { VehicleEventChannel } from "../websocket-client.js";
import { TwinSync } from "./twin-sync.js";

export function initializeTwinConnection({
  motion,
  setMode,
  onObserved = () => {},
}) {
  const $ = (id) => document.getElementById(id);
  let epoch = 0,
    connectedUnit = null,
    monitor = false,
    busy = false,
    apiReady = false,
    healthVersion = 0;
  const log = (message) => {
    const row = document.createElement("li");
    row.textContent = new Date().toLocaleTimeString("es-MX") + " · " + message;
    $("sync-log").prepend(row);
    while ($("sync-log").children.length > 30) $("sync-log").lastChild.remove();
  };
  function status(message) {
    $("sync-message").textContent = message;
  }
  function render() {
    $("sync-login-button").disabled = busy;
    $("sync-connect").disabled =
      busy || !!connectedUnit || !currentToken() || !$("sync-unit").value;
    $("sync-arm").disabled = busy || !channel.ready || !apiReady;
    $("sync-arm").textContent = sync.armed
      ? "Pausar seguimiento"
      : "Activar seguimiento WSS";
    $("sync-arm").setAttribute("aria-pressed", String(sync.armed));
    $("sync-disconnect").disabled = busy || !connectedUnit;
    $("sync-logout").disabled = busy;
    $("sync-unit").disabled = busy || !!connectedUnit;
    $("sync-demo").disabled = !monitor;
  }
  const sync = new TwinSync(motion, {
    onStatus: (message) => {
      status(message);
      if (typeof channel !== "undefined") render();
    },
    onCommand: (event, { durationMs, estimatedDuration }) => {
      const reportedName =
        event.comando +
        (event.comandos?.[1] ? " + " + event.comandos[1].comando : "");
      $("sync-event").textContent =
        reportedName + " · unidad " + event.id_vehiculo;
      $("sync-duration").textContent =
        event.comando === "DETENER"
          ? "STOP recibido"
          : `${durationMs} ms · ${estimatedDuration ? "plazo visual estimado" : "duración informada"}`;
      $("sync-pose").textContent =
        "Pose estimada desde órdenes · sin telemetría de posición";
      onObserved(event);
      log(`WSS ${reportedName}; orden reportada, sin confirmación física.`);
    },
    onLatency: (ms) => {
      $("sync-latency").textContent =
        ms.toFixed(1) + " ms · recepción → render";
    },
  });
  const channel = new VehicleEventChannel({
    onState: (state, reason) => {
      $("sync-wss").textContent =
        state === "online"
          ? "Autorizado"
          : state === "connecting"
            ? "Conectando"
            : "Desconectado";
      if (state === "online") {
        sync.connection(true);
        log("WSS autorizado. El estado inicial no se reproduce.");
        // Query latest context after each manual connection, never animate that response.
        const generation = epoch;
        void api
          .vehicleState()
          .then((data) => {
            if (generation !== epoch) return;
            $("sync-snapshot").textContent =
              (data.comando || "Sin comando") +
              " · consulta REST; no es orden nueva";
          })
          .catch(() => {
            if (generation === epoch)
              $("sync-snapshot").textContent =
                "Estado REST no disponible; posición física desconocida";
          });
      } else {
        sync.connection(false);
        if (reason) {
          status(reason);
          log(reason);
        }
      }
      render();
    },
    onEvent: (event) => {
      const result = sync.receive(event);
      if (result.reason === "estado_inicial") {
        $("sync-snapshot").textContent =
          (event.estado?.comando || "Sin comando") +
          " · estado inicial; no se reproduce";
        $("sync-pose").textContent =
          "Posición física desconocida · sin telemetría";
      } else if (
        !result.accepted &&
        result.reason !== "desarmado" &&
        result.reason !== "tipo"
      )
        log("Evento ignorado: " + result.reason + ".");
    },
  });
  function disconnect(reason = "Canal cerrado. DEMO local disponible.") {
    epoch++;
    channel.close();
    sync.connection(false);
    connectedUnit = null;
    $("sync-wss").textContent = "Desconectado";
    if (monitor) {
      monitor = false;
      setMode(false);
    }
    $("sync-mode").textContent = "DEMO local";
    status(reason);
    render();
  }
  async function checkHealth() {
    const version = ++healthVersion;
    $("sync-api").textContent = "Comprobando";
    $("sync-rds").textContent = "Comprobando";
    const results = await Promise.allSettled([
      api.root(),
      api.databaseHealth(),
    ]);
    if (version !== healthVersion) return;
    apiReady = results[0].status === "fulfilled";
    $("sync-api").textContent = apiReady ? "Disponible" : "No disponible";
    $("sync-rds").textContent =
      results[1].status === "fulfilled" && results[1].value?.conectado === true
        ? "Disponible"
        : results[1].status === "fulfilled"
          ? "No conectado"
          : "Sin verificar";
    if (!apiReady && sync.armed)
      sync.disarm("API no disponible; seguimiento pausado.");
    if (!apiReady) {
      const reason =
        results[0].status === "rejected"
          ? results[0].reason.message
          : "Respuesta de salud no disponible";
      status(reason);
      log("Comprobación AWS: " + reason);
    } else if (!currentToken())
      status(
        "API disponible. Inicia sesión para elegir una unidad autorizada.",
      );
    render();
    return apiReady;
  }
  async function run(action) {
    if (busy) return;
    busy = true;
    render();
    try {
      await action();
    } catch (error) {
      status(error.message);
      log(error.message);
    } finally {
      busy = false;
      render();
    }
  }
  $("sync-check").onclick = () => void run(checkHealth);
  $("sync-login").onsubmit = (e) => {
    e.preventDefault();
    void run(async () => {
      const generation = ++epoch;
      const body = {
        correo: $("sync-email").value.trim(),
        password: $("sync-password").value,
      };
      $("sync-password").value = "";
      status("Iniciando sesión…");
      const response = await request("/auth/login", {
        method: "POST",
        body,
        accountBound: false,
      });
      if (generation !== epoch) return;
      if (
        typeof response.data?.access_token !== "string" ||
        !response.data?.usuario
      )
        throw new Error("Respuesta de sesión inválida.");
      setAccountSession(response.data);
      try {
        const result = await request("/mis-vehiculos");
        if (generation !== epoch) return;
        if (!Array.isArray(result.data?.vehiculos))
          throw new Error("Respuesta de unidades inválida.");
        $("sync-unit").replaceChildren();
        for (const unit of result.data.vehiculos) {
          if (!Number.isInteger(unit.id_vehiculo) || unit.id_vehiculo <= 0)
            continue;
          const option = document.createElement("option");
          option.value = unit.id_vehiculo;
          option.textContent = `${unit.identificador_unidad || unit.nombre || "Unidad"} · ID ${unit.id_vehiculo}`;
          $("sync-unit").append(option);
        }
        if ([...$("sync-unit").options].some((o) => o.value === "25"))
          $("sync-unit").value = "25";
        $("sync-login").hidden = true;
        $("sync-session").hidden = false;
        $("sync-identity").textContent =
          response.data.usuario.nombre ||
          response.data.usuario.correo ||
          "Sesión iniciada";
        status(
          $("sync-unit").options.length
            ? "Elige una unidad y conecta WSS. No necesitas reservarla."
            : "Esta cuenta no tiene unidades autorizadas.",
        );
        await checkHealth();
      } catch (error) {
        setAccountSession(null);
        throw error;
      }
    });
  };
  $("sync-connect").onclick = () =>
    void run(async () => {
      const unit = Number($("sync-unit").value);
      if (!Number.isInteger(unit) || unit <= 0)
        throw new Error("Elige una unidad autorizada.");
      const generation = ++epoch;
      status("Consultando catálogo autorizado…");
      selectVehicle(unit);
      const [catalog, healthy] = await Promise.all([
        api.commands(),
        checkHealth(),
      ]);
      if (generation !== epoch) return;
      if (!healthy)
        throw new Error("La API debe estar disponible antes de conectar.");
      if (!Array.isArray(catalog?.comandos))
        throw new Error("Catálogo de movimientos inválido.");
      sync.configure(unit, catalog.comandos);
      connectedUnit = unit;
      $("sync-event").textContent = "Esperando evento nuevo";
      $("sync-latency").textContent = "Sin medición";
      channel.open({ unit, token: currentToken(), url: config.websocketUrl });
    });
  $("sync-arm").onclick = () => {
    if (sync.armed) {
      sync.disarm(
        "Seguimiento pausado. Actívalo de nuevo para recibir movimientos.",
      );
      render();
      return;
    }
    try {
      if (!channel.ready || !apiReady)
        throw new Error("Comprueba API y conecta WSS primero.");
      if (!monitor) {
        monitor = true;
        setMode(true);
      }
      sync.arm();
      $("sync-mode").textContent = "WSS · sólo escucha";
      $("sync-pose").textContent =
        "Pose estimada; origen visual local, posición física desconocida";
      log(
        "Seguimiento activado manualmente. No se enviaron órdenes ni se reservó control.",
      );
      render();
    } catch (error) {
      status(error.message);
    }
  };
  $("sync-demo").onclick = () => {
    sync.disarm();
    monitor = false;
    setMode(false);
    $("sync-mode").textContent = "DEMO local";
    status(
      "DEMO local. El canal puede seguir conectado, pero no anima eventos.",
    );
    render();
  };
  $("sync-disconnect").onclick = () => disconnect();
  $("sync-logout").onclick = () =>
    void run(async () => {
      disconnect("Sesión cerrada.");
      try {
        await request("/auth/logout", { method: "POST" });
      } finally {
        healthVersion++;
        setAccountSession(null);
        clearVehicleSelection();
        $("sync-session").hidden = true;
        $("sync-login").hidden = false;
        $("sync-unit").replaceChildren();
        $("sync-email").value = "";
        $("sync-identity").textContent = "";
      }
    });
  const pause = (reason) => {
    if (sync.armed) {
      sync.disarm(reason);
      log(reason);
      render();
    }
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden)
      pause(
        "Pestaña oculta; seguimiento pausado. Actívalo manualmente al volver.",
      );
  });
  window.addEventListener("pagehide", () => {
    channel.close();
    sync.connection(false);
  });
  render();
  return {
    rendered: () => sync.rendered(),
    stop: (reason) =>
      pause(
        reason ||
          "STOP visual; seguimiento pausado. No se envió parada física.",
      ),
    isMonitoring: () => monitor,
  };
}
