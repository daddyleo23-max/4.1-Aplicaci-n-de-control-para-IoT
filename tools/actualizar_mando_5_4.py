"""Actualiza control combinado 5.4 sin SQL, secretos ni cambios de CORS."""
import argparse,ast,base64,difflib,hashlib,json,socket,zlib
from datetime import datetime
from pathlib import Path
METHOD_PAYLOAD='eJytV02P2zYQvfdXTNADpa3geJNNgGyhAsau0QTYbBpnk0MNQ+CSY++kMqmQlHfdoj+pp9x63T9WkJJly5btBKhONkXOvHlvPigAAG6XSoDEKcz1AiOL+TQBi9aSVgmUilwCQs/nXMmMpH8ltJLcLDOS6bVWGJ//APWTI7cIKfB7Tg68qV5Yilb2vLm42S60ckbnkFYHx4xkVq+xSbNrDRAfUJQOow2PlZmAzrYdy9uI2SLTtw4Vmkxov0fbbIF3JMpcsyQKwcVxlzFIQeGDiyIBU21AAKm1H5qCqMEGo2ySpmuKwB8XY8aFo4VmkzgJLLW80BSUdiuL7XD8YzhZhNc3N78NHwQWjrSKzvpnCbuoPILSgCpwxaUGDaQqdz3WdtSoBSl4GNsoNtUEsgGV31cFUcEbM6XntwbZ5EnKLoc3w+vhiO1i3nT1fdy1QHwDexsMrp16T9t4wxZSELHB5fBqcH0zZAkb3IwGH1jsDzSnu478+mY0GGVvfn//8c1wdDlgSb1yORwNL14PWLxLwX7pXgXpbklxsI9fcw0rQE8DHF8KUCqYkdFQhQ4SIecwJzvnvgwll9viei63Q069RG/fdejTDayfsI+OcvqTA+aAShaalAO0BYrHf6YkNBTccCBFgriBUnGQON9JtPs7yhFuTIm7nv3+rvyDprrvyd2FbZlFsyCBvdtcfylR7+G4VIrUDNL2GccNctuboYvajWaLtNVxn2pe7vp/T2q101yO8Q1PUjhQFMcF8JnBlcCce7kDVVw5tF5/VAvPuXZG++5Mc0LldqjvYKYngslo/8Zak3p/5zbMbYeYq+dHGOGC5yS5AVTw4f0VSPS9u5W4znBluRD0+FWBxHwzjEM8r+uabEicI9Tqe0gh2m3/9TjJ/GwzLInq/0k9kEInsuh/skmYTsm6kceJT+fkoGP/zEpupE3Hk/0FWaVHYBTGFTBecOGLOsMHmpFZjaMN9/Ekjsf9yV7/h/WpNPpUK8Tnt9rCEgzOyDrDDQguuUdbaIXK+VyDj9eDlmD7FaqMD3N4/Dd3NNeA1nGpn9bmNVialQiW0A8rzKHu9kBK0oJkyXMoDClBBc8Pu9EFGu5rxc/3I9y1B0scr+dPVPOaNIkV7yd2y+1Pjd/vT6YDiBokK82PIHJmeVht/1QVEJoq6Z7TmbszyGW41vUMFtqS02bZw8/+KsVN1uitVbKOeX/f8A+G9gXFcr60X/Le2+WH91dDY7QBbgH9j+NAhZb+pnjWf+WrJhzqcTOz4/4ksHP68uwsOe2/fJacPuu/SE6fnT6Pq/p50X9+1HpXq/UeE3atwSIUpdQbtdDqSz5X/aCW+md/zQq7b3MSj199W9NGouqxGKZGzyvcB9H4e2tTZZE4MF0a7OhKo+Cvzcw530qkhG2+WbUavyppVi3WPyd/f0PjDL6ai/F5SN2Tkw3YdYI2bi07H3e8Xi9tlNl+ABvtOlBs7yKj7w8MtxUzc1SWf0Z2zt6uZVvJKb2CxqBwfO47W48lJydG3+/ioGkYg92ShCuJLYvCoLXRqqKqUZ2jDPl+QM0qNm++2eK4/cN/o9SmhEHuMPOrUfNlsw5+p9zr6NsVbu8Icxl5I+ujdX12Y24b7Wwq7dCbCtoTbQXIS5/jKp42nvbOoLfItcWmgbKLwfXF8GpwOdi62kxJ8TzvgBgKfDvgBumePlR/M5AlZZ0nJQqbklafCB8GVT+yjrvSZr5x/JK+6Pf/H6a64h8NP7272A2/ivI/dwpyDw=='
ROUTE_PAYLOAD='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'
def decode(value):return zlib.decompress(base64.b64decode(value)).decode('utf-8')
def sha(value):return hashlib.sha256(value).hexdigest()
def replace_node(source,node,new):
    lines=source.splitlines(keepends=True)
    return ''.join(lines[:node.lineno-1])+new.rstrip()+'\n'+''.join(lines[node.end_lineno:])
