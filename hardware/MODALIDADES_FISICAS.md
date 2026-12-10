# Cámara, sensores y voz en MONT-001

La unidad física es **MONT-001 / ID 1**. El usuario confirmó joystick, giro combinado, elevación, claxon y velocidad con firmware `READY IOT43/6` y el puente USB el 10 de diciembre de 2026. Esa comprobación no sustituye las pruebas nuevas de cámara, sensores y voz.

La web integrada permite esas tres fuentes para unidades 1 y 25, después de iniciar sesión, seleccionar unidad, adquirir control exclusivo y confirmar el modo correspondiente. La unidad 1 muestra **AWS · FÍSICO** y exige declarar el equipo listo, el puente activo y el área despejada. La unidad 25 sigue siendo prueba sin hardware. Otras unidades siguen bloqueadas en las fuentes nuevas; el joystick conserva su autorización existente.

## Una actualización del auxiliar de voz en Windows

Cámara y sensores usan los movimientos y el puente existentes. Voz también requiere actualizar su auxiliar de interpretación: la versión anterior rechaza expresamente ID 1.

Con el vehículo detenido, detener **sólo IA 8001**, en su ventana `iniciar_ia.ps1`, con Ctrl+C. Descargar `tools/actualizar_voz_unidad_1.py` del commit publicado y ejecutarlo con el Python de `C:\practica_5_3_ia\.venv\Scripts\python.exe`, añadiendo `--aplicar`.

El script verifica el contrato conocido y compila la propuesta antes de modificar. Rechaza aplicar si 8001 sigue escuchando, crea respaldo del código anterior y reemplaza únicamente `backend/main.py`. Es idempotente. No lee ni modifica `.env`, claves, modelo, proveedor, CORS, Caddy, RDS o API 8002. Un archivo diferente o parcialmente modificado requiere revisión, sin cambios automáticos. La autorización comercial de sesión y catálogo se mantiene: habilitar ID 1 no concede acceso a otra cuenta ni ejecuta movimientos desde la IA.

Reiniciar:

```powershell
cd C:\practica_5_3_ia
.\tools\iniciar_ia.ps1
```

En otra ventana:

```powershell
(Invoke-RestMethod 'https://34.194.45.28/voice/health').unidad_fisica_1_habilitada
```

Debe devolver `True`. El servicio continúa indicando `ejecuta_movimientos=False`: sólo interpreta; la confirmación en CONTROL realiza la solicitud de movimiento.

## Prueba del operador

1. Mantener el puente que ya funcionó, con `--unidad 1 --activar` y las ocho funciones confirmadas. No volver a cargar el ESP32 para este cambio.
2. En CONTROL, iniciar sesión, elegir **MONT-001**, adquirir control y seleccionar Cámara, Sensores o Voz.
3. Confirmar el equipo físico listo y marcar **Enviar a AWS**. Debe verse **AWS · FÍSICO**.
4. Cámara: activar, calibrar palmas y habilitar gestos en neutral. Sensores: activar, calibrar y mantener habilitación; claxon/velocidad son pulsaciones independientes. Voz: grabar o escribir, consentir al proveedor, interpretar, revisar y confirmar una vez.
5. Probar primero un movimiento breve y STOP por modalidad; después las demás funciones. Cambiar modalidad vuelve a DEMO y exige volver a habilitar AWS. No se reproducen órdenes anteriores.
6. En el visor de otra pantalla, escuchar **unidad 1** y activar seguimiento sin adquirir otra reserva. La pose es estimada; el visor no observa sensores físicos.
7. Al terminar: DETENER, liberar control y Ctrl+C en el puente, antes de apagar el equipo.

## Verificación de implementación

57 pruebas de entradas/arbitraje, dos de la actualización y autorización de voz, más regresión del mando y puente. Fixture del navegador aislada de AWS: reserva y confirmación requeridas, unidad 1 enviada a interpretación, confirmación única, STOP al cambiar, claxon acotado y retirada de confirmación que vuelve a DEMO. No se usaron cuentas reales ni se movió hardware en estas pruebas. La aplicación en Windows y el ensayo físico de las tres modalidades corresponden al operador.
