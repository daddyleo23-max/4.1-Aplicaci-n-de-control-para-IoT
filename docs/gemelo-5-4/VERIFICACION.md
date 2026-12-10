# Verificación de la fase 1 · 9 de diciembre de 2026

- 14 pruebas Node sobre el modelo, el integrador y el archivo GLB: jerarquías, desplazamiento de hijos, límites, entradas no finitas, ejes y signos, dirección trasera sin movimiento de centros, rodadura, pulsos que vencen aunque el fotograma llegue tarde, STOP y restablecimiento.
- GLB binario validado: versión 2, longitud del encabezado correcta, nodos articulados preservados, metadatos de escala provisional y sin fotografías incrustadas. Peso final aproximado **5.70 MiB**, inferior al objetivo orientativo de 10 MB.
- Visor abierto en navegador: modelo visible, seis cámaras revisadas, posiciones mínima/máxima de elevación, dirección trasera, carga visible, botón STOP y exportación GLB desde el navegador comprobados.
- Revisión responsiva a 390 × 844 píxeles y en tamaño de portátil. STOP visible en ambos. Esto **no** equivale a medir FPS en un teléfono físico.
- Los FPS visibles dependen de actividad/foco y posibles restricciones del navegador de revisión. No se presenta un valor sostenido certificado. El usuario puede comprobar su propia sesión en el indicador.
- Fotografías de referencia locales accesibles desde Comparar fotos. Falta revisión final del usuario, medidas físicas, cálculo de errores y calibración mecánica.
- No se probaron REAL, arbitraje de las cuatro fuentes ni WSS en esta fase; no están integrados todavía. No se enviaron órdenes al vehículo.

## Pista recreativa · 2026-12-09

- `npm run test:twin`: **21/21 pruebas aprobadas**. Incluye siete pruebas de física: reposo del remolque, enganche sólo de reversa, alineación/proximidad, remolcado, desenganche/reinicio, barreras, impacto sobre conos, freno y articulación al girar (algunas pruebas agrupan varios criterios).
- Navegador local: mando sostenido y flecha de retroceso produjeron «Remolque enganchado»; avance arrastró el remolque y «Desenganchar» devolvió el estado libre. Reinicio restauró la pista. Sin errores de consola observados durante la revisión.
- Vista adaptable revisada a 390×844 y escritorio. Se comprobó presentación del mando móvil; multitáctil y rendimiento del teléfono físico todavía requieren prueba del usuario.
- Escenario fijo agrupado por material: 323 llamadas de dibujo observadas frente a 575 antes de agrupar, con el modelo y sombras incluidos. Los FPS observados en el navegador de escritorio no se atribuyen al teléfono físico.
- Sin conexiones nuevas a AWS ni ejecución física. Esta ampliación DEMO no sustituye la integración REAL/WSS pendiente.

### Corrección de conos en reposo y controles auxiliares

- **24/24 pruebas aprobadas**. La prueba anterior de impacto inmediato no detectaba el caso de conos dormidos: el motor exigía velocidad de contacto superior a la velocidad del vehículo para despertarlos. Se ajustó el umbral del cuerpo móvil, conservando el reposo de los conos para rendimiento.
- Nueva regresión: esperar 6 segundos, confirmar reposo, chocar a 0.06 y 0.12 m/s y verificar desplazamiento mayor de 3.5 cm. Se verifica además que 2× duplica la distancia y que reiniciar restaura 1×.
- Navegador: alternar velocidad mostró 2× y su estado activo; pulsar claxon produjo el estado «sonido del navegador» sin errores de consola. La audibilidad depende del volumen y dispositivo del usuario.

## Observador WSS · 2026-12-09

- **31/31 pruebas unitarias aprobadas**: se añaden validación de unidad/catálogo/tipo/tiempo, duplicados y secuencias, snapshot sin replay, rearme manual, STOP, latencia de render y transporte autenticado con descarte de generaciones anteriores.
- Prueba de navegador con fixture sintético temporal aislado (no se publica): login ficticio → unidad 25 ficticia → canal autorizado → seguimiento manual → evento ADELANTE nuevo → latencia visible → corte WSS → seguimiento desactivado. No hubo errores de consola. El fixture no contactó AWS y se retiró al terminar.
- AWS real: `GET /health/db` respondió `conectado:true`, esquema `vehiculo_iot_43`, MySQL `8.4.9`. En el navegador del visor, las consultas de salud mostraron API/RDS «Disponible» usando `http://localhost:8080`.
- Se contrastaron cabeceras CORS: `http://localhost:8080` está autorizado; `http://127.0.0.1:8084` no tiene cabecera de autorización. Se ajustó el puerto del preview, sin modificar AWS.
- Falta prueba de **login y evento WSS reales** con la cuenta del usuario. La prueba sintética no se atribuye a un evento real ni a una ejecución física. La revisión a 390×844 corresponde a viewport simulado, no a un móvil físico.

## Mando sostenido y giro combinado · 2026-12-09

