# Entrega · práctica 5.4

En la plataforma educativa se entregan únicamente las dos URLs y las conclusiones, conforme al apartado 15. No se requieren archivos adjuntos.

## Repositorio GitHub de CONTROL actualizado

https://github.com/daddyleo23-max/4.1-Aplicaci-n-de-control-para-IoT

## Aplicación pública HTTPS

https://daddyleo23-max.github.io/4.1-Aplicaci-n-de-control-para-IoT/

La aplicación abre en Mi cuenta. Para seguimiento desde otra pantalla se puede abrir Gemelo 3D, seleccionar la misma unidad y activar el seguimiento WSS sin adquirir el control en esa pantalla. AWS y el puente físico deben estar disponibles durante la demostración.

## Conclusiones técnicas

Se integró en CONTROL un gemelo digital articulado de un montacargas con gancho, construido a partir de fotografías propias. El modelo reproduce su apariencia general, dirección trasera, rodadura y elevación del accesorio. Las dimensiones y velocidades son aproximadas; no se afirma una correspondencia dimensional medida.

Se comprobó funcionalmente el manejo mediante joystick, cámara, sensores del teléfono y voz con IA, con respuesta del vehículo físico y de su representación 3D. El flujo utiliza REST para solicitar acciones y WSS para observar los eventos distribuidos por el servidor. La recepción de un evento confirma la comunicación, mientras que el movimiento físico se verificó mediante observación directa durante las pruebas del operador.

La cinemática virtual estima el desplazamiento y la elevación a partir de los comandos recibidos. La latencia puede variar por la red, la captura y el procesamiento de IA; no se obtuvo una medición integral de extremo a extremo. Por ello la sincronización representa una estimación del movimiento, sin telemetría de posición que permita corregir automáticamente la desviación acumulada.

El sistema conserva una única fuente de control activa, autorización por unidad, control exclusivo, confirmación de propuestas de IA y mecanismos de parada y vencimiento. El modo DEMO permite revisar el modelo sin enviar movimientos al vehículo. Como mejora futura se propone medir dimensiones, recorridos y tiempos, y añadir encoders y sensores de posición o altura para calibrar y corregir el gemelo con información física real.
