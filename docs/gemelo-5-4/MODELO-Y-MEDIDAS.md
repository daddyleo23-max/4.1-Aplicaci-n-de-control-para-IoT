# Modelo propio · montacargas con gancho · fase 1

## Alcance y procedencia

Modelo construido por código en Three.js a partir de las seis fotografías propias que el usuario proporcionó el 9 de diciembre de 2026. No es una excavadora de orugas: conserva cuatro ruedas, carrocería amarilla, cabina abierta negra, mástil y accesorio frontal con gancho. El usuario confirmó que las horquillas se sustituyeron por el gancho porque se desprendían; la pieza amarilla con botones colgante es **carga de demostración**, sin función de control. También confirmó que la dirección actúa en **las ruedas traseras**.

El usuario autorizó una aproximación visual con proporciones estimadas mientras faltan dimensiones. Las fotografías no tienen una regla ni referencia de tamaño fiable; **ninguna dimensión de esta tabla es una medición física**. No se afirma precisión dimensional del 5 %. El ajuste global de escala del visor afecta el dibujo y no mueve el vehículo.

## Tabla de trabajo (metros en el modelo, centímetros aquí)

| Magnitud | Real medida | Provisional en modelo | Error relativo | Estado |
| --- | --- | --- | --- | --- |
| Largo de carrocería | Pendiente | 27.5 cm | No calculable | Estimado por proporciones |
| Ancho de carrocería | Pendiente | 11.2 cm | No calculable | Estimado por proporciones |
| Altura de cabina | Pendiente | 26.6 cm | No calculable | Estimada |
| Altura de mástil, con tapa | Pendiente | 29.4 cm aprox. | No calculable | Estimada |
| Diámetro rueda delantera | Pendiente | 7.4 cm | No calculable | Estimado |
| Diámetro rueda trasera | Pendiente | 6.0 cm | No calculable | Estimado |
| Distancia entre ejes | Pendiente | 17.4 cm | No calculable | Estimada |
| Separación entre centros de ruedas | Pendiente | 12.8 cm | No calculable | Estimada |
| Recorrido vertical de carro | Pendiente | 10.5 cm | No calculable | Límite de demostración |
| Giro máximo de ruedas traseras | Pendiente | ±25.7° aprox. | No calculable | Límite visual provisional |

Las dimensiones envolventes reales del archivo se calculan con `THREE.Box3`, incluyendo neumáticos, tornillos, gancho y enganche posterior. No confundir el largo de carrocería con el largo total, que también incluye los dos accesorios. Cuando haya medidas reales, ajustar dimensiones de geometría y actualizar tabla; después calcular `100 * abs(virtual-real) / real`. Los parámetros de `twin-config.js` documentan la base geométrica, pero no son un solucionador CAD de restricciones de todas las piezas.

## Referencias visuales

En `.referencias/`, ignorada por Git, se conservaron las fotos originales para comparación **local**. No se publican las imágenes del aula. La izquierda/derecha se define mirando hacia el frente (+X) del vehículo, no según la pantalla.

| Vista | Fotografía original del usuario | Detalles contrastados | Pendiente |
| --- | --- | --- | --- |
| Lateral izquierdo | Tercera fotografía | Carrocería escalonada, asiento, cabina inclinada, rueda delantera mayor, brazo con gancho | Revisión de proporciones por el usuario |
| Frontal | Segunda fotografía | Guías de mástil, rejilla de carro, cable central, carga amarilla | Medidas de guías y accesorio |
| Lateral derecho | Primera fotografía | Silueta lateral, herrajes y ruedas, gancho y carga | Límites reales de elevación |
| Posterior | Cuarta fotografía | Contrapeso redondeado amarillo, rejilla negra y enganche | Medidas de contrapeso |
| Superior | Quinta fotografía | Techo ranurado, volante, anchura de mástil y brazo | Dimensiones de cabina |
| Inferior | Sexta fotografía | Cuatro ruedas, eje trasero orientable, batería, nervios y tornillos | Geometría mecánica exacta de dirección |

## Jerarquía articulada

```text
forklift_root (pose virtual global; +X frente, +Y arriba, +Z izquierda)
└── chassis
    ├── cabin
    │   └── steering_wheel (inclinación fija)
    │       └── steering_wheel_spin (rotación visual)
    ├── mast
    │   └── central_lift_cable (longitud visual variable)
    ├── lift_carriage (traslación vertical, X/Z constantes)
    │   └── hook_jib
    │       └── hook_swivel
    │           └── demo_load (pieza amarilla decorativa)
    ├── wheel_front_left / wheel_front_right
    │   └── *_spin (rodadura)
    └── rear_steer_pivot
        ├── wheel_rear_left (giro alrededor de su centro)
        │   └── *_spin
        └── wheel_rear_right (giro alrededor de su centro)
            └── *_spin
```

La dirección de las dos ruedas traseras usa ángulos paralelos simplificados, sin afirmar una geometría Ackermann medida. La simulación de traslación aplica un modelo de bicicleta con dirección trasera; girar estando detenido sólo orienta ruedas. Un pulso de avance posterior con dirección aplicada dibuja una curva. La cinemática física, autocentrado y velocidades deben contrastarse con el juguete en una fase posterior. No existe inclinación de mástil ni motor de giro del gancho confirmado; no se asignan comandos a esas funciones.

## Representación y rendimiento

- Materiales PBR para pintura, plásticos, caucho, metal y cromados; luces de estudio y sombras. Sin texturas descargadas de terceros. La sombra suave de contacto es un recurso visual del estudio, no una medición.
- Techo abierto y ranurado, asiento, volante con radios, espejos, rejilla trasera, tornillos, neumáticos con tacos y rines perforados.
- Geometría estática agrupada por material, tacos de ruedas instanciados y nodos móviles preservados. Todos los módulos Three.js se sirven localmente en `assets/vendor/three/`, con su licencia MIT.
- Archivo `assets/models/montacargas-gancho.glb`, regenerable por `node tools/export-twin.mjs`; el botón Exportar GLB descarga la pose visible actual.
- El indicador FPS cuenta fotogramas de esta sesión. Triángulos y draws de `renderer.info` incluyen las pasadas de sombras; no son sólo el peso geométrico del archivo. Los valores en un visor local no certifican rendimiento en teléfono físico.

## Validación y límites de esta fase

Pruebas automáticas de jerarquía, arrastre de la carga al elevar, límites, datos no finitos, dirección trasera, signos de rodadura, vencimiento de pulsos, STOP y restablecimiento. En el visor se pueden revisar seis vistas, zoom, órbita, carga visible/oculta, elevación y dirección. Restablecer vista cambia sólo cámara; restablecer pose cambia sólo simulación.

**REAL está bloqueado.** Este visor no importa clientes de red, no abre WSS y no emite escrituras REST. No se tocó AWS, RDS, firmware ni las aplicaciones 5.1, 5.2 o 5.3. Antes de la fase 2 faltan revisión del parecido y articulaciones, dimensiones reales y calibración. Después se integrarán las cuatro fuentes exclusivas y la sincronización WSS, conservando confirmación de IA y STOP. No presentar la práctica 5.4 completa como terminada con este primer modelo.
