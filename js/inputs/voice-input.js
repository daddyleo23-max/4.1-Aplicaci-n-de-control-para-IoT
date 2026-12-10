import { AIClient } from "./voice/ai-client.js";
import { AudioManager } from "./voice/audio-manager.js";
import { validateProposal } from "./voice/proposal.js";
import { supported } from "./voice/config.js";
export function voiceInput({ router, notice, session, commands }) {
  const $ = (id) => document.getElementById(id),
    ai = new AIClient();
  let epoch = 0,
    blob = null,
    url = null,
    proposal = null,
    thinking = false,
    confirming = false;
  function render() {
    $("voice-confirm").disabled = !proposal || thinking || confirming;
    $("voice-record").disabled = audio.recording || thinking || confirming;
    $("voice-finish").disabled = !audio.recording;
    $("voice-interpret").disabled = thinking || confirming || audio.recording;
  }
  function revoke() {
    if (url) URL.revokeObjectURL(url);
    url = null;
    blob = null;
    $("voice-playback").removeAttribute("src");
    $("voice-playback").hidden = true;
  }
  function invalidate() {
    epoch++;
    ai.cancel();
    proposal = null;
    thinking = false;
    $("voice-expiry").textContent = "";
    $("voice-proposal").textContent = "Sin propuesta vigente.";
    $("voice-confirm").disabled = true;
  }
  const audio = new AudioManager({
    onWave: (_values, time) => {
      $("voice-state").textContent = `Grabando ${(time / 1000).toFixed(1)} s…`;
    },
    onLimit: () => void finish(),
    onError: (error) => {
      invalidate();
      notice(error.message);
      render();
    },
  });
  async function finish() {
    const generation = epoch;
    try {
      const recording = await audio.stop();
      if (generation !== epoch || !recording) return;
      blob = recording.blob;
      url = URL.createObjectURL(blob);
      $("voice-playback").src = url;
      $("voice-playback").hidden = false;
      $("voice-state").textContent =
        "Audio listo. Interpreta y revisa antes de confirmar.";
    } catch (error) {
      notice(error.message);
    } finally {
      render();
    }
  }
  $("voice-record").onclick = async () => {
    if (router.source !== "voice") return;
    invalidate();
    revoke();
    const generation = epoch;
    try {
      await audio.start();
      if (generation !== epoch) audio.cancel();
    } catch (error) {
      notice(error.message);
    }
    render();
  };
  $("voice-finish").onclick = () => void finish();
  $("voice-cancel-audio").onclick = () => {
    invalidate();
    audio.cancel();
    revoke();
    render();
  };
  $("voice-interpret").onclick = async () => {
    if (router.source !== "voice" || thinking || confirming) return;
    invalidate();
    const generation = epoch,
      scope = session();
    thinking = true;
    render();
    $("voice-state").textContent = "Interpretando con IA…";
    try {
      const text = $("voice-text").value.trim();
      if (text && blob)
        throw new Error(
          "Cancela el audio para interpretar texto, o borra el texto para usar el audio.",
        );
      const response = await ai.interpret({
        blob,
        text,
        provider: $("voice-provider").value,
        unit: scope.unit,
        token: scope.token,
        consent: $("voice-consent").checked,
      });
      if (
        generation !== epoch ||
        router.source !== "voice" ||
        scope.key !== session().key
      )
        return;
      const catalog = router.remote
        ? commands()
        : supported.map((nombre) => ({ nombre, activo: true }));
      const value = validateProposal(response.propuesta, catalog);
      proposal = {
        value,
        expires: performance.now() + 30000,
        scope: scope.key,
        route: router.generation,
      };
      $("voice-proposal").textContent = JSON.stringify(value, null, 2);
      $("voice-state").textContent =
        "Revisa la transcripción y confirma una sola vez.";
    } catch (error) {
      if (generation === epoch) {
        proposal = null;
        $("voice-proposal").textContent = "Sin propuesta vigente.";
        notice(error.message);
      }
    } finally {
      if (generation === epoch) {
        thinking = false;
        render();
      }
    }
  };
  $("voice-confirm").onclick = async () => {
    const entry = proposal;
    if (
      confirming ||
      !entry ||
      entry.expires < performance.now() ||
      entry.scope !== session().key ||
      entry.route !== router.generation ||
      router.source !== "voice"
    ) {
      invalidate();
      notice(
        "La propuesta venció o cambió el modo/sesión. Interpreta de nuevo.",
      );
      return;
    }
    const generation = epoch;
    proposal = null;
    $("voice-expiry").textContent = "";
    confirming = true;
    render();
    $("voice-proposal").textContent =
      "Confirmación consumida; no puede repetirse.";
    try {
      const value = validateProposal(
        entry.value,
        router.remote
          ? commands()
          : supported.map((nombre) => ({ nombre, activo: true })),
      );
      const ok =
        value.codigo === "DETENER"
          ? await router.stop("voice")
          : await router.pulse("voice", value.codigo, value.duracion_ms);
      if (!ok)
        throw new Error("La acción se canceló o no se confirmó el envío.");
      if (router.source === "voice")
        $("voice-state").textContent =
          "Acción terminada. Nueva instrucción requiere interpretación y confirmación.";
    } catch (error) {
      if (generation === epoch) notice(error.message);
    } finally {
      confirming = false;
      render();
    }
  };
  $("voice-discard").onclick = () => {
    invalidate();
    notice("Propuesta descartada.");
    render();
  };
  for (const id of ["voice-provider", "voice-consent", "voice-text"])
    $(id).addEventListener(id === "voice-text" ? "input" : "change", () => {
      invalidate();
      render();
    });
  $("voice-health").onclick = async () => {
    try {
      const result = await ai.health();
      $("voice-service").textContent = result.proveedores?.[
        $("voice-provider").value
      ]
        ? "Proveedor configurado; cuota no comprobada."
        : "Proveedor sin configurar.";
    } catch (error) {
      $("voice-service").textContent = error.message;
    }
  };
  const timer = setInterval(() => {
    if (!proposal) return;
    const remaining = Math.ceil((proposal.expires - performance.now()) / 1000);
    $("voice-expiry").textContent =
      `Propuesta vigente: ${Math.max(0, remaining)} s`;
    if (remaining <= 0) {
      invalidate();
      $("voice-expiry").textContent = "Propuesta caducada.";
      render();
    }
  }, 250);
  function close() {
    invalidate();
    audio.cancel();
    revoke();
    $("voice-text").value = "";
    $("voice-consent").checked = false;
    $("voice-state").textContent = "Micrófono apagado.";
    render();
  }
  render();
  return {
    close,
    cancel: close,
    dispose: () => {
      clearInterval(timer);
      close();
    },
  };
}
