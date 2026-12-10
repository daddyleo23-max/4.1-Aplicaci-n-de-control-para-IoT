import { supportsCompositeControl, config, clearVehicleSelection, selectedSupportScope } from './config.js';
import { clearSessionApiKey, initializeLocalAuth, isLocalHost, setSessionApiKey } from './auth-session.js';
import { api, ApiError } from './api-client.js';
import { elements, feedback, renderCommands, renderDemos, setDemoStatus, setEvent, setStatus } from './ui.js';
import { connectWebSocket } from './websocket-client.js';
import { bindJoystick } from './joystick.js';
import { startHealthPolling } from './connection-status.js';
import './monitoring.js';
import './buyer-control.js';
import { openDemoPanel } from './presentation.js';
import { currentToken } from './account-session.js';

let commands = [];
let stopCommand = null;
let demoRunning = false;
let requestEpoch = 0;
let stopInFlight = false;
let commandQueue = Promise.resolve();
const commandById = new Map();

await initializeLocalAuth();

function configureAuthPanel() {
  if (config.sessionAuth) return;
  const panel = document.querySelector('#auth-panel');
  if (isLocalHost()) return;

  panel.hidden = false;
  const input = document.querySelector('#api-key-input');
  const authorize = document.querySelector('#authorize-button');
  const forget = document.querySelector('#forget-key-button');
  const help = document.querySelector('#auth-help');
  const status = document.querySelector('#auth-status');
  const secure = window.location.protocol === 'https:' && window.isSecureContext;

  if (!secure) {
    panel.classList.add('auth-http-only');
    input.disabled = true;
    input.hidden = true;
    authorize.disabled = true;
    authorize.hidden = true;
    forget.hidden = true;
    help.textContent = 'Vista LAN HTTP: lectura y diseño; las órdenes requieren HTTPS.';
    status.hidden = true;
    return;
  }

  authorize.addEventListener('click', () => {
    if (!setSessionApiKey(input.value)) {
      status.textContent = 'Escribe tu API key para autorizar esta pestaña.';
      input.focus();
      return;
    }
    input.value = '';
    status.textContent = 'Clave cargada en memoria; la API la validará al enviar una orden.';
    authorize.textContent = 'Actualizar clave';
    forget.hidden = false;
  });
  forget.addEventListener('click', () => {
    clearSessionApiKey();
    input.value = '';
    status.textContent = 'Clave olvidada en esta pestaña.';
    authorize.textContent = 'Autorizar';
    forget.hidden = true;
  });
}

configureAuthPanel();

function sendCommand(command, { priority = false, secondary = null } = {}) {
  if (!command || command.activo === false || command.activo === 0) return false;
  if (stopInFlight && !priority) { feedback('Espera a que termine DETENER antes de iniciar otro movimiento.'); return false; }
  if (demoRunning && command.nombre?.toUpperCase() !== 'DETENER') { feedback('Cancela la DEMO antes de enviar otro comando.', 'DEMO ACTIVA'); return false; }
  const epoch = ++requestEpoch;
  const accountToken = currentToken();
  const vehicleId = config.vehicleId;
  const submit = async () => {
    // No ejecutar un movimiento encolado que ya fue reemplazado o soltado.
    if (!priority && epoch !== requestEpoch) return false;
    if (config.sessionAuth && (!accountToken || accountToken !== currentToken() || vehicleId !== config.vehicleId)) return false;
    if (epoch === requestEpoch || priority) feedback(`Enviando ${command.nombre}…`, command.nombre);
    try {
      const response = await api.move(command.id_comando, secondary?.id_comando || null);
      if (epoch === requestEpoch || priority) feedback(`Aceptado por API · HTTP ${response.status}`, command.nombre);
      return true;
    } catch (error) {
      if (epoch === requestEpoch || priority) feedback(error instanceof ApiError ? error.message : 'No se pudo enviar el comando.', command.nombre);
      return false;
    }
  };
  const pending = commandQueue.then(submit, submit);
  commandQueue = pending.then(() => undefined, () => undefined);
  return pending;
}

async function stopVehicle() {
  document.dispatchEvent(new CustomEvent('iot:stop-inputs'));
  if (stopInFlight) return;
  stopInFlight = true;
  requestEpoch += 1;
  try {
    if (demoRunning) {
      try {
        const result = await api.cancelDemo();
        setDemoRunning(false, result.data?.mensaje || 'Cancelación aceptada por API; esperando evento WSS de parada');
        return;
      } catch (error) {
        setDemoStatus(`No se confirmó la cancelación: ${error.message}`);
      }
    }
    if (!stopCommand) { feedback('DETENER no aparece en el catálogo de la API.', 'DETENER NO DISPONIBLE'); return; }
    await sendCommand(stopCommand, { priority: true });
  } finally {
    stopInFlight = false;
  }
}

function setDemoRunning(active, message) {
  demoRunning = active;
  elements.demoStart.disabled = active || !elements.demoSelect.value;
  elements.demoCancel.disabled = !active;
  setDemoStatus(message);
}

