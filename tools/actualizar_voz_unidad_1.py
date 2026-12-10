"""Habilita interpretación de voz para MONT-001; no envía movimientos ni modifica secretos."""
import argparse
from datetime import datetime
import hashlib
from pathlib import Path
import socket

OLD_GUARD="    if unit not in ALLOWED or unit==1: raise HTTPException(403,'Esta unidad no está habilitada para pruebas de voz sin hardware.')"
NEW_GUARD="    if (unit==1 and not PHYSICAL_UNIT_1_ENABLED) or (unit!=1 and unit not in ALLOWED): raise HTTPException(403,'Esta unidad no está habilitada para interpretación de voz.')"
MARKER='PHYSICAL_UNIT_1_ENABLED=True  # MONT-001 habilitado explícitamente; sólo interpretación.'
HEALTH="return {'unidad_fisica_1_habilitada':PHYSICAL_UNIT_1_ENABLED,'servicio':'interpretacion'"

def proposal(raw):
    text=raw.decode('utf-8-sig')
    if MARKER in text and NEW_GUARD in text and HEALTH in text:
        compile(text,'backend/main.py','exec')
        return raw
    if 'PHYSICAL_UNIT_1_ENABLED' in text:
        raise RuntimeError('Versión parcialmente modificada; se requiere revisión. No se cambió nada.')
    for marker in ['async def authorized(token,unit):',"BASE+'/auth/me'","BASE+f'/vehiculos/{unit}/comandos'",'catalog=await authorized(']:
        if marker not in text: raise RuntimeError('Contrato del auxiliar diferente: '+marker)
    if text.count(OLD_GUARD)!=1 or text.count("return {'servicio':'interpretacion'")!=1:
        raise RuntimeError('El archivo no coincide con el auxiliar esperado. No se cambió nada.')
    text=text.replace(OLD_GUARD,NEW_GUARD)
    text=text.replace('class BodyLimit:',MARKER+'\nclass BodyLimit:',1)
    text=text.replace("return {'servicio':'interpretacion'",HEALTH,1)
    compile(text,'backend/main.py','exec')
    return text.encode('utf-8')

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--raiz',default=r'C:\practica_5_3_ia')
    parser.add_argument('--aplicar',action='store_true')
    args=parser.parse_args()
    target=Path(args.raiz)/'backend'/'main.py'
    before=target.read_bytes();after=proposal(before)
    if before==after:
        print('Voz para MONT-001 ya habilitada. Sin cambios.');return
    print('Cambio: permite interpretar para unidad 1 con sesión y catálogo autorizados; conserva el resto de unidades configuradas.')
    print('SHA256 propuesto: '+hashlib.sha256(after).hexdigest())
    if not args.aplicar:
        print('Sólo revisión. Detén únicamente IA 8001 y repite con --aplicar.');return
    with socket.socket() as connection:
        connection.settimeout(.5)
        if connection.connect_ex(('127.0.0.1',8001))==0:
            raise RuntimeError('IA 8001 sigue abierta. Detén iniciar_ia.ps1 con Ctrl+C antes de aplicar.')
    backup=target.with_name('main.py.antes_unidad1_'+datetime.now().strftime('%Y%m%d_%H%M%S_%f')+'.bak')
    backup.write_bytes(before)
    temporary=target.with_name('main.py.unidad1.tmp')
    temporary.write_bytes(after);temporary.replace(target)
    print('Actualizado. Respaldo: '+str(backup))
    print('No se modificaron .env, claves, proveedores, CORS, Caddy, RDS ni backend 8002.')
    print('Reinicia tools\\iniciar_ia.ps1 y verifica unidad_fisica_1_habilitada=True en /voice/health.')
if __name__=='__main__':
    try:main()
    except Exception as error:raise SystemExit('ERROR: '+str(error))
