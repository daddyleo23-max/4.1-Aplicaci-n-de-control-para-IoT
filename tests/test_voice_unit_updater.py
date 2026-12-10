"""Checks the patch and actual authorization function without secrets or network calls."""
import ast
import asyncio
from collections import defaultdict,deque
import importlib.util
from pathlib import Path
import tempfile
import time
import types
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('voice_updater',ROOT/'tools'/'actualizar_voz_unidad_1.py')
updater=importlib.util.module_from_spec(spec);spec.loader.exec_module(updater)
# Minimal fixture preserves the installed helper's contracts and exact rejection rule.
FIXTURE='''ALLOWED={25}
class BodyLimit: pass
async def authorized(token,unit):
    if not token or not token.startswith('Bearer ') or len(token)>1000: raise HTTPException(401,'Falta sesión Bearer válida.')
'''+updater.OLD_GUARD+'''
    async with httpx.AsyncClient(timeout=8,follow_redirects=False) as client:
        me=await client.get(BASE+'/auth/me',headers={'Authorization':token})
        if me.status_code!=200: raise HTTPException(401,'Sesión inválida')
        catalog=await client.get(BASE+f'/vehiculos/{unit}/comandos',headers={'Authorization':token})
        if catalog.status_code!=200: raise HTTPException(403,'Sin catálogo')
        return {'DETENER','ADELANTE'}
async def health():
    return {'servicio':'interpretacion','ejecuta_movimientos':False}
async def voice():
    catalog=await authorized('Bearer fixture',1)
'''
class HTTPException(Exception):
    def __init__(self,status_code,detail): self.status_code=status_code;super().__init__(detail)

class Tests(unittest.TestCase):
    def test_idempotent_and_unknown_version_rejected(self):
        patched=updater.proposal(FIXTURE.encode())
        self.assertEqual(updater.proposal(patched),patched)
        self.assertIn(b'PHYSICAL_UNIT_1_ENABLED=True',patched)
        with self.assertRaises(RuntimeError):updater.proposal(b'async def authorized(): pass')
        with self.assertRaises(RuntimeError):updater.proposal(b'PHYSICAL_UNIT_1_ENABLED=False')

    def test_authorization_preserved_using_known_helper_source(self):
        source=ROOT/'tests'/'fixtures'/'voice-helper-before.py'
        self.assertTrue(source.exists())
        patched=updater.proposal(source.read_bytes()).decode()
        tree=ast.parse(patched)
        functions=[n for n in tree.body if isinstance(n,ast.AsyncFunctionDef) and n.name in {'authorized','health'}]
        for node in functions:node.decorator_list=[]
        state={'me':200,'catalog':200,'calls':[]}
        class Client:
            def __init__(self,**kwargs):pass
            async def __aenter__(self):return self
            async def __aexit__(self,*args):pass
            async def get(self,url,headers):
                state['calls'].append(url)
                if url.endswith('/auth/me'):
                    return types.SimpleNamespace(status_code=state['me'],json=lambda:{'usuario':{'id_usuario':3}})
                return types.SimpleNamespace(status_code=state['catalog'],json=lambda:{'comandos':[{'nombre':'DETENER','activo':True},{'nombre':'ADELANTE','activo':True}]})
        ns={'ALLOWED':{25},'PHYSICAL_UNIT_1_ENABLED':True,'BASE':'https://fixture.invalid','HTTPException':HTTPException,
            'httpx':types.SimpleNamespace(AsyncClient=Client,HTTPError=ConnectionError),'SUPPORTED':{'DETENER','ADELANTE'},
            'limits':defaultdict(deque),'time':time,'os':types.SimpleNamespace(getenv=lambda key,default=None:default)}
        exec(compile(ast.fix_missing_locations(ast.Module(body=functions,type_ignores=[])),'helper-fixture','exec'),ns)
        self.assertEqual(asyncio.run(ns['authorized']('Bearer fixture',1)),{'DETENER','ADELANTE'})
        self.assertIn('/vehiculos/1/comandos',state['calls'][-1])
        self.assertEqual(asyncio.run(ns['authorized']('Bearer fixture',25)),{'DETENER','ADELANTE'})
        for token,unit,status in [(None,1,401),('Bearer fixture',2,403)]:
            with self.assertRaises(HTTPException) as error:asyncio.run(ns['authorized'](token,unit))
            self.assertEqual(error.exception.status_code,status)
        state['catalog']=403
        with self.assertRaises(HTTPException) as error:asyncio.run(ns['authorized']('Bearer fixture',1))
        self.assertEqual(error.exception.status_code,403)
        state['catalog']=200;state['me']=401
        with self.assertRaises(HTTPException) as error:asyncio.run(ns['authorized']('Bearer fixture',1))
        self.assertEqual(error.exception.status_code,401)
        self.assertTrue(asyncio.run(ns['health']())['unidad_fisica_1_habilitada'])
        ns['PHYSICAL_UNIT_1_ENABLED']=False
        with self.assertRaises(HTTPException):asyncio.run(ns['authorized']('Bearer fixture',1))

if __name__=='__main__':unittest.main()
