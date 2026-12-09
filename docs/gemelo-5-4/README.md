# Revisión del modelo 3D · práctica 5.4

Esta fase desarrolla el modelo propio **dentro del repositorio CONTROL**, en la rama `practica-5-4-gemelo-digital`. La copia funcional de `main` se conserva. El acceso «Gemelo 3D · Vista previa» de CONTROL abre `gemelo.html`; no altera los comandos existentes.

## Abrir localmente

Desde la raíz de esta copia de trabajo:

```bash
npm ci
npm run preview:twin
```

Abrir **http://127.0.0.1:8084/gemelo.html**. Para usar el visor no hace falta AWS, cuenta, API key ni carrito conectado. Los módulos Three.js ya están versionados localmente; `npm ci` sólo es necesario para ejecutar las herramientas Node y las pruebas. Como alternativa para abrir el visor: `python3 -m http.server 8084 --bind 127.0.0.1`.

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

La medición física, comparación de errores dimensionales, validación en móvil físico, arbitraje joystick/gestos/sensores/voz y sincronización REAL/WSS quedan pendientes. Las pruebas de las prácticas anteriores no se atribuyen automáticamente a esta integración nueva.

## Pista recreativa local

La pista se activa al abrir el visor: 16 conos dinámicos con gravedad, barreras fijas con colisión y un remolque articulado. Usa flechas o WASD, o mantén los botones del mando táctil. Se pueden combinar avance/retroceso y dirección; al soltar el avance se frena. Escape, STOP, pérdida de foco y ocultar la pestaña cancelan la entrada. Las flechas no interceptan los campos de formulario.

El remolque está aparcado detrás del montacargas. Retrocede alineado hacia su aro amarillo: el enganche exige una separación menor de 2.4 cm, orientación dentro de 30° y maniobra lenta. Una unión física entre los puntos de acople permite arrastrarlo y girar. «Desenganchar» frena y retira esa unión; tiene una espera breve para evitar reengancharse inmediatamente. «Reiniciar pista» restablece vehículo, conos y remolque. «Ver toda la pista» encuadra el patio; las vistas del modelo siguen al vehículo. Arrastrar y pellizcar/rueda siguen controlando la cámara.

La física utiliza **cannon-es 0.20.0 (MIT)**, distribuido localmente en `assets/vendor/cannon-es/` y reproducible con `npm run vendor:physics`. `twin-playground.js` mantiene el mundo físico; `twin-playground-view.js` sus representaciones. Las piezas estáticas se agrupan por material para reducir llamadas de dibujo.

**Alcance:** demostración recreativa, sin REST, WSS ni órdenes a hardware. Masas, fricción, velocidad y geometrías de colisión son aproximaciones. El montacargas y el remolque se mantienen sobre el plano con dirección y giro articulado; los conos sí pueden volcar en 3D. No se simulan suspensión, vuelco del vehículo, colisiones detalladas del gancho/carga ni seguridad industrial. La escala queda fijada a 1× con la pista activa para conservar la correspondencia entre forma visual y colisión. El GLB exporta sólo el modelo del montacargas, sin incluir la pista.

El mando incluye **Claxon**, que reproduce un toque corto sintetizado por el navegador al pulsarlo, y **Velocidad**, que alterna 1×/2× (0.06/0.12 m/s estimados). La velocidad rápida se resalta y afecta al desplazamiento, no sólo a la etiqueta. Reiniciar devuelve 1×. El sonido requiere interacción del usuario y respeta el volumen/silencio del dispositivo; STOP y pérdida de foco cortan los tonos activos.

Los impactos lentos despiertan los conos en reposo; el umbral del motor se ajusta a la velocidad de juguete. La regresión espera seis segundos hasta confirmar que el cono duerme, después lo golpea a velocidad normal y rápida y verifica desplazamiento efectivo. Se añaden envolventes de colisión para los neumáticos.
