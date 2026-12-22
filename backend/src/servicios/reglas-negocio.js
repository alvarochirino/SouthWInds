// Validaciones de negocio del lado del servidor. Replican las reglas que la interfaz ya aplica
// (para que nadie pueda saltarlas llamando a la API directamente).
import { reglaNegocio, invalido } from './errores.js';

const num = v => (typeof v === 'number' && Number.isFinite(v));

export const REGLAS = {
  imagenes(doc, id) {
    if (!Array.isArray(doc.items)) throw invalido('La ficha de imágenes debe tener «items».');
    if (doc.items.length > 8) throw reglaNegocio('El espacio ya tiene 8 imágenes.');
    if (`${doc.proj}__${doc.slot}` !== id) throw invalido('El id debe ser «proyecto__espacio».');
  },
  evidencias(doc) {
    if (doc.estado && !['Cargada', 'Verificada', 'Observada'].includes(doc.estado)) throw invalido('Estado de evidencia no válido.');
    if (doc.sha && !/^[0-9a-f]{64}$/.test(doc.sha)) throw invalido('Huella SHA-256 no válida.');
  },
  poa_partidas(doc) {
    if (doc.avance != null && (!num(doc.avance) || doc.avance < 0 || doc.avance > 100)) throw reglaNegocio('El avance debe estar entre 0 y 100.');
    if (doc.total != null && (!num(doc.total) || doc.total < 0)) throw reglaNegocio('El total no puede ser negativo.');
  },
  async poa_mov(doc, id, db) {
    if (!['comp', 'gasto', 'pago'].includes(doc.tipo)) throw invalido('Tipo de movimiento no válido (comp, gasto o pago).');
    if (!num(doc.monto) || doc.monto <= 0) throw reglaNegocio('Ingrese un monto mayor que cero.');
    const p = (await db.query('SELECT total FROM operacion.poa_partidas WHERE id=$1', [doc.partida])).rows[0];
    if (!p) throw reglaNegocio(`La partida ${doc.partida} no existe en la base.`);
    const e = (await db.query(`SELECT COALESCE(sum(monto) FILTER (WHERE tipo='comp'),0) comp, COALESCE(sum(monto) FILTER (WHERE tipo='gasto'),0) gasto,
      COALESCE(sum(monto) FILTER (WHERE tipo='pago'),0) pago FROM operacion.poa_mov WHERE partida=$1 AND id<>$2`, [doc.partida, id])).rows[0];
    if (doc.tipo === 'comp' && e.comp + doc.monto > p.total * 1.0001)
      throw reglaNegocio('El compromiso supera el presupuesto de la partida. Se requiere una reformulación aprobada.');
    if (doc.tipo === 'pago' && e.pago + doc.monto > e.gasto + 0.01)
      throw reglaNegocio('El pago supera el gasto ejecutado registrado. Registre primero el gasto.');
  }
};
