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
