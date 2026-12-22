import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { fechaLarga, usd } from './formato';

/** Recibo en PDF generado en el teléfono (los datos vienen de la API) para guardarlo o compartirlo. */
export interface DatosRecibo {
  titulo: string;
  numero: string;
  filas: [string, string][];
  total: string;
  nota?: string;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

function html(d: DatosRecibo) {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><style>
  body{font-family:Helvetica,Arial,sans-serif;color:#14213A;margin:40px}
  .marca{color:#002E6D;font-family:Georgia,serif;font-size:28px;margin:0}
  .sub{color:#9C6A12;font-size:11px;letter-spacing:2px;text-transform:uppercase;margin:4px 0 28px}
  h1{font-family:Georgia,serif;font-weight:normal;font-size:22px;margin:0 0 4px}
  .num{color:#566178;font-size:13px;margin-bottom:22px}
  table{width:100%;border-collapse:collapse;font-size:14px}
  td{padding:9px 0;border-bottom:1px solid #DDD8CC}td:last-child{text-align:right;font-weight:600}
  .total td{border-bottom:2px solid #002E6D;font-size:16px;font-weight:700}
  .nota{color:#566178;font-size:11px;margin-top:28px;line-height:1.5}
  </style></head><body>
  <p class="marca">SouthWinds</p><p class="sub">Plataforma Atlas Ocoro · Paraíso Escondido</p>
  <h1>${esc(d.titulo)}</h1><div class="num">N.º ${esc(d.numero)}</div>
  <table>${d.filas.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}
  <tr class="total"><td>Total pagado</td><td>${esc(d.total)}</td></tr></table>
  <p class="nota">${esc(d.nota ?? 'Recibo emitido por la administración del desarrollo a partir del pago registrado en la plataforma Atlas Ocoro.')}</p>
  </body></html>`;
}

export async function compartirRecibo(d: DatosRecibo) {
  if (Platform.OS === 'web') {
    await Print.printAsync({ html: html(d) });
    return;
  }
  const { uri } = await Print.printToFileAsync({ html: html(d) });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: d.titulo, UTI: 'com.adobe.pdf' });
  else await Print.printAsync({ uri });
}

export const filaMonto = (k: string, n: number): [string, string] => [k, usd(n)];
export const filaFecha = (k: string, s: string): [string, string] => [k, fechaLarga(s)];
