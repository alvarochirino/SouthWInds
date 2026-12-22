import { useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { mensajeDe } from '../../src/api/cliente';
import { api } from '../../src/api/residente';
import { texto, useTema } from '../../src/tema';
import { Boton, Campo, Pantalla, Texto, useMensaje } from '../../src/ui';

/** Mismas reglas que la web (backend/src/rutas/auth.js): 10+ caracteres, letras y números; cierra las demás sesiones. */
const reglaContrasena = (s: string) =>
  s.length < 10 ? 'Debe tener al menos 10 caracteres.' : !/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(s) || !/\d/.test(s) ? 'Debe combinar letras y números.' : null;

export default function CambiarContrasena() {
  const c = useTema();
  const router = useRouter();
  const mostrar = useMensaje();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const guardar = async () => {
    const r = reglaContrasena(nueva);
    if (!actual) return setError('Escriba su contraseña actual.');
    if (r) return setError(r);
    if (nueva !== repetida) return setError('La nueva contraseña no coincide con la repetida.');
    setError(null);
    setEnviando(true);
    try {
      await api.auth.cambiarContrasena(actual, nueva);
      mostrar('Contraseña actualizada. Se cerraron sus otras sesiones.');
      router.back();
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Pantalla volver antetitulo="Su cuenta" titulo="Cambiar contraseña">
      <Campo etiqueta="Contraseña actual" value={actual} onChangeText={setActual} secureTextEntry autoComplete="current-password" textContentType="password" />
      <Campo etiqueta="Nueva contraseña" value={nueva} onChangeText={setNueva} secureTextEntry autoComplete="new-password" textContentType="newPassword"
        ayuda="Mínimo 10 caracteres, combinando letras y números." />
      <Campo etiqueta="Repita la nueva contraseña" value={repetida} onChangeText={setRepetida} secureTextEntry autoComplete="new-password" textContentType="newPassword"
        onSubmitEditing={guardar} />
      {error && <Text style={[texto(14, 600), { color: c.bad }]}>{error}</Text>}
      <Boton titulo="Guardar contraseña" cargando={enviando} onPress={guardar} />
      <Texto tenue tam={12}>Al cambiarla se cierran las sesiones abiertas en otros equipos; este teléfono sigue conectado.</Texto>
    </Pantalla>
  );
}
