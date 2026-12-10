# Modelo propio · montacargas con gancho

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

La dirección de las dos ruedas traseras usa ángulos paralelos simplificados, sin afirmar una geometría Ackermann medida. La simulación de traslación aplica un modelo de bicicleta con dirección trasera; girar estando detenido sólo orienta ruedas. Un pulso de avance posterior con dirección aplicada dibuja una curva. El usuario confirmó el funcionamiento físico y virtual de los cuatro modos de entrada. Esta comprobación funcional no mide velocidades, ángulos ni error de trayectoria; su calibración cuantitativa sigue pendiente. No existe inclinación de mástil ni motor de giro del gancho confirmado; no se asignan comandos a esas funciones.

## Representación y rendimiento

- Materiales PBR para pintura, plásticos, caucho, metal y cromados; luces de estudio y sombras. Sin texturas descargadas de terceros. La sombra suave de contacto es un recurso visual del estudio, no una medición.
- Techo abierto y ranurado, asiento, volante con radios, espejos, rejilla trasera, tornillos, neumáticos con tacos y rines perforados.
- Geometría estática agrupada por material, tacos de ruedas instanciados y nodos móviles preservados. Todos los módulos Three.js se sirven localmente en `assets/vendor/three/`, con su licencia MIT.
- Archivo `assets/models/montacargas-gancho.glb`, regenerable por `node tools/export-twin.mjs`; el botón Exportar GLB descarga la pose visible actual.
- El indicador FPS cuenta fotogramas de esta sesión. Triángulos y draws de `renderer.info` incluyen las pasadas de sombras; no son sólo el peso geométrico del archivo. Los valores en un visor local no certifican rendimiento en teléfono físico.

## Validación y límites de esta fase

Pruebas automáticas de jerarquía, arrastre de la carga al elevar, límites, datos no finitos, dirección trasera, signos de rodadura, vencimiento de pulsos, STOP y restablecimiento. En el visor se pueden revisar seis vistas, zoom, órbita, carga visible/oculta, elevación y dirección. Restablecer vista cambia sólo cámara; restablecer pose cambia sólo simulación.

El CONTROL integrado permite envío a AWS tras autenticación, selección de unidad, adquisición de control exclusivo y habilitación explícita de la fuente. MONT-001 (unidad 1) corresponde al vehículo físico; la unidad 25 se conserva para pruebas sin hardware. El usuario confirmó funcionamiento físico y del gemelo con joystick, cámara, sensores e IA. El visor de seguimiento estima la pose a partir de eventos WSS; no dispone de medición de posición física. DEMO conserva la simulación local.

## Referencia dimensional provisional comunicada el 10 de diciembre de 2026

El usuario encontró una imagen de **otro modelo**, sin enlace ni identificación del fabricante. Estos valores son una referencia externa comunicada por el usuario, no medidas del juguete fotografiado:

| Magnitud descrita | Pulgadas | Conversión exacta a centímetros |
| --- | --- | --- |
| Largo | 4.7 | 11.938 |
| Ancho | 1.6 | 4.064 |
| Alto | 2.4 | 6.096 |

Conversión: 1 in = 2.54 cm. La escala 1:64 fue indicada por el usuario y sigue sin verificar. No se ha cambiado la geometría con estas dimensiones: se desconoce si el largo incluye el gancho y si la altura corresponde al mástil o a la cabina. La columna real medida permanece pendiente, al igual que el error relativo y `MODEL_SPEC.measured`.

## Velocidades y calibración pendiente

La configuración actual usa 0.06 m/s (6 cm/s virtuales) y el comando VELOCIDAD alterna un factor 1/2: el modo rápido representa 0.12 m/s (12 cm/s). Son valores de simulación, no mediciones físicas. El usuario confirma dos regímenes de velocidad en el juguete, sin tiempos ni distancias registrados.

Como referencia de vehículo industrial, la [ficha oficial Toyota 8FBE, tabla 5.1](https://media.toyota-forklifts.eu/published/21441_Original%20document_toyota%20mh.pdf) especifica 16 km/h con/sin carga para los modelos 8FBE15T, 8FBEK16T y 8FBE16T. No representa una velocidad normal universal ni identifica este juguete. Dividir esa velocidad entre 64, suponiendo escala espacial 1:64 y el mismo tiempo, da 0.06944 m/s (6.94 cm/s); es sólo un ejemplo matemático, no una calibración del motor del juguete. Por ello se conservan los valores actuales hasta disponer de un recorrido cronometrado.

Para calibrar: medir el vehículo con regla, indicando si cada dimensión incluye accesorios; marcar un tramo recto de 50 cm y registrar tres tiempos por modo, con la misma superficie y estado de batería. Calcular cada velocidad como distancia/tiempo y registrar los resultados y su variación. Medir también el tiempo y recorrido de elevación y un giro reproducible. Ajustar después el gemelo y repetir la comparación. Hasta entonces no se afirma precisión dimensional del 5 %, velocidad física conocida ni sincronización exacta.
