// Carga los datos iniciales. Es idempotente: se puede ejecutar varias veces.
//   npm run db:sembrar                 → todo (usuarios de demostración incluidos)
//   npm run db:sembrar -- --produccion → sin usuarios de demostración; crea el administrador de
//                                         ADMIN_EMAIL / ADMIN_PASSWORD si no existe
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { config } from '../src/config.js';
import { pool, transaccion } from '../src/db/pool.js';

const D = path.join(config.raiz, 'database/semillas/datos');
const leer = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const produccion = process.argv.includes('--produccion');

try {
  await transaccion(async db => {
    // ---------- Roles, módulos y permisos ----------
    const roles = leer(path.join(D, 'roles-y-modulos.json'));
    for (const r of roles)
      await db.query(`INSERT INTO seguridad.roles(codigo,nombre,insignia,clase_css,descripcion,elige_proyecto,solo_lectura_total) VALUES ($1,$2,$3,$4,$5,$6,$7)
        ON CONFLICT (codigo) DO UPDATE SET nombre=EXCLUDED.nombre, insignia=EXCLUDED.insignia, clase_css=EXCLUDED.clase_css, descripcion=EXCLUDED.descripcion,
        elige_proyecto=EXCLUDED.elige_proyecto, solo_lectura_total=EXCLUDED.solo_lectura_total`,
        [r.codigo, r.nombre, r.insignia, r.clase_css, r.descripcion, r.elige_proyecto, r.solo_lectura_total]);
    const vistos = new Set();
    for (const r of roles) for (const m of r.modulos) if (!vistos.has(m.modulo)) {
      vistos.add(m.modulo);
      await db.query('INSERT INTO seguridad.modulos(codigo,nombre,grupo) VALUES ($1,$2,$3) ON CONFLICT (codigo) DO UPDATE SET nombre=EXCLUDED.nombre, grupo=EXCLUDED.grupo', [m.modulo, m.etiqueta, m.grupo]);
    }
    await db.query('DELETE FROM seguridad.rol_modulos');
    for (const r of roles) for (const m of r.modulos)
      await db.query('INSERT INTO seguridad.rol_modulos(rol,modulo,grupo_menu,etiqueta,orden,acceso) VALUES ($1,$2,$3,$4,$5,$6)', [r.codigo, m.modulo, m.grupo, m.etiqueta, m.orden, m.acceso]);

    const perm = leer(path.join(D, 'permisos.json'));
    await db.query('DELETE FROM seguridad.permisos_coleccion'); await db.query('DELETE FROM seguridad.capacidades_rol');
    for (const [col, p] of Object.entries(perm.colecciones)) for (const r of roles.map(x => x.codigo))
      await db.query('INSERT INTO seguridad.permisos_coleccion VALUES ($1,$2,$3,$4)', [col, r, p.lectura.includes(r), p.escritura.includes(r)]);
    for (const [r, caps] of Object.entries(perm.capacidades)) for (const c of caps)
      await db.query('INSERT INTO seguridad.capacidades_rol VALUES ($1,$2)', [r, c]);

    // ---------- Conjuntos de datos (mismo JSON que usa el frontend en modo estático) ----------
    const desc = { sw: 'Visor Southwinds GEOHABITAT v3 + paquete southwinds-dataroom v1', poa: 'Plan Operativo Anual 2027 · línea base', geo: 'Plano georreferenciado del plan maestro (UTM 16N)' };
    for (const k of ['sw', 'poa', 'geo']) {
      const datos = leer(path.join(config.raiz, `frontend/data/${k}-data.json`));
      // En producción no se pisa una versión ya publicada desde la API (PUT /api/datos/:clave)
      await db.query(`INSERT INTO contenido.conjuntos_datos(clave,descripcion,datos,actualizado_por) VALUES ($1,$2,$3,'semilla')
        ON CONFLICT (clave) DO ${produccion ? 'NOTHING' : 'UPDATE SET datos=EXCLUDED.datos, descripcion=EXCLUDED.descripcion'}`, [k, desc[k], JSON.stringify(datos)]);
    }

    // ---------- Colecciones operativas (estado de la base compartida del prototipo) ----------
    const dirCol = path.join(D, 'colecciones');
    for (const f of fs.readdirSync(dirCol).filter(f => f.endsWith('.json'))) {
      const col = f.replace('.json', '');
      for (const d of leer(path.join(dirCol, f)))
        await db.query(`INSERT INTO operacion.${col}(id,datos,actualizado_por) VALUES ($1,$2,'semilla') ON CONFLICT (id) DO NOTHING`, [d.id, d.datos]);
    }

    // ---------- Desarrollos comerciales (datos ficticios idénticos a seed() del frontend) ----------
    const C = leer(path.join(D, 'comercial-demo.json'));
    const hayComercial = (await db.query('SELECT count(*)::int n FROM comercial.proyectos')).rows[0].n > 0;
    if (produccion && hayComercial) { console.log('· datos comerciales existentes: no se tocan'); }
    else {
    // DELETE (no TRUNCATE … CASCADE, que vaciaría también seguridad.usuarios por la unidad del propietario).
    // La FK usuarios→unidades es diferida: se valida al final de la transacción, cuando las unidades ya volvieron.
    await db.query('DELETE FROM comercial.proyectos'); // en cascada: unidades, reservas, cargos, visitas, obras, agua, energía, MRV
    for (const t of ['canales_venta', 'servicios_condominio', 'parametros']) await db.query(`DELETE FROM comercial.${t}`);
    for (const [k, c] of Object.entries(C.canales)) await db.query('INSERT INTO comercial.canales_venta VALUES ($1,$2,$3,$4)', [k, c.n, c.tipo, c.com]);
    for (const [n, p] of C.servicios) await db.query('INSERT INTO comercial.servicios_condominio VALUES ($1,$2)', [n, p]);
    const par = { tarifa_kwh: [C.tarifas.kwh, 'US$ por kWh'], tarifa_m3: [C.tarifas.m3, 'US$ por m³'], gestion_alquiler: [C.tarifas.gestion, 'Comisión de gestión del pool (fracción del neto)'], limpieza_reserva: [C.tarifas.limpieza, 'US$ de limpieza por reserva'] };
    for (const [k, [v, d]] of Object.entries(par)) await db.query('INSERT INTO comercial.parametros VALUES ($1,$2,$3)', [k, v, d]);
    for (const p of C.proyectos) {
      const X = C.datos[p.id];
      await db.query('INSERT INTO comercial.proyectos VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)', [p.id, p.nombre, p.lugar, p.m2, p.seed, p.fv, p.bess, p.hab, p.cmin, p.cmax, X.dias]);
      for (const u of X.units) await db.query('INSERT INTO comercial.unidades VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)',
        [p.id, u.id, u.mz, u.n, u.tipo, u.modelo, u.sup, u.precio, !!u.esq, u.estado, u.owner || null, u.modo || null, u.pag || 0, !!u.pool, u.adr ?? null, u.vendedor || null, u.kwh || 0, u.m3 || 0]);
      for (const b of X.bookings) await db.query('INSERT INTO comercial.reservas_alquiler VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)', [p.id, b.id, b.unit, b.ini, b.fin, b.canal, b.noches, b.tarifa, b.huesped]);
      for (const c of X.cargos) await db.query('INSERT INTO comercial.cargos VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [p.id, c.id, c.unit, c.owner, c.con, c.monto, c.est, c.medio]);
      for (const v of X.visitas) await db.query('INSERT INTO comercial.visitas VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', [p.id, v.id, v.nombre, v.correo, v.fecha, v.hora, v.unit, v.vendedor, v.canal, v.estado]);
      for (const o of X.obras) await db.query('INSERT INTO comercial.obras VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)', [p.id, o.id, o.n, o.monto, o.ct, o.fis, o.fin, o.et, o.inf || null, o.gar || null, o.u, o.docs, o.coord]);
      for (const a of X.agua) await db.query('INSERT INTO comercial.plantas_agua VALUES ($1,$2,$3,$4,$5,$6,$7)', [p.id, a.n, a.cap, a.sec, a.rec, JSON.stringify(a.prod), JSON.stringify(a.cond)]);
      for (const z of X.presion) await db.query('INSERT INTO comercial.zonas_presion VALUES ($1,$2,$3,$4,$5)', [p.id, z.z, z.p, z.lo, z.hi]);
      for (const t of X.tanques) await db.query('INSERT INTO comercial.tanques VALUES ($1,$2,$3,$4)', [p.id, t.n, t.v, t.cap]);
      for (const [i, m] of X.demanda.entries()) await db.query('INSERT INTO comercial.demanda_agua VALUES ($1,$2,$3)', [p.id, i + 1, m]);
      for (let h = 0; h < 24; h++) await db.query('INSERT INTO comercial.energia_horaria VALUES ($1,$2,$3,$4,$5,$6,$7)', [p.id, h, X.gen[h], X.load[h], X.soc[h], X.imp[h], X.exp[h]]);
      for (const m of X.mrv) await db.query('INSERT INTO comercial.mrv_fuentes VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)', [p.id, m.id, m.c, m.f, m.dato, m.u, m.fe, m.feu, m.pe || 0, m.met, m.et]);
      for (const l of X.mrvLog) await db.query('INSERT INTO comercial.mrv_bitacora(proyecto_id,fecha,fuente,detalle,responsable) VALUES ($1,$2,$3,$4,$5)', [p.id, l.f, l.s, l.d, l.r]);
    }
    console.log('✔ datos comerciales de demostración');
    // Avisos de ejemplo para la app de residentes (se borraron en cascada con los proyectos)
    if (!produccion) {
      const avisos = [
        ['sart', 'servicio', 'Mantenimiento de la planta de agua OI-2', 'El jueves de 9:00 a 13:00 la presión puede bajar en las manzanas 4 a 6. La planta OI-1 sigue en servicio.', '3 days'],
        ['sart', 'clima', 'Temporada de huracanes: plan de preparación', 'Revise el plan de preparación del desarrollo y confirme sus datos de contacto con la administración. Le avisaremos por esta app ante cualquier alerta.', '6 days'],
        ['sart', 'general', 'Bienvenida a la app de residentes', 'Desde aquí puede ver su estado de cuenta, declarar pagos con su comprobante, pedir servicios y recibir los avisos del desarrollo.', '10 days']
      ];
      for (const [p, tipo, titulo, cuerpo, hace] of avisos)
        await db.query(`INSERT INTO residente.avisos(proyecto_id,tipo,titulo,cuerpo,publicado_por,publicado_en) VALUES ($1,$2,$3,$4,'semilla', now() - $5::interval)`, [p, tipo, titulo, cuerpo, hace]);
      console.log(`✔ ${avisos.length} avisos de ejemplo para la app de residentes`);
    }
    }

    // ---------- Usuarios ----------
    if (!produccion) {
      const us = leer(path.join(D, 'usuarios-demo.json'));
      for (const [i, u] of us.entries())
        await db.query(`INSERT INTO seguridad.usuarios(email,hash_contrasena,nombre,cargo,rol,iniciales,color,proyecto_id,unidad_id,orden_acceso)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
          ON CONFLICT (email) DO UPDATE SET hash_contrasena=EXCLUDED.hash_contrasena, nombre=EXCLUDED.nombre, cargo=EXCLUDED.cargo, rol=EXCLUDED.rol,
            iniciales=EXCLUDED.iniciales, color=EXCLUDED.color, proyecto_id=EXCLUDED.proyecto_id, unidad_id=EXCLUDED.unidad_id, orden_acceso=EXCLUDED.orden_acceso,
            activo=true, intentos_fallidos=0, bloqueado_hasta=NULL`,
          [u.email, await bcrypt.hash(u.pass, 12), u.nombre, u.cargo, u.rol, u.ini, u.color, u.proyecto_id || null, u.unidad_id || null, i + 1]);
      console.log(`✔ ${us.length} usuarios de demostración`);
    } else {
      // Administrador inicial: se crea una sola vez (si ya existe, NO se cambia su contraseña).
      const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase(), pass = process.env.ADMIN_PASSWORD || '';
      const hayAdmin = (await db.query("SELECT count(*)::int n FROM seguridad.usuarios WHERE rol='admin' AND activo")).rows[0].n > 0;
      if (!email || !pass) {
        if (!hayAdmin) throw new Error('No hay ningún Administrador general: defina ADMIN_EMAIL y ADMIN_PASSWORD (12+ caracteres, letras y números) y vuelva a desplegar.');
        console.log('· administrador existente: sin cambios');
      } else {
        if (pass.length < 12 || !/[A-Za-z]/.test(pass) || !/\d/.test(pass)) throw new Error('ADMIN_PASSWORD debe tener 12 caracteres o más y combinar letras y números.');
        const nombre = (process.env.ADMIN_NOMBRE || 'Administrador').trim();
        const r = await db.query(`INSERT INTO seguridad.usuarios(email,hash_contrasena,nombre,cargo,rol,iniciales,color,orden_acceso,mostrar_en_acceso)
          VALUES ($1,$2,$3,'Administrador general','admin',$4,'#002E6D',1,false) ON CONFLICT (email) DO NOTHING RETURNING id`,
          [email, await bcrypt.hash(pass, 12), nombre, nombre.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()]);
        console.log(r.rowCount ? `✔ administrador de producción creado: ${email}` : `· administrador ${email} ya existía: sin cambios`);
      }
    }
  });
  console.log('Semilla aplicada.');
} catch (e) {
  console.error('✖ Semilla: ' + e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