- **35/35 pruebas del gemelo**, **14/14 del mando** y **9/9 del backend combinado** aprobadas. Incluyen renovación sin concurrencia, cancelación de respuestas tardías, fallo de renovación, cambio directo de lado, STOP centrado, elevación hasta límite y validación de ambos componentes WSS.
- Navegador con fixture sintético aislado: mantener SUBIR durante 5 segundos alcanzó **100 %**; soltar produjo DETENER sin reiniciar la elevación. Un evento combinado mostró `ADELANTE + GIRAR_IZQUIERDA`. Sin errores de consola observados. No se enviaron movimientos de prueba a AWS ni a hardware.
- Se confirmó que el backend público todavía no anunciaba `control_compuesto` y que `MovimientoRequest` no exponía `id_comando_giro`. Se preparó `tools/actualizar_mando_5_4.py`: compila los cuatro archivos propuestos, conserva CORS, crea respaldo/SHA256, es idempotente y no ejecuta SQL. Validado contra el código anterior al soporte combinado (`87b2a09^`); pendiente aplicar en Windows y verificar el resultado real.
- Corrección del mando publicada por PR #1 (`a422495566306fb512548190b246e1cc30799553`), con despliegue GitHub Pages confirmado exitoso. Sólo se publicaron los cinco archivos del mando y sus pruebas; el gemelo permanece en la rama 5.4.
- No se presenta la prueba sintética como validación física. La dirección y las velocidades siguen siendo estimaciones y las modalidades CV/sensores/voz todavía requieren su arbitraje integrado posterior.

## Integración de entradas · 9 de diciembre de 2026

- 51/51 pruebas de entradas y arbitraje; 35/35 de gemelo; 14/14 de mando sostenido. Incluyen cancelación durante STOP y liberación de cámaras con permisos tardíos.
- Navegador: selector, paneles, gemelo embebido con pista en DEMO, STOP fijo, diseño móvil de 390×844 y consola sin errores JavaScript.
- Transportes sintéticos aislados de AWS: sesión y reserva compartidas, cero escrituras de movimientos en DEMO, confirmación de voz única y STOP, cambio de fuente, pérdida de WSS, neutral preservado y respuesta IA tardía descartada.
- Los apartados anteriores registran etapas históricas; el arbitraje posterior ya está implementado. El usuario confirmó antes el backend combinado y las aplicaciones independientes, no todavía la captura real de esta interfaz nueva.
- Sin cambios a RDS, Caddy o secretos. La ejecución física, precisión sensorial y permisos en teléfono requieren comprobación del usuario.

## Diseño y tolerancias · 10 de diciembre de 2026

- Reproducción visual del problema aportado: `display:contents` del escritorio antiguo dejaba la consola nueva en la columna estrecha. Se restauró un espacio de trabajo propio con capturador/mando y gemelo en dos columnas, reserva flexible y ayudas secundarias desplegables.
- Revisión en 1440×1000, 390×844 y navegación a 844×390; mando sostenido DEMO conservado y controles circulares sin reglas genéricas de botones de captura.
- 56/56 pruebas de entradas, 35/35 de gemelo y 14/14 de mando. El adaptador sensorial completo se ejercitó con lecturas simuladas: calibración, avance con deriva, diagonal prolongada sin perder habilitación, recuperación estable, lectura aislada ausente sin deshabilitar el botón y pérdida persistente que exige rearme.
- Se añadió enlace e instrucciones para observación desde otra pantalla. La computadora no debe adquirir la reserva que usa el teléfono.
- El servicio AWS agotó el tiempo de espera durante la revisión; no se enviaron movimientos reales. La nueva sensación de uso requiere confirmación en el Samsung del usuario.

## Consistencia de escritorio · 10 de diciembre de 2026

- CONTROL reutiliza la distribución lateral de MONITOREO (título, estados, navegación y último evento), con el área operativa completa a la derecha y sin margen máximo de 1600 px.
- Cabecera compacta con modalidad, AWS y STOP; la altura disponible se reparte entre mando/captura y gemelo. Texto alternativo de voz, diagnóstico, ayudas, bitácora y secuencias se despliegan sólo cuando se necesitan.
- Se midió en navegador el scroll de documento, panel de entrada e iframe a 1920×960 y 1366×768 para las cuatro modalidades. Los controles de operación permanecen accesibles; los grupos extendidos y ventanas de poca altura conservan desplazamiento localizado.
- No cambia el arbitraje, sensores ni transportes. 56 pruebas de entradas y 14 de mando conservadas.

## Confirmación funcional del usuario · 10 de diciembre de 2026

El usuario reportó pruebas satisfactorias de joystick, cámara, sensores e interpretación por IA, con respuesta del montacargas físico y del modelo 3D. Se registra como validación funcional realizada por el operador, no como ensayo físico realizado por el desarrollador. También confirmó dos modos de velocidad. Siguen pendientes las dimensiones medidas, los tiempos/distancias físicos, la comparación de errores y una medición sostenida de rendimiento. Véase MODELO-Y-MEDIDAS.md para distinguir los valores virtuales de la referencia externa de otro juguete.
