import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mensajeDe } from '../../src/api/cliente';
import { useSesion } from '../../src/sesion';
import { etiqueta, texto, titulo, useTema } from '../../src/tema';
import { Boton, Campo, Texto } from '../../src/ui';

const LOGO = require('../../assets/logo-blanco.png');

/** Ingreso del propietario. Mismas reglas que la web: 5 intentos fallidos bloquean la cuenta 15 minutos. */
export default function Ingresar() {
  const c = useTema();
  const { ingresar } = useSesion();
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async () => {
    setError(null);
    if (!email.trim() || !clave) {
      setError('Ingrese su correo y su contraseña.');
      return;
    }
    setEnviando(true);
    try {
      await ingresar(email, clave);
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.rail }}>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', padding: 24, gap: 24 }} keyboardShouldPersistTaps="handled">
            <View style={{ gap: 10, paddingTop: 24 }}>
              <Image source={LOGO} style={{ width: 220, height: 45 }} resizeMode="contain" accessibilityLabel="Southwinds" />
              <Text style={[etiqueta(), { color: '#E5B04A' }]}>App de residentes · Paraíso Escondido</Text>
              <Text style={[titulo(34), { color: '#FFFFFF', marginTop: 12 }]}>Su casa en Southwinds, en su bolsillo</Text>
              <Text style={[texto(15), { color: '#C9D6EA', lineHeight: 22 }]}>
                Estado de cuenta, pagos con comprobante, servicios para su casa y los avisos del desarrollo.
              </Text>
            </View>

            <View style={{ backgroundColor: c.bg, borderRadius: 20, padding: 20, gap: 14 }}>
              <Text style={[titulo(24), { color: c.ink }]}>Ingresar</Text>
              <Campo etiqueta="Correo electrónico" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address"
                textContentType="username" placeholder="nombre@correo.com" returnKeyType="next" />
              <Campo etiqueta="Contraseña" value={clave} onChangeText={setClave} secureTextEntry autoComplete="password" textContentType="password"
                returnKeyType="go" onSubmitEditing={enviar} />
              {error && (
                <View accessibilityLiveRegion="polite" style={{ backgroundColor: c.esquema === 'dark' ? '#3A1512' : '#FBEAE8', borderRadius: 10, padding: 12 }}>
                  <Text style={[texto(14, 600), { color: c.bad }]}>{error}</Text>
                </View>
              )}
              <Boton titulo="Ingresar" onPress={enviar} cargando={enviando} />
              <Texto tenue tam={12}>
                ¿Olvidó su contraseña? Pida a la administración del desarrollo que la restablezca. La app es para propietarios; el equipo de Southwinds
                ingresa desde la plataforma web.
              </Texto>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}
