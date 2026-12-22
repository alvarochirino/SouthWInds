// Conjuntos de datos de referencia que la interfaz recibe como JSON: sw, poa, geo.
import { Router } from 'express';
import { q } from '../db/pool.js';
import { requiereSesion } from '../middleware/autenticacion.js';
import { tieneCapacidad } from '../servicios/permisos.js';
import { auditar } from '../servicios/auditoria.js';
import { noEncontrado, prohibido, invalido } from '../servicios/errores.js';

export const conjuntos = Router();

// Lectura pública: el visor Southwinds ya mostraba estos datos en la pantalla de acceso (cifras del programa)
conjuntos.get('/:clave', async (req, res) => {
  const r = (await q('SELECT datos, version, actualizado_en FROM contenido.conjuntos_datos WHERE clave=$1', [req.params.clave])).rows[0];
  if (!r) throw noEncontrado('Conjunto de datos desconocido.');
  res.set('ETag', `"${req.params.clave}-${r.version}"`).json({ clave: req.params.clave, version: r.version, actualizado: r.actualizado_en, data: r.datos });
});

conjuntos.get('/:clave/historial', requiereSesion, async (req, res) => {
  if (!(await tieneCapacidad(req.usuario.rol, 'conjuntos_datos'))) throw prohibido();
  const r = await q('SELECT version, guardado_en, guardado_por FROM contenido.conjuntos_datos_historial WHERE clave=$1 ORDER BY version DESC', [req.params.clave]);
  res.json({ historial: r.rows });
});

// Publicar una nueva versión (solo Administrador general). La anterior queda en el historial.
conjuntos.put('/:clave', requiereSesion, async (req, res) => {
  if (!(await tieneCapacidad(req.usuario.rol, 'conjuntos_datos'))) throw prohibido();
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) throw invalido('Envíe el conjunto completo en JSON.');
  const r = (await q('UPDATE contenido.conjuntos_datos SET datos=$2, actualizado_por=$3 WHERE clave=$1 RETURNING version', [req.params.clave, req.body, req.usuario.email])).rows[0];
  if (!r) throw noEncontrado();
  await auditar(null, { usuario: req.usuario.email, accion: 'publicar_conjunto', entidad: 'conjuntos_datos', entidadId: req.params.clave, despues: { version: r.version }, ip: req.ip });
  res.json({ version: r.version });
});
