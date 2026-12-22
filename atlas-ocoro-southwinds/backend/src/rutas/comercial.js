// Desarrollos comerciales (lectura).
// Cada recurso se entrega solo a los roles que ven algún módulo que lo usa (seguridad.rol_modulos).
// El propietario solo ve su unidad, sus cargos y sus reservas, y solo de su desarrollo.
import { Router } from 'express';
import { q } from '../db/pool.js';
import { requiereSesion } from '../middleware/autenticacion.js';
import { veAlgunModulo } from '../servicios/permisos.js';
import { prohibido, noEncontrado } from '../servicios/errores.js';

export const comercial = Router();
comercial.use(requiereSesion);

const esProp = req => req.usuario.rol === 'prop';
function proyectoPermitido(req) {
  if (esProp(req) && req.params.proyecto !== req.usuario.proyecto_id) throw prohibido('Solo puede consultar el desarrollo de su unidad.');
}

// recurso → [tabla, módulos que justifican el acceso]
const RECURSOS = {
  unidades:          ['unidades',          ['resumen', 'comercial', 'obras', 'finanzas', 'conta', 'energia', 'agua', 'mi']],
  reservas:          ['reservas_alquiler', ['resumen', 'alquiler', 'finanzas', 'renta']],
  cargos:            ['cargos',            ['resumen', 'finanzas', 'conta', 'cuenta']],
  visitas:           ['visitas',           ['comercial']],
  obras:             ['obras',             ['resumen', 'obras']],
  'plantas-agua':    ['plantas_agua',      ['resumen', 'agua']],
  'zonas-presion':   ['zonas_presion',     ['agua', 'consumos']],
  tanques:           ['tanques',           ['agua']],
  'energia-horaria': ['energia_horaria',   ['resumen', 'energia', 'consumos']],
  mrv:               ['mrv_fuentes',       ['mrv', 'respaldos']],
  'mrv-bitacora':    ['mrv_bitacora',      ['mrv']]
};
const DEL_PROPIETARIO = { unidades: 'id', reservas: 'unidad_id', cargos: 'unidad_id' };
const MODULOS_COMERCIALES = [...new Set(Object.values(RECURSOS).flatMap(r => r[1]))];

async function exigirModulo(req, modulos) {
  if (!(await veAlgunModulo(req.usuario.rol, modulos))) throw prohibido('Su perfil no tiene acceso a estos datos comerciales.');
}

comercial.get('/proyectos', async (req, res) => {
  await exigirModulo(req, MODULOS_COMERCIALES);
  const r = esProp(req) ? await q('SELECT * FROM comercial.proyectos WHERE id=$1', [req.usuario.proyecto_id]) : await q('SELECT * FROM comercial.proyectos ORDER BY id');
  res.json({ proyectos: r.rows });
});

comercial.get('/canales', async (req, res) => {
  await exigirModulo(req, ['comercial', 'alquiler', 'renta']);
  res.json({ canales: (await q('SELECT * FROM comercial.canales_venta ORDER BY codigo')).rows });
});
comercial.get('/servicios', async (req, res) => {
  await exigirModulo(req, ['servicios', 'conta', 'finanzas']);
  res.json({ servicios: (await q('SELECT * FROM comercial.servicios_condominio ORDER BY nombre')).rows });
});

comercial.get('/:proyecto/resumen', async (req, res) => {
  proyectoPermitido(req); if (esProp(req)) throw prohibido();
  await exigirModulo(req, ['resumen', 'comercial', 'finanzas']);
  const r = (await q('SELECT * FROM comercial.v_ventas_por_proyecto WHERE proyecto_id=$1', [req.params.proyecto])).rows[0];
  if (!r) throw noEncontrado();
  res.json(r);
});

comercial.get('/:proyecto/:recurso', async (req, res) => {
  proyectoPermitido(req);
  const def = RECURSOS[req.params.recurso]; if (!def) throw noEncontrado('Recurso desconocido.');
  const [t, modulos] = def;
  await exigirModulo(req, modulos);
  if (esProp(req)) {
    const col = DEL_PROPIETARIO[req.params.recurso]; if (!col) throw prohibido();
    const r = await q(`SELECT * FROM comercial.${t} WHERE proyecto_id=$1 AND ${col}=$2`, [req.params.proyecto, req.usuario.unidad_id]);
    return res.json({ [req.params.recurso]: r.rows });
  }
  const r = await q(`SELECT * FROM comercial.${t} WHERE proyecto_id=$1`, [req.params.proyecto]);
  res.json({ [req.params.recurso]: r.rows });
});
