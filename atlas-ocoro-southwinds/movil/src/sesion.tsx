import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ErrorApi, sesionToken } from './api/cliente';
import { api } from './api/residente';
import type { Usuario } from './api/tipos';
import { bajaPush, registrarPush } from './push';

interface EstadoSesion {
  listo: boolean;
  usuario: Usuario | null;
  ingresar: (email: string, password: string) => Promise<void>;
  salir: () => Promise<void>;
}

const Ctx = createContext<EstadoSesion | null>(null);

/**
 * Sesión del propietario. La app es solo para el perfil Propietario («prop»): el servidor rechaza otros perfiles
 * al ingresar con dispositivo «movil», y aquí se vuelve a comprobar al restaurar la sesión guardada.
 */
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [listo, setListo] = useState(false);
  const [usuario, setUsuario] = useState<Usuario | null>(null);

  const cerrarLocal = useCallback(async () => {
    await sesionToken.borrar();
    setUsuario(null);
    qc.clear();
  }, [qc]);

  useEffect(() => {
    sesionToken.alExpirar(() => void cerrarLocal());
    (async () => {
      try {
        if (await sesionToken.cargar()) {
          const yo = await api.auth.yo();
          if (yo.usuario.rol !== 'prop' || !yo.unidad_id) await cerrarLocal();
          else {
            setUsuario(yo.usuario);
            void registrarPush();
          }
        }
      } catch (e) {
        // Sin conexión: se conserva el token y se reintenta al volver a abrir la app
        if (e instanceof ErrorApi && e.estado !== 0) await cerrarLocal();
      } finally {
        setListo(true);
      }
    })();
  }, [cerrarLocal]);

  const valor = useMemo<EstadoSesion>(() => ({
    listo,
    usuario,
    ingresar: async (email, password) => {
      const r = await api.auth.ingresar(email.trim().toLowerCase(), password);
      await sesionToken.guardar(r.token);
      setUsuario(r.usuario);
      void registrarPush();
    },
    salir: async () => {
      await bajaPush();
      await api.auth.salir().catch(() => undefined);
      await cerrarLocal();
    },
  }), [listo, usuario, cerrarLocal]);

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useSesion() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSesion fuera de ProveedorSesion');
  return v;
}
