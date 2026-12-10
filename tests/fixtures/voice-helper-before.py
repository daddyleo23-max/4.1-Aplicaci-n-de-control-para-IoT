# Known pre-physical authorization contract; no keys or provider calls.
ALLOWED={25}
class BodyLimit: pass
async def authorized(token,unit):
    if not token or not token.startswith('Bearer ') or len(token)>1000: raise HTTPException(401,'Falta sesión Bearer válida.')
    if unit not in ALLOWED or unit==1: raise HTTPException(403,'Esta unidad no está habilitada para pruebas de voz sin hardware.')
    try:
        async with httpx.AsyncClient(timeout=8,follow_redirects=False) as client:
            me=await client.get(BASE+'/auth/me',headers={'Authorization':token})
            if me.status_code!=200: raise HTTPException(401,'Sesión comercial inválida o vencida.')
            user=me.json().get('usuario',{});identity=user.get('id_usuario')
            if type(identity) is not int or identity<1: raise HTTPException(502,'Respuesta de identidad inválida.')
            now=time.monotonic();queue=limits[identity]
            while queue and now-queue[0]>=60:queue.popleft()
            if len(queue)>=6: raise HTTPException(429,'Límite local: máximo 6 interpretaciones por minuto y usuario.')
            queue.append(now)
            catalog=await client.get(BASE+f'/vehiculos/{unit}/comandos',headers={'Authorization':token})
            if catalog.status_code!=200: raise HTTPException(403,'La cuenta no tiene acceso al catálogo de esa unidad.')
            rows=catalog.json().get('comandos')
            if not isinstance(rows,list):raise HTTPException(502,'Catálogo comercial inválido.')
            allowed={c.get('nombre') for c in rows if c.get('nombre') in SUPPORTED and c.get('activo') not in (False,0)}
            if 'DETENER' not in allowed: raise HTTPException(403,'La unidad debe habilitar DETENER.')
            return allowed
    except httpx.HTTPError:raise HTTPException(503,'No se pudo validar sesión o catálogo con la API comercial.') from None
    except (ValueError,AttributeError):raise HTTPException(502,'Contrato comercial inválido.') from None

async def health():
    confirmed=os.getenv('PROVIDER_FREE_TIER_CONFIRMED','false').lower()=='true'
    return {'servicio':'interpretacion','ejecuta_movimientos':False,'proveedores':{p:bool(confirmed and os.getenv(p.upper()+'_API_KEY') and os.getenv('GEMINI_MODEL' if p=='gemini' else 'GROQ_CHAT_MODEL')) for p in ['gemini','groq']},'nota':'Configurado no garantiza cuota, modelo disponible ni conexión al proveedor.'}
async def voice():
    catalog=await authorized('Bearer fixture',25)
