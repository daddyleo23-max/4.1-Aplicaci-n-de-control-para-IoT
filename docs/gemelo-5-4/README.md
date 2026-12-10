# Gemelo digital del montacargas · práctica 5.4

El modelo propio está integrado en CONTROL y publicado en la rama `main`. El acceso «Gemelo 3D» abre `gemelo.html`, que permite revisar el modelo en DEMO u observar eventos AWS desde otra pantalla. [Enlaces y conclusiones para entregar](ENTREGA.md).

El usuario confirmó el funcionamiento de las cuatro modalidades en teléfono y computadora, con respuesta del vehículo físico y del gemelo. Las dimensiones, velocidades y pose siguen siendo aproximadas; no se ha medido el error de sincronización física.

## CONTROL integrado · cuatro modalidades

Abre `index.html#control`. El selector **Modalidad** reúne Joysticks, Gestos por cámara, Sensores del teléfono y Voz con IA. Sólo una fuente produce órdenes. La app inicia en DEMO local, sin movimientos REST; el gemelo muestra la pista recreativa. Cambiar de fuente cancela entradas y propuestas, cierra la captura anterior, espera la parada remota si estaba habilitada y vuelve a DEMO.

Para AWS: entra una sola vez en **Mi cuenta**, elige la unidad autorizada y adquiere el control exclusivo. Regresa a CONTROL, elige modalidad y marca **Enviar a AWS**. Cámara, sensores y voz admiten MONT-001 (ID 1, físico) y la unidad 25 (prueba sin hardware), con confirmación específica del modo. Voz física necesita la actualización del auxiliar explicada en [modalidades físicas](../../hardware/MODALIDADES_FISICAS.md). Reutilizan token en memoria, catálogo, reserva y canal WSS del CONTROL. El joystick mantiene las unidades autorizadas existentes.

- Cámara: activar cámara, calibrar con ambas palmas abiertas y solicitar habilitación manteniendo neutral. Conserva el motor de 21 landmarks de 5.1; perder manos o un gesto ambiguo desarma. Los recursos MediaPipe se descargan al activarla; el vídeo se procesa en el navegador.
- Sensores: activar permisos desde el teléfono en vertical, calibrar neutral y mantener habilitación. El neutral se conserva al alternar DEMO/AWS. Al soltar se detiene. Inclinaciones controlan traslación/dirección; sacudidas verticales con frenado generan pulsos de elevación de 500 ms. Claxon y velocidad son botones de una sola acción.
- Voz: grabar o escribir, autorizar envío al proveedor, interpretar y revisar el JSON. Confirmar consume la propuesta una sola vez; caduca a los 30 s. Cambiar modalidad, cuenta, proveedor o texto cancela la propuesta y descarta respuestas tardías. La clave Gemini/Groq permanece en el auxiliar privado de AWS.

`ControlArbiter` serializa y valida las órdenes de todas las entradas. STOP/Escape, pérdida de conexión y cambio de cuenta desarman; la reconexión no rehabilita AWS. La parada requiere red para alcanzar el servidor. El iframe recibe contexto y eventos mediante un puente del mismo origen, nunca credenciales. En AWS anima únicamente eventos WSS validados, no respuestas HTTP ni clics. No hay telemetría de pose ni confirmación física.

La DEMO local y las secuencias DEMO guardadas del servidor son funciones distintas: estas últimas siguen exigiendo joystick, reserva y AWS habilitado.

### Verificación de la integración

`npm run test:inputs` (51 pruebas), `npm run test:twin` (35) y `npm run test:control` (14). Se revisó la interfaz a 390×844 y escritorio, y el flujo con transportes sintéticos: DEMO sin escrituras, reserva única, voz confirmada, STOP al cambiar, neutral conservado, desconexión sin rearme y descarte de IA tardía. No se usaron credenciales reales ni se enviaron movimientos físicos en estas pruebas. Posteriormente, el usuario confirmó permisos, captura y funcionamiento real en teléfono y computadora; véase el registro de verificación.

## Ajuste de escritorio y sensores · 10 de diciembre de 2026

El diseño de escritorio conserva una barra lateral consistente con MONITOREO y aprovecha el espacio restante para el mando o capturador junto al gemelo. La distribución se adapta al teléfono mediante flujo vertical. STOP permanece accesible; instrucciones y secuencias guardadas son desplegables. La interfaz de captura no modifica las credenciales, la reserva ni las rutas de movimientos.

