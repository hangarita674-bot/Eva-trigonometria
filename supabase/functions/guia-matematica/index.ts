// Supabase Edge Function (Deno) · Guía Matemática
// Despliegue: supabase functions deploy guia-matematica
// Secretos (nunca en el repositorio ni en el navegador):
//   supabase secrets set ANTHROPIC_API_KEY=...   GUIA_MODELO=claude-haiku-5-5
// La clave del proveedor solo existe aquí, en el servidor.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { manejar, type Dependencias } from '../_shared/manejador.ts';
import type { ConfigGuia, Tema } from '../_shared/consulta.ts';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICIO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!; // solo en el servidor, para el registro agregado
const CLAVE_IA = Deno.env.get('ANTHROPIC_API_KEY') ?? '';
const MODELO = Deno.env.get('GUIA_MODELO') ?? 'claude-haiku-5-5';
const ORIGENES = (Deno.env.get('GUIA_ORIGENES') ?? 'https://hangarita674-bot.github.io').split(',');

const admin = createClient(URL_SB, SERVICIO, { db: { schema: 'eva' } });

function dependencias(): Dependencias {
  return {
    async usuario(token) {
      const { data } = await admin.auth.getUser(token);
      return data.user ? { id: data.user.id } : null;
    },
    async autorizar(token, tema, limite) {
      // Con el token del estudiante: las reglas de fila deciden.
      const comoUsuario = createClient(URL_SB, ANON, { global: { headers: { Authorization: `Bearer ${token}` } }, db: { schema: 'eva' } });
      const { data, error } = await comoUsuario.rpc('autorizar_guia', { p_tema: tema, p_limite: limite });
      if (error) return 'no_participante';
      return data as 'ok' | 'no_participante' | 'en_prueba' | 'limite';
    },
    async config(tema: Tema) {
      const { data } = await admin.from('guia_config').select('*').eq('tema', tema).maybeSingle();
      return data ? ({ activo: data.activo, nivelMaximo: data.nivel_maximo, limite: data.limite, indicaciones: data.indicaciones } as ConfigGuia) : null;
    },
    async registrarUso(u) {
      await admin.from('guia_uso').insert({ tema: u.tema, dificultad: u.dificultad, nivel: u.nivel, resultado: u.resultado, milisegundos: u.ms });
    },
    async llamarProveedor({ sistema, usuario }) {
      if (!CLAVE_IA) throw new Error('sin_clave');
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': CLAVE_IA, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: MODELO, max_tokens: 400, system: sistema, messages: [{ role: 'user', content: usuario }] }),
      });
      if (!r.ok) throw new Error(`proveedor ${r.status}`);
      const j = await r.json();
      return (j.content ?? []).map((b: { text?: string }) => b.text ?? '').join('');
    },
  };
}

Deno.serve(async (req) => {
  const origen = req.headers.get('origin') ?? '';
  const cors = {
    'Access-Control-Allow-Origin': ORIGENES.includes(origen) ? origen : ORIGENES[0],
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: cors });
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '') || null;
  const cuerpo = await req.json().catch(() => null);
  const r = await manejar(dependencias(), token, cuerpo);
  return new Response(JSON.stringify(r.cuerpo), { status: r.estado, headers: { ...cors, 'content-type': 'application/json' } });
});