let initialLoadEpoch = 0;
let pendingDemoId = null;
async function loadInitialData() {
  const epoch = ++initialLoadEpoch;
  const [vehicleResult, commandResult, demoResult] = await Promise.allSettled([api.vehicle(), api.commands(), selectedSupportScope() ? Promise.resolve({ demos: [] }) : api.demos()]);
  if (epoch !== initialLoadEpoch) return;
  if (vehicleResult.status === 'fulfilled') {
    const vehicle = vehicleResult.value;
    document.querySelector('#vehicle-name').textContent = vehicle.nombre || `Vehículo ${config.vehicleId}`;
    document.dispatchEvent(new CustomEvent('iot:vehicle-name', { detail: { name: vehicle.nombre || `Vehículo ${config.vehicleId}` } }));
    document.querySelector('.eyebrow').textContent = `MANDO 2.4 GHz · VEHÍCULO ${String(vehicle.id_vehiculo || config.vehicleId).padStart(2,'0')}`;
  } else feedback(`No se pudo cargar el vehículo: ${vehicleResult.reason.message}`);
  if (commandResult.status === 'fulfilled') {
    commands = (commandResult.value.comandos || []).filter(command => !selectedSupportScope() || command.nombre !== 'DEMO');
    commandById.clear();
    commands.forEach((command) => commandById.set(command.id_comando, command));
    stopCommand = commands.find((item) => item.nombre?.trim().toUpperCase() === 'DETENER' && item.activo !== false && item.activo !== 0) || null;
    renderCommands(commands, {
      onCommand: (command) => sendCommand(command),
      onStop: stopVehicle,
      onDemo: () => {
        if (window.matchMedia('(max-width:1000px) and (orientation:landscape)').matches || document.body.classList.contains('control-expanded')) {
          openDemoPanel();
          return;
        }
        if (!elements.demoSelect.value) {
          setDemoStatus('Selecciona una secuencia antes de iniciar la DEMO.');
          elements.demoSelect.focus();
          return;
        }
        elements.demoStart.click();
      },
      onUnavailable: (message) => feedback(message, 'FUNCIÓN PENDIENTE'),
    });
    bindJoystick(commands, sendCommand, stopVehicle, (drive, turn) => {
      if (!supportsCompositeControl()) {
        feedback('El backend requiere la actualización de control combinado; se enviará sólo el giro.');
        return sendCommand(turn);
      }
      return sendCommand(drive, { secondary: turn });
    });
    elements.stop.disabled = !stopCommand;
    if (!stopCommand) { elements.stop.disabled = true; elements.stop.title = 'DETENER no está disponible en el catálogo'; }
  } else {
    renderCommands([], { onCommand: () => {}, onDemo: () => {}, onUnavailable: (message) => feedback(message) });
    document.querySelector('#command-count').textContent = 'Catálogo no disponible';
    feedback(`No se pudo cargar el catálogo: ${commandResult.reason.message}`);
  }
  if (demoResult.status === 'fulfilled') {
    renderDemos(demoResult.value.demos || []);
    if (pendingDemoId !== null) {
      elements.demoSelect.value = String(pendingDemoId);
      elements.demoSelect.dispatchEvent(new Event('change'));
      pendingDemoId = null;
    }
  }
  else { renderDemos([]); setDemoStatus(`No se pudo consultar DEMO: ${demoResult.reason.message}`); }
}

elements.stop.addEventListener('click', stopVehicle);
elements.demoStart.addEventListener('click', async () => {
  const idDemo = Number(elements.demoSelect.value);
  if (!Number.isInteger(idDemo) || idDemo <= 0 || demoRunning) return;
  elements.demoStart.disabled = true; setDemoStatus('Solicitando inicio de DEMO…');
  try { const result = await api.startDemo(idDemo); setDemoRunning(true, result.data?.mensaje || 'Inicio aceptado por API; esperando eventos WSS'); }
  catch (error) { setDemoRunning(false, error.message); }
});
elements.demoCancel.addEventListener('click', async () => {
  elements.demoCancel.disabled = true; setDemoStatus('Solicitando cancelación…');
  try { const result = await api.cancelDemo(); setDemoStatus(result.data?.mensaje || 'Cancelación solicitada; esperando evento WSS'); }
  catch (error) { elements.demoCancel.disabled = false; setDemoStatus(error.message); }
});
document.addEventListener('iot:demo-state', (event) => setDemoRunning(event.detail.active, event.detail.message));

let closeSocket = () => {};
document.addEventListener('iot:choose-demo', event => {
  pendingDemoId = event.detail.id;
});
document.addEventListener('iot:account-session', () => {
  if (!config.sessionAuth) return;
  document.dispatchEvent(new CustomEvent('iot:stop-inputs'));
  closeSocket();
  initialLoadEpoch++;
  clearVehicleSelection();
  pendingDemoId = null;
  requestEpoch++;
  commands = [];
  stopCommand = null;
  commandById.clear();
  elements.stop.disabled = true;
  renderCommands([], { onCommand: () => {}, onDemo: () => {}, onUnavailable: () => {} });
  bindJoystick([], () => {}, () => {});
  renderDemos([]);
  setDemoRunning(false, 'Selecciona un vehículo en Mi cuenta.');
  feedback('Selecciona un vehículo en Mi cuenta.', 'EN ESPERA');
  setStatus('status-ws', 'offline', 'Sin vehículo', 'Selecciona una unidad autorizada.');
});
document.addEventListener('iot:ws-state', event => { if(event.detail?.state==='offline') { document.dispatchEvent(new CustomEvent('iot:stop-inputs')); void stopVehicle(); } });
document.addEventListener('iot:select-vehicle', () => {
  document.dispatchEvent(new CustomEvent('iot:stop-inputs'));
  if (!config.sessionAuth || !currentToken()) return;
  closeSocket();
  requestEpoch++;
  commands = [];
  stopCommand = null;
  commandById.clear();
  elements.stop.disabled = true;
  renderCommands([], { onCommand: () => {}, onDemo: () => {}, onUnavailable: () => {} });
  bindJoystick([], () => {}, () => {});
  renderDemos([]);
  setDemoRunning(false, 'Sin secuencia activa');
  closeSocket = connectWebSocket();
  loadInitialData();
});
if (!config.sessionAuth) closeSocket = connectWebSocket();
startHealthPolling();
if (!config.sessionAuth) loadInitialData();
else document.dispatchEvent(new CustomEvent('iot:account-session'));