Los sensores entran por defecto a 12° y salen a 8.4° (70% del umbral elegido). Una componente lateral menor no invalida el eje dominante (relación 1.35); una diagonal ambigua pausa inmediatamente las renovaciones, conserva la habilitación y exige 250 ms estables antes de otra orden. Un hueco de lecturas también pausa; si dura 450 ms desde que se detecta, desarma. Una lectura se considera atrasada a los 600 ms. Soltar, cambiar orientación de pantalla, perder foco o WSS conserva las paradas previas. La calibración admite hasta 5° de oscilación por eje de inclinación, sin aceptar una calibración en movimiento amplio. Una sacudida no confirmada exige volver a neutral, sin recalibrar. Estos valores requieren confirmación con el teléfono real.

Para manejar desde el teléfono y observar desde la computadora:

1. En el teléfono: CONTROL, sesión, unidad 1 para el vehículo físico o 25 para pruebas sin hardware, reserva y envío AWS con la modalidad elegida.
2. En la computadora: abre `gemelo.html` desde **Ver movimientos desde otra pantalla**, inicia sesión y elige la misma unidad.
3. Pulsa **Conectar WSS**, espera autorización y pulsa **Activar seguimiento WSS**. No reserves en la computadora: sólo observa.
4. Mantén visible el visor. Después de ocultar la pestaña o desconectar, activa de nuevo el seguimiento. La pista DEMO desaparece durante la observación AWS; una pose estimada no confirma posición física.

Verificación actual: 56 pruebas de entradas (incluye adaptación completa con eventos de orientación/movimiento simulados), 35 de gemelo y 14 de mando. Diseño revisado en escritorio y móvil vertical; navegación de CONTROL, MONITOREO y MI CUENTA revisada también en horizontal. AWS no respondió durante esta revisión, por lo que no se atribuye una prueba remota real a este ajuste.

## Abrir localmente

Desde la raíz de esta copia de trabajo:

```bash
npm ci
npm run preview:twin
```

Abrir **http://localhost:8080/gemelo.html**. Para usar el visor no hace falta AWS, cuenta, API key ni carrito conectado. Los módulos Three.js ya están versionados localmente; `npm ci` sólo es necesario para ejecutar las herramientas Node y las pruebas. Como alternativa para abrir el visor: `python3 -m http.server 8080 --bind 127.0.0.1`.

## Qué revisar

1. Comparar frente, atrás, laterales, arriba y abajo con las seis fotos propias. «Comparar fotos» utiliza `.referencias/`, directorio privado local ignorado por Git; en otra máquina se muestra una explicación si no existe.
2. Mover Elevación al mínimo y máximo; el accesorio completo y la carga acompañan al carro, sin modificar su anclaje X/Z.
3. Mover Dirección trasera; sólo las ruedas traseras cambian orientación, con centros fijos. Las delanteras giran al avanzar/retroceder.
4. Probar pulsos locales, STOP/Escape y cambio de pestaña; no deben reanudarse solos.
5. Restablecer cámara y pose, distinguir ambas operaciones, ocultar carga y exportar GLB.

[Medidas provisionales, referencias, nodos y limitaciones](MODELO-Y-MEDIDAS.md).

## Archivos

- `gemelo.html` y `css/twin/twin.css`: estudio del modelo, accesible y adaptable a móvil.
- `js/twin/twin-model.js`: constructor de geometría, materiales, jerarquía y articulaciones.
- `js/twin/twin-config.js`: dimensiones y límites provisionales, no mediciones certificadas.
- `js/twin/twin-motion.js`: integrador DEMO local sin transportes de red.
- `js/twin/twin-viewer.js`: cámara, luces, render, interfaz y exportación.
- `assets/models/montacargas-gancho.glb`: modelo articulado de referencia; escala provisional.
- `assets/vendor/three`: módulos 0.187.0 y licencia; sin CDN necesario para el visor.

## Pruebas y generación

```bash
npm run test:twin
node tools/export-twin.mjs
```

Se verifica geometría sin NaN, jerarquía y movimientos de hijos, centros fijos en dirección, límites, signos, duración de pulso y STOP. El archivo GLB se puede inspeccionar con cualquier visor compatible con glTF e instancias. El objetivo orientativo de tamaño es menos de 10 MB; se mide el archivo generado, no se inventa el resultado.

La medición física, comparación de errores dimensionales y validación de esta nueva interfaz integrada en móvil físico quedan pendientes. El arbitraje y la sincronización WSS ya están implementados, como se explica al inicio. Las pruebas de las prácticas anteriores no se atribuyen automáticamente a esta integración nueva.

