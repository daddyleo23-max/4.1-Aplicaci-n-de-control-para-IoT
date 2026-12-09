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
