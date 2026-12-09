/* eslint-disable @typescript-eslint/no-require-imports -- El cargador de pruebas ejecuta modulos CommonJS aislados en node:vm. */
/* Pruebas del frontend/BFF con respuestas controladas del contrato de Render.
   No crean cuentas ni modifican la base de datos remota. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const ts = require(path.join(root, 'node_modules/typescript'));
const jar = new Map(); const llamadas = [];
let contexto = { permisos: ['empleados.leer', 'empleados.crear', 'empleados.desactivar', 'roles.leer', 'roles.crear', 'roles.actualizar', 'roles.asignar'] };
let respuesta = { status: 200, data: { items: [], paginacion: { pagina: 1, total: 0, totalPaginas: 0 } } };
const sandbox = { console, URL, Request, Response, AbortSignal, AbortController, Map, Date, Buffer, structuredClone, process: { env: { NEXT_PUBLIC_API_URL: 'https://render-prueba.example', NODE_ENV: 'test', SESSION_SECRET: 'clave-publica-exclusiva-de-pruebas-no-usar-en-produccion' } }, fetch: async (url, opciones) => { llamadas.push({ url: String(url), opciones }); return String(url).endsWith('/api/auth/contexto') ? Response.json(contexto) : Response.json(respuesta.data, { status: respuesta.status }); } };
function cargar(archivo, dependencias = {}) {
  const js = ts.transpileModule(fs.readFileSync(path.join(root, archivo), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const modulo = { exports: {} };
  vm.runInNewContext('(function(require,module,exports){' + js + '\n})', sandbox, { filename: archivo })(nombre => nombre in dependencias ? dependencias[nombre] : require(nombre), modulo, modulo.exports);
  return modulo.exports;
}
const cookieSesion = cargar('src/lib/cookie-sesion.ts');
const cacheServidor = cargar('src/lib/cache-servidor.ts');
const dependenciasSesion = { './cookie-sesion': cookieSesion, './cache-servidor': cacheServidor, 'next/headers': { cookies: async () => ({ get: k => jar.get(k), set: (k,v,opciones) => jar.set(k,{ value:v, opciones }), delete: k => jar.delete(k) }) } };
const sesion = cargar('src/lib/sesion.ts', dependenciasSesion);
const sesionRuta = cargar('src/app/api/sesion/route.ts', { '@/lib/sesion': sesion });
const login = cargar('src/app/api/cuentas/[accion]/route.ts', { '@/lib/sesion': sesion });
const personal = cargar('src/app/api/personal/[...ruta]/route.ts', { '@/lib/sesion': sesion, '@/lib/contrato-api': cargar('src/lib/contrato-api.ts') });
const clienteProxy = cargar('src/app/api/cliente/[...ruta]/route.ts', { '@/lib/sesion': sesion, '@/lib/contrato-cliente': cargar('src/lib/contrato-cliente.ts') });
const lib = cargar('src/lib/personal.ts');
const { crearCachePanel } = cargar('src/lib/cache-panel.ts');
// El almacén de prueba guarda en memoria; las reglas completas se prueban en verificar-negocio.cjs.
const permisosDemo = cargar('src/negocio/permisos.ts');
const semilla = cargar('src/negocio/semilla.ts', { '@/app/tienda/datos': cargar('src/app/tienda/datos.ts'), './permisos': permisosDemo, './util': cargar('src/negocio/util.ts') });
let estadoDemo = semilla.crearSemilla();
const almacen = { leerEstado: () => estadoDemo, modificarEstado: (_operacion, _responsable, cambiar) => { const copia = structuredClone(estadoDemo); const resultado = cambiar(copia); estadoDemo = copia; return resultado; } };
const demo = cargar('src/app/panel/demo/simulacion.ts', { '@/lib/personal': lib, '@/negocio/almacen': almacen, '@/negocio/permisos': permisosDemo, '@/negocio/util': cargar('src/negocio/util.ts') });
const usuario = { tipo: 'empleado', id: 24, usuario: 'prueba', nombre: 'Equipo Prueba', roles: ['administrador'], permisos: contexto.permisos };
const peticion = (ruta, metodo = 'GET', cuerpo, origin = 'http://localhost:3000') => new Request('http://localhost:3000/api/personal/' + ruta, { method: metodo, headers: { origin, 'Content-Type': 'application/json' }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
const ejecutar = (ruta, metodo = 'GET', cuerpo, origin) => personal[metodo](peticion(ruta,metodo,cuerpo,origin), { params: Promise.resolve({ ruta: ruta.split('?')[0].split('/') }) });
const peticionCliente = (ruta, metodo = 'GET', cuerpo, origin = 'http://localhost:3000') => new Request('http://localhost:3000/api/cliente/' + ruta, { method: metodo, headers: { origin, 'Content-Type': 'application/json' }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
const ejecutarCliente = (ruta, metodo = 'GET', cuerpo, origin) => clienteProxy[metodo](peticionCliente(ruta,metodo,cuerpo,origin), { params: Promise.resolve({ ruta: ruta.split('?')[0].split('/') }) });
let comprobaciones = 0;
function ok(texto) { comprobaciones++; console.log('OK: ' + texto); }
(async () => {
  assert.equal((await ejecutar('roles')).status,401); assert.equal(llamadas.length,0); ok('Sin sesion no se consulta ni modifica Render.');
  await sesion.guardarSesion({ ...usuario, tipo:'cliente' }); assert.equal((await ejecutar('roles')).status,401); ok('Una cuenta cliente no puede usar el panel del personal.');
  await sesion.guardarSesion(usuario); assert.equal(jar.get('bajocero-sesion').opciones.httpOnly,true); assert.ok(jar.get('bajocero-sesion').value.startsWith('v1.')); assert.equal(jar.get('bajocero-sesion').value.includes(usuario.usuario),false); ok('Sesion del navegador cifrada y HttpOnly.');
  const otraFuncion = cargar('src/lib/sesion.ts', dependenciasSesion); assert.equal((await otraFuncion.leerSesion()).id,usuario.id); assert.equal((await otraFuncion.leerSesion()).permisos.length,0); ok('Otra instancia lee la misma sesion sin un Map compartido ni permisos congelados.');
  const cookieOriginal = jar.get('bajocero-sesion').value; const partes = cookieOriginal.split('.'); const contenidoAlterado = Buffer.from(partes[3],'base64url'); contenidoAlterado[0] ^= 1; partes[3] = contenidoAlterado.toString('base64url'); assert.equal(cookieSesion.descifrarSesion(partes.join('.')),null); ok('Una cookie alterada no permite suplantar la identidad.');
  assert.equal(cookieSesion.descifrarSesion(cookieOriginal,Date.now()+9*60*60*1000),null); ok('La sesion vence aunque la cookie permanezca en el navegador.');
  const secretoPrueba = sandbox.process.env.SESSION_SECRET; sandbox.process.env.SESSION_SECRET = 'otra-clave-publica-de-pruebas-diferente-no-usar-en-produccion'; assert.equal(cookieSesion.descifrarSesion(cookieOriginal),null); sandbox.process.env.SESSION_SECRET = secretoPrueba; ok('Una clave distinta no puede descifrar la sesion.');
  assert.equal(cookieSesion.descifrarSesion('cookie-invalida'),null); sandbox.process.env.SESSION_SECRET = ''; assert.throws(()=>cookieSesion.cifrarSesion(usuario,Date.now()+1000)); sandbox.process.env.SESSION_SECRET = secretoPrueba; ok('No se generan sesiones sin configurar una clave privada.');
  let n = llamadas.length; assert.equal((await ejecutar('roles','POST',{ nombre:'prueba' },'https://externo.example')).status,403); assert.equal(llamadas.length,n); ok('Cambios desde otro origen bloqueados.');
  assert.equal((await ejecutar('setup/inicializar','POST',{})).status,404); assert.equal(llamadas.length,n); ok('Proxy limitado a rutas autorizadas, sin acceso a setup.');
  const anteriores = contexto; contexto = { permisos: ['empleados.leer'] };
  n = llamadas.length; assert.equal((await ejecutar('roles','POST',{ nombre:'prueba' })).status,403); assert.equal(llamadas.length,n+1); ok('Un permiso revocado se verifica en Render antes de escribir.'); contexto = anteriores;
  assert.equal((await ejecutar('empleados?texto=ana&pagina=2&tamano=10&secreto=x')).status,200); const destino = new URL(llamadas.at(-1).url); assert.equal(destino.searchParams.get('pagina'),'2'); assert.equal(destino.searchParams.has('secreto'),false); assert.equal(llamadas.at(-1).opciones.headers['X-Empleado-Id'],'24'); ok('Busqueda y paginacion conservan identidad y filtran parametros.');
  respuesta = {status:409,data:{detail:'Nombre duplicado',errors:{Nombre:['Ya existe']}}}; const conflicto = await ejecutar('roles','POST',{nombre:'duplicado'}); assert.equal(conflicto.status,409); assert.equal((await conflicto.json()).errors.Nombre[0],'Ya existe'); ok('Errores de validacion y conflictos se conservan para la interfaz.');
  respuesta = {status:200,data:{rolId:8}}; assert.equal((await ejecutar('roles/8/permisos','PUT',{permisos:['empleados.leer']})).status,200); assert.equal(llamadas.at(-1).opciones.method,'PUT'); assert.equal(JSON.parse(llamadas.at(-1).opciones.body).permisos[0],'empleados.leer'); ok('Permisos del rol enviados con el contrato real.');
  respuesta = {status:401,data:{detail:'Cuenta inactiva'}}; assert.equal((await ejecutar('empleados')).status,401); assert.equal(await sesion.leerSesion(),null); ok('Respuesta 401 invalida la sesion local.');
  respuesta = {status:200,data:{tipo:'cliente',usuario:'cliente',cliente:{clienteId:8}}}; const respuestaLogin = await login.POST(new Request('http://localhost:3000/api/cuentas/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tipo:'cliente',usuario:'cliente',contrasena:'solo-prueba'})}),{params:Promise.resolve({accion:'login'})}); assert.equal((await respuestaLogin.json()).destino,'/'); await sesion.cerrarSesion(); ok('Login cliente vuelve a la landing y cerrar sesion elimina acceso.');
  const api = demo.crearApiDemo('admin'); const nuevo = await api('roles',{method:'POST',body:JSON.stringify({nombre:'supervisor',descripcion:'Prueba',permisos:['empleados.leer']})}); assert.ok(nuevo.rolId>6); await assert.rejects(()=>api('roles',{method:'POST',body:JSON.stringify({nombre:'supervisor'})})); ok('Demostracion crea roles y rechaza duplicados.');
  await api('roles/'+nuevo.rolId+'/permisos',{method:'PUT',body:JSON.stringify({permisos:['clientes.leer']})}); assert.equal((await api('roles/'+nuevo.rolId)).permisos[0],'clientes.leer'); ok('Edicion de permisos reflejada en el detalle.');
  await api('empleados/4/desactivar',{method:'POST',body:JSON.stringify({motivo:'Prueba'})}); assert.equal((await api('empleados/4')).estado,'inactivo'); assert.equal((await api('empleados/4')).roles[0].vigente,false); await api('empleados/4/reactivar',{method:'POST'}); assert.equal((await api('empleados/4')).roles[0].vigente,false); ok('Reactivar no restaura vigencias cerradas.');
  const gerente = demo.crearApiDemo('gerente'); await assert.rejects(()=>gerente('roles',{method:'POST',body:'{}'})); assert.equal((await gerente('empleados')).items.length,6); ok('Gerente consulta personal sin poder modificar roles.');
  await api('roles/3/permisos',{method:'PUT',body:JSON.stringify({permisos:['clientes.leer']})}); assert.equal(demo.actorDePerfil(estadoDemo,'vendedor').permisos.join(),'clientes.leer'); ok('Cambiar los permisos de un rol cambia el acceso de su perfil.');
  const otraInstancia = demo.crearApiDemo('admin'); assert.ok((await otraInstancia('roles')).some(r=>r.nombre==='supervisor')); ok('Cambios de demostracion compartidos sin llamadas a Render.');
  const registroRequest = () => new Request('http://localhost:3000/api/cuentas/registro',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  const registroContext = {params:Promise.resolve({accion:'registro'})};
  const fetchAnterior = sandbox.fetch; let intentosRegistro = 0;
  sandbox.fetch = async () => { intentosRegistro++; throw Object.assign(new Error('Timeout de prueba'),{name:'TimeoutError'}); };
  const registroLento = await login.POST(registroRequest(),registroContext); assert.equal(registroLento.status,504); assert.equal((await registroLento.json()).confirmacionPendiente,true); assert.equal(intentosRegistro,1); ok('Un registro sin confirmacion no se reenvia automaticamente ni se declara fallido con certeza.');
  const estadoLento = await login.GET(new Request('http://localhost:3000/api/cuentas/estado'),{params:Promise.resolve({accion:'estado'})}); assert.equal(estadoLento.status,503); assert.ok((await estadoLento.json()).mensaje.includes('no se han enviado')); ok('La comprobacion previa solo indica disponibilidad, sin enviar datos de registro.');
  sandbox.fetch = fetchAnterior;
  respuesta = {status:400,data:{detail:'Revisa los campos.',errors:{nombreUsuario:['Ya existe o no es valido.']}}}; const datosInvalidos = await login.POST(registroRequest(),registroContext); assert.equal(datosInvalidos.status,400); assert.equal((await datosInvalidos.json()).errors.nombreUsuario.length,1); ok('El registro conserva los errores de campos que devuelve Render.');
  respuesta = {status:200,data:{tipo:'cliente',usuario:'cliente',cliente:{clienteId:8}}}; sandbox.process.env.SESSION_SECRET=''; const sinClave = await login.POST(new Request('http://localhost:3000/api/cuentas/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tipo:'cliente',usuario:'cliente',contrasena:'solo-prueba'})}),{params:Promise.resolve({accion:'login'})}); assert.equal(sinClave.status,503); assert.equal((await sinClave.json()).codigo,'configuracion_sesion'); sandbox.process.env.SESSION_SECRET=secretoPrueba; ok('Una clave de sesion ausente se distingue de una caida de Render.');
  await sesion.guardarSesion(usuario);
  const iniciadas = []; const completar = [];
  sandbox.fetch = (url) => new Promise(resolve => { iniciadas.push(String(url)); completar.push(() => resolve(Response.json(String(url).endsWith('/api/auth/contexto') ? contexto : {items:[]}))); });
  const lecturaParalela = ejecutar('empleados');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(iniciadas.length,2); assert.ok(iniciadas.some(url=>url.endsWith('/api/auth/contexto'))); assert.ok(iniciadas.some(url=>url.endsWith('/api/empleados'))); completar.forEach(resolver=>resolver()); assert.equal((await lecturaParalela).status,200); ok('Contexto y datos se solicitan en paralelo sin esperar una segunda ida a Render.');
  sandbox.fetch = async url => Response.json(String(url).endsWith('/api/auth/contexto') ? {permisos:[]} : {secreto:'dato-no-autorizado'});
  const lecturaSinPermiso = await ejecutar('empleados'); assert.equal(lecturaSinPermiso.status,403); assert.equal((await lecturaSinPermiso.text()).includes('dato-no-autorizado'),false); ok('Una lectura preparada en paralelo no entrega datos si falta el permiso vigente.');
  sandbox.fetch = fetchAnterior;
  let reloj=1000; let consultas=0;
  const cache = crearCachePanel(async()=>({version:++consultas}),15000,()=>reloj);
  const simultaneas = await Promise.all([cache('roles'),cache('roles')]); assert.equal(consultas,1); assert.equal(simultaneas[0].version,simultaneas[1].version); await cache('roles'); assert.equal(consultas,1); ok('Consultas iguales simultaneas y lecturas recientes reutilizan una sola solicitud.');
  reloj+=16000; await cache('roles'); assert.equal(consultas,2); await cache('roles',{cache:'reload'}); assert.equal(consultas,3); ok('La cache expira y Actualizar fuerza una lectura nueva.');
  await cache('roles',{method:'PUT',body:'{}'}); await cache('roles'); assert.equal(consultas,5); ok('Una escritura invalida las lecturas previas antes de volver a consultar.');
  const otraCuenta = crearCachePanel(async()=>({cuenta:'otra'})); assert.equal((await otraCuenta('roles')).cuenta,'otra'); assert.equal((await cache('roles')).version,5); ok('Cada instancia del panel tiene una cache independiente, sin datos compartidos entre cuentas.');
  await sesion.cerrarSesion();
  // Pruebas del proxy de clientes y nuevas rutas operativas
  assert.equal((await ejecutarCliente('clientes/yo/direcciones')).status,401); ok('Sin sesion no se consulta el proxy de clientes.');
  await sesion.guardarSesion(usuario); assert.equal((await ejecutarCliente('clientes/yo/direcciones')).status,401); ok('Una cuenta empleado no puede usar el proxy de clientes.');
  contexto = { permisos: ['pedidos.gestionar', 'clientes.actualizar'] };
  respuesta = { status: 200, data: { items: [] } };
  assert.equal((await ejecutar('pedidos')).status,200);
  assert.equal((await ejecutar('pedidos/5/cancelar','POST',{ motivo:'Prueba' })).status,200);
  assert.equal((await ejecutar('clientes/2/direcciones/3','DELETE')).status,200); ok('Nuevas rutas operativas de pedidos y DELETE del personal autorizadas con permiso.');
  await sesion.guardarSesion({ ...usuario, tipo:'cliente', id: 15, roles:[], permisos:[] });
  assert.equal((await ejecutarCliente('empleados')).status,404); ok('Proxy de clientes bloquea rutas exclusivas del personal.');
  assert.equal((await ejecutarCliente('pedidos','POST',{},'https://externo.example')).status,403); ok('Proxy de clientes bloquea solicitudes de otro origen.');
  respuesta = { status: 200, data: { pedidoClienteId: 99 } };
  assert.equal((await ejecutarCliente('pedidos','POST',{ modalidad:'retiro', lineas:[] })).status,200);
  assert.equal(llamadas.at(-1).opciones.headers['X-Cliente-Id'],'15'); ok('Proxy de clientes envia X-Cliente-Id al crear pedidos.');
  assert.equal((await ejecutarCliente('clientes/yo/direcciones?pagina=1&secreto=x')).status,200);
  assert.equal(new URL(llamadas.at(-1).url).searchParams.has('secreto'),false); ok('Proxy de clientes filtra parametros no permitidos.');
  const llamadasAntesLigera = llamadas.length;
  const resLigera = await sesionRuta.GET(new Request('http://localhost:3000/api/sesion?ligera=1'));
  assert.equal(resLigera.status,200); assert.equal((await resLigera.json()).sesion.id,15);
  assert.equal(llamadas.length,llamadasAntesLigera); ok('Sesion ligera responde desde cookie cifrada sin consultar Render.');
  let conteoCache = 0;
  const [c1, c2] = await Promise.all([
    cacheServidor.obtenerConCache('prueba:coalescing', async () => ({ v: ++conteoCache }), { ttlMs: 5000 }),
    cacheServidor.obtenerConCache('prueba:coalescing', async () => ({ v: ++conteoCache }), { ttlMs: 5000 }),
  ]);
  assert.equal(conteoCache,1); assert.equal(c1.valor.v,1); assert.equal(c2.valor.v,1);
  const c3 = await cacheServidor.obtenerConCache('prueba:coalescing', async () => ({ v: ++conteoCache }), { ttlMs: 5000 });
  assert.equal(conteoCache,1); assert.equal(c3.origen,'cache'); ok('Cache del servidor deduplica solicitudes simultaneas y reutiliza respuestas frescas.');
  await sesion.cerrarSesion();
  console.log('\n' + comprobaciones + ' comprobaciones aprobadas. Pruebas controladas; no sustituyen una cuenta real.');
})().catch(e=>{console.error(e);process.exitCode=1;});
