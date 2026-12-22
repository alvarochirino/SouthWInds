// Errores de la API con código estable (la interfaz decide por «codigo», no por el texto).
export class ErrorApi extends Error {
  constructor(estado, codigo, mensaje) { super(mensaje); this.estado = estado; this.codigo = codigo; }
}
export const noAutenticado = (m = 'Inicie sesión.') => new ErrorApi(401, 'upstream_auth', m);
export const prohibido = (m = 'Su perfil no tiene permiso para esta acción.') => new ErrorApi(403, 'not_granted', m);
export const noEncontrado = (m = 'No encontrado.') => new ErrorApi(404, 'not_found', m);
export const invalido = (m) => new ErrorApi(400, 'invalid_request', m);
export const conflicto = (m) => new ErrorApi(409, 'conflicto', m);
export const reglaNegocio = (m) => new ErrorApi(422, 'regla_negocio', m);
export const demasiados = (m = 'Demasiados intentos. Espere unos minutos.') => new ErrorApi(429, 'rate_limited', m);

// Traduce errores de PostgreSQL a respuestas comprensibles (en vez de un 500 genérico)
export function desdePostgres(e) {
  switch (e?.code) {
    case '23505': return conflicto(e.constraint?.includes('email') ? 'Ya existe un usuario con ese correo.' : 'El registro ya existe.');
    case '23503': return invalido('Referencia inválida: ' + (e.detail || 'el dato relacionado no existe.'));
    case '23514': return invalido('Valor no permitido' + (e.constraint ? ` (${e.constraint}).` : '.'));
    case '22P02': case '22007': case '22008': return invalido('Formato de dato inválido.');
    case 'P0001': return reglaNegocio(e.message);
    default: return null;
  }
}