## Pista recreativa local

La pista se activa al abrir el visor: 16 conos dinámicos con gravedad, barreras fijas con colisión y un remolque articulado. Usa flechas o WASD, o mantén los botones del mando táctil. Se pueden combinar avance/retroceso y dirección; al soltar el avance se frena. Escape, STOP, pérdida de foco y ocultar la pestaña cancelan la entrada. Las flechas no interceptan los campos de formulario.

El remolque está aparcado detrás del montacargas. Retrocede alineado hacia su aro amarillo: el enganche exige una separación menor de 2.4 cm, orientación dentro de 30° y maniobra lenta. Una unión física entre los puntos de acople permite arrastrarlo y girar. «Desenganchar» frena y retira esa unión; tiene una espera breve para evitar reengancharse inmediatamente. «Reiniciar pista» restablece vehículo, conos y remolque. «Ver toda la pista» encuadra el patio; las vistas del modelo siguen al vehículo. Arrastrar y pellizcar/rueda siguen controlando la cámara.

La física utiliza **cannon-es 0.20.0 (MIT)**, distribuido localmente en `assets/vendor/cannon-es/` y reproducible con `npm run vendor:physics`. `twin-playground.js` mantiene el mundo físico; `twin-playground-view.js` sus representaciones. Las piezas estáticas se agrupan por material para reducir llamadas de dibujo.

**Alcance:** demostración recreativa, sin REST, WSS ni órdenes a hardware. Masas, fricción, velocidad y geometrías de colisión son aproximaciones. El montacargas y el remolque se mantienen sobre el plano con dirección y giro articulado; los conos sí pueden volcar en 3D. No se simulan suspensión, vuelco del vehículo, colisiones detalladas del gancho/carga ni seguridad industrial. La escala queda fijada a 1× con la pista activa para conservar la correspondencia entre forma visual y colisión. El GLB exporta sólo el modelo del montacargas, sin incluir la pista.

El mando incluye **Claxon**, que reproduce un toque corto sintetizado por el navegador al pulsarlo, y **Velocidad**, que alterna 1×/2× (0.06/0.12 m/s estimados). La velocidad rápida se resalta y afecta al desplazamiento, no sólo a la etiqueta. Reiniciar devuelve 1×. El sonido requiere interacción del usuario y respeta el volumen/silencio del dispositivo; STOP y pérdida de foco cortan los tonos activos.

Los impactos lentos despiertan los conos en reposo; el umbral del motor se ajusta a la velocidad de juguete. La regresión espera seis segundos hasta confirmar que el cono duerme, después lo golpea a velocidad normal y rápida y verifica desplazamiento efectivo. Se añaden envolventes de colisión para los neumáticos.

## Escucha de eventos WSS en el gemelo

El visor independiente `gemelo.html` conserva su modo de **observación WSS autenticada**, sin enviar movimientos. La entrada integrada en `index.html#control` sí usa el arbitraje compartido descrito al inicio.

1. Abre `http://localhost:8080/gemelo.html` usando `npm run preview:twin`. Ese origen ya está autorizado por el backend; `127.0.0.1:8084` sirve para inspeccionar el modelo, pero no está autorizado para consultas desde el navegador. No cambies CORS para usar este visor local.
2. En «Conectar con AWS · sólo escucha», inicia sesión con tu cuenta de CONTROL. Las credenciales se envían al login existente; la contraseña se limpia del formulario y el token sólo vive en memoria de esa pestaña, sin almacenamiento persistente ni parámetros URL.
3. Elige la unidad autorizada **25 de prueba**, conecta WSS y espera «Autorizado». **No reserves** desde el visor. La cuenta y la unidad se validan en AWS, no por CORS solamente.
4. Pulsa «Activar seguimiento WSS». La pista y los mandos locales se deshabilitan para evitar mezclar simulación con eventos. El modelo usa una pose estimada desde un origen virtual; no se conoce la posición física.
5. Desde el teléfono u otro mando ya existente, inicia la sesión de prueba y reserva esa misma unidad sin hardware. Envía un movimiento y STOP. El gemelo debe recibirlo por WSS; no se anima con clics ni respuestas REST. Las apps anteriores pueden producir los eventos sin que el observador conozca la modalidad de origen, pues el evento actual no la informa.
6. STOP/Escape en este visor pausa **sólo la animación**. La parada física corresponde al mando que adquirió la reserva. «Volver a DEMO» recupera la pista local. Una pestaña oculta, pérdida de foco o desconexión pausa el seguimiento; para reanudar hay que activarlo manualmente. No hay reconexión automática con reproducción de órdenes.

