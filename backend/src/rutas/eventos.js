// Eventos de negocio en tiempo real para la web: /api/eventos/_stream?token=…
// (EventSource no envía cabeceras: el token llega en la URL, igual que /api/db/_stream)
// Cada usuario escucha solo lo que le corresponde:
//   · todos            → usuario:<su id>
//   · propietario      → propietarios:<su desarrollo> (avisos de la administración)
//   · módulo residentes o conta → gestion (pagos declarados, solicitudes, cobros del equipo)
// La app móvil recibe lo mismo por notificación push (servicios/push.js).
import { Router } from 'express';
import { leerUsuario } from '../middleware/autenticacion.js';
import { accesoModulo } from '../servicios/permisos.js';
import { suscribir } from '../servicios/tiempo-real.js';
import { noAutenticado } from '../servicios/errores.js';

export const eventos = Router();

eventos.get('/_stream', async (req, res) => {
  const u = await leerUsuario(req);
  if (!u) throw noAutenticado();
  const canales = ['evt:usuario:' + u.id];
  if (u.rol === 'prop' && u.proyecto_id) canales.push('evt:propietarios:' + u.proyecto_id);
  if ((await accesoModulo(u.rol, 'residentes')) || (await accesoModulo(u.rol, 'conta'))) canales.push('evt:gestion');
  suscribir(canales, req, res);
});