def proposals(root):
    paths=['app/main.py','app/models.py','app/services/control_service.py','app/routers/movimientos.py']
    old={name:(root/name).read_bytes() for name in paths}
    texts={name:data.decode('utf-8-sig') for name,data in old.items()}
    main=texts['app/main.py'];tree=ast.parse(main)
    start=next((n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='inicio'),None)
    if start is None or 'sessions_enabled' not in main:raise RuntimeError('Backend no reconocido: falta inicio o soporte de sesiones. No se aplico nada.')
    returns=[n for n in ast.walk(start) if isinstance(n,ast.Return)]
    if len(returns)!=1 or not isinstance(returns[0].value,ast.Dict):raise RuntimeError('Respuesta raiz no reconocida. No se aplico nada.')
    response=returns[0].value
    if not any(isinstance(k,ast.Constant) and k.value=='control_compuesto' for k in response.keys):
        # Preserve every existing response field and all CORS/origin settings.
        response.keys.append(ast.Constant(value='control_compuesto'));response.values.append(ast.Call(func=ast.Name(id='sessions_enabled',ctx=ast.Load()),args=[],keywords=[]))
        start.decorator_list=[]  # Existing decorators remain above the replaced def span.
        main=replace_node(main,start,ast.unparse(ast.fix_missing_locations(start)))
    texts['app/main.py']=main
    models=texts['app/models.py'];tree=ast.parse(models)
    cls=next((n for n in tree.body if isinstance(n,ast.ClassDef) and n.name=='MovimientoRequest'),None)
    if cls is None:raise RuntimeError('Falta MovimientoRequest. No se aplico nada.')
    if not any(isinstance(n,ast.AnnAssign) and isinstance(n.target,ast.Name) and n.target.id=='id_comando_giro' for n in cls.body):
        lines=models.splitlines(keepends=True);lines.insert(cls.end_lineno,'    id_comando_giro: int | None = Field(default=None, gt=0, description="Giro simultaneo opcional con ADELANTE/ATRAS; requiere reserva.")\n');models=''.join(lines)
    texts['app/models.py']=models
    service=texts['app/services/control_service.py'];tree=ast.parse(service)
    cls=next((n for n in tree.body if isinstance(n,ast.ClassDef) and n.name=='ControlService'),None)
    method=next((n for n in cls.body if isinstance(n,ast.AsyncFunctionDef) and n.name=='move'),None) if cls else None
    if method is None or 'sp_capacidad_exigir' not in service:raise RuntimeError('Servicio de control no reconocido; requiere version de capacidades ya instalada. No se aplico nada.')
    texts['app/services/control_service.py']=replace_node(service,method,decode(METHOD_PAYLOAD))
    texts['app/routers/movimientos.py']=decode(ROUTE_PAYLOAD)
    for name,source in texts.items():compile(source,str(root/name),'exec')
    return old,{name:source.encode('utf-8') for name,source in texts.items()}
def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--raiz',default=r'C:\practica_4_3_publica');parser.add_argument('--aplicar',action='store_true');parser.add_argument('--ver-diff',action='store_true');args=parser.parse_args()
    root=Path(args.raiz).resolve();old,new=proposals(root)
    changed=[name for name in old if old[name]!=new[name]]
    if not changed:print('Control combinado ya actualizado. Sin cambios.');return
    for name in changed:
        print(name+': '+sha(old[name])[:12]+' -> '+sha(new[name])[:12])
        if args.ver_diff:print(''.join(difflib.unified_diff(old[name].decode('utf-8-sig').splitlines(True),new[name].decode().splitlines(True),fromfile=name+' antes',tofile=name+' propuesto')))
    if not args.aplicar:print('Revision completada. Para aplicar: detener SOLO backend 8002 con Ctrl+C y repetir con --aplicar.');return
    with socket.socket() as connection:
        connection.settimeout(.5)
        if connection.connect_ex(('127.0.0.1',8002))==0:raise RuntimeError('El backend 8002 sigue abierto. Detenlo con Ctrl+C antes de aplicar. No se modifico nada.')
    backup=root/('respaldo_mando_54_'+datetime.now().strftime('%Y%m%d_%H%M%S_%f'));backup.mkdir()
    for name in changed:
        path=backup/name;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(old[name])
    (backup/'manifest.json').write_text(json.dumps({name:{'antes':sha(old[name]),'despues':sha(new[name])} for name in changed},indent=2),encoding='utf-8')
    written=[]
    try:
        for name in changed:
            target=root/name;temporary=target.with_name(target.name+'.mando54.tmp');temporary.write_bytes(new[name]);temporary.replace(target);written.append(name)
    except BaseException:
        for name in written:(root/name).write_bytes(old[name])
        raise
    print('Actualizacion aplicada. Respaldo: '+str(backup))
    print('No se tocaron .env, CORS, Caddy ni RDS. Inicia otra vez iniciar_publicacion.py y verifica control_compuesto=true en /.')
if __name__=='__main__':
    try:main()
    except Exception as error:raise SystemExit('ERROR: '+str(error))