### Contratos reutilizados

| Uso | Contrato existente |
| --- | --- |
| Sesión | `POST /auth/login`, JSON `correo`, `password`; Bearer en memoria |
| Unidades | `GET /mis-vehiculos`, propiedad `vehiculos` |
| Catálogo | `GET /vehiculos/{id}/comandos`, propiedad `comandos`; ID/nombre/código/activo |
| Salud | `GET /`, `GET /health/db` |
| Contexto de reconexión | `GET /vehiculos/{id}/estado`; nunca anima |
| Canal de observación | `wss://34.194.45.28/ws/vehiculos/{id}`; primer mensaje `{tipo:"autenticar",token}` |
| Cierre de sesión | `POST /auth/logout` |

`api-client.js`, `account-session.js` y `config.js` se reutilizan sin cambiar sus contratos. `websocket-client.js` conserva el cliente existente y exporta también el transporte desacoplado `VehicleEventChannel` de `ws-channel.js`. `twin-sync.js` valida y ordena eventos; `twin-connection.js` controla la sesión, la UI y el modo de escucha.

Se aceptan `movimiento` y `demo_movimiento` de la unidad exacta y del catálogo activo, con timestamp zonificado válido. Se descartan tipos/códigos desconocidos, duplicados, secuencias atrasadas cuando existen, órdenes de antes del rearme, con más de 5 segundos de antigüedad o más de 2 segundos en el futuro. El reloj del dispositivo debe ser correcto. El estado inicial sólo autoriza/contextualiza, no genera movimiento. Sin duración informada, la animación tiene un **plazo visual estimado de 900 ms**, acotado por STOP, límites y máximo de 1000 ms. No implica duración física aprobada ni movimiento sostenido por ausencia de STOP.

La latencia mostrada mide **recepción en el navegador → siguiente render**, no micrófono/IA → ejecución física ni retardo total de red. El catálogo y las órdenes actuales no aportan sensores de posición: el rótulo permanece «pose estimada / posición física desconocida».

El usuario confirmó previamente recepción y animación de órdenes de las cuatro aplicaciones independientes y del CONTROL sostenido. Esa comprobación no sustituye la prueba del nuevo flujo integrado en un teléfono ni la medición del vehículo físico.


## Mando sostenido y giro combinado

El CONTROL de los dos joysticks renueva la orden mientras se mantiene el dedo, mediante `HeldCommand`. Espera la respuesta anterior y deja 300 ms antes de renovar; no acumula peticiones ni renueva después de soltar, cambiar de sesión, perder foco o recibir STOP. Los botones sostenidos de elevación usan el mismo mecanismo. Son renovaciones REST reales y generan registros en el backend; no son mensajes de confirmación física. Claxon y velocidad siguen siendo acciones por pulsación, no renovadas.

El observador prolonga únicamente la animación cuyo evento nuevo llega. El plazo por defecto es 900 ms; si dejan de llegar renovaciones, se detiene. La dirección izquierda/derecha tiene un objetivo directo, con transición visual breve, y STOP centra las ruedas. Los eventos combinados contienen `comandos: [avance_o_reversa, giro]`; se validan ambos contra el catálogo y se animan simultáneamente. Una orden de avance sin componente de giro centra la dirección. El movimiento observado ya no se limita artificialmente a ±40 cm; la pista DEMO conserva sus barreras.

### Actualizar el backend público antiguo

`tools/actualizar_mando_5_4.py` prepara cuatro archivos de la API existente para reconocer `id_comando_giro` y publicar ambos componentes. Por defecto sólo revisa; `--aplicar` exige que el puerto 8002 esté detenido, respalda archivos/SHA256 y aplica los cambios compilados. Conserva orígenes CORS, `.env`, RDS, Caddy y el resto de rutas. No ejecuta SQL. La clase y el servicio deben corresponder a la versión con sesiones y capacidades; en caso contrario aborta. La revisión de idempotencia se realizó contra la versión del repositorio anterior al control combinado.

Después de reiniciar, `GET /` debe incluir `control_compuesto:true` y el esquema `MovimientoRequest` debe mostrar `id_comando_giro`. Recarga el teléfono para volver a consultar esa capacidad. Hasta actualizar el backend, el CONTROL mantiene el comportamiento de compatibilidad anterior; no se afirma que el giro combinado esté desplegado.
