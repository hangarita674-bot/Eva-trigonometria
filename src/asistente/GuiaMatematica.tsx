/**
 * Panel de Guía Matemática dentro de las misiones formativas.
 * El estudiante elige en menús qué necesita; no hay casilla de texto libre.
 * Antes de consultar, muestra exactamente qué datos se enviarán.
 * Nunca se monta en las pruebas A y B (no existe en esas pantallas).
 */
import { useEffect, useMemo, useState } from 'react';
import { Aviso } from '../componentes/basicos';
import type { ConfigMision } from '../contenido/tipos';
import type { EstadoMision, ModalidadAyuda } from '../datos/tipos';
import { ayudaInicial } from '../datos/tipos';
import { leerNumero } from '../matematica/numeros';
import { CONCEPTOS, DIFICULTADES, type Concepto, type Dificultad, type Unidad } from '../../supabase/functions/_shared/consulta';
import { MODO } from '../config';
import { leerConfiguracionGuia, type ConfigGuia } from '../servicio/guia';
import { CONCEPTOS_POR_TEMA, construirConsulta, consultarGuia } from './guia';

type Cambiar = (f: (x: EstadoMision) => EstadoMision) => void;

export function GuiaMatematica({ M, paso, p, cambiar }: { M: ConfigMision; paso: number; p: EstadoMision; cambiar: Cambiar }) {
  const [enServidor, setEnServidor] = useState<{ tema: string; config?: ConfigGuia } | null>(null);
  const [consultando, setConsultando] = useState(false);
  const real = MODO === 'real';
  useEffect(() => {
    if (!real) return;
    let vigente = true;
    void leerConfiguracionGuia(M.id)
      .then((config) => { if (vigente) setEnServidor({ tema: M.id, config: config.get(M.id) }); })
      .catch(() => { if (vigente) setEnServidor({ tema: M.id }); });
    return () => { vigente = false; };
  }, [M.id, real]);
  const cfg = real ? enServidor?.tema === M.id ? enServidor?.config : undefined : M.asistente;
  const [abierta, setAbierta] = useState(false);
  const [dificultad, setDificultad] = useState<Dificultad>('pista');
  const [concepto, setConcepto] = useState<Concepto>(CONCEPTOS_POR_TEMA[M.id][0]);
  const [nivel, setNivel] = useState<1 | 2 | 3>(1);
  const [ejercicioId, setEjercicioId] = useState('');
  const [usarResultado, setUsarResultado] = useState(false);
  const [respuesta, setRespuesta] = useState<{ texto: string; origen: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const modalidad: ModalidadAyuda = MODO === 'real' ? 'pistas_y_guia_programada' : 'pistas_y_guia_simulada';
  const ayuda = p.ayuda ?? ayudaInicial();
  const usadas = Object.values(ayuda.consultas).reduce((s, n) => s + n, 0);

  const ejercicio = paso === 4 ? (M.ejercicios.find((e) => e.id === ejercicioId) ?? null) : null;
  const resultado = useMemo(() => {
    if (dificultad !== 'razonabilidad' || !usarResultado) return undefined;
    if (ejercicio) {
      const r = p.ejercicios[ejercicio.id];
      const n = r ? leerNumero(r.valor) : null;
      return n === null ? undefined : { valor: n, unidad: (r?.unidad ?? '') as Unidad };
    }
    const parte = M.problema?.partes[0];
    const r = parte ? p.problema.respuestas[parte.id] : undefined;
    const n = r ? leerNumero(r.valor) : null;
    return n === null ? undefined : { valor: n, unidad: (r?.unidad ?? '') as Unidad };
  }, [dificultad, usarResultado, ejercicio, p, M.problema]);

  if (!cfg?.activo) return null;
  const consulta = construirConsulta({ M: { ...M, asistente: cfg }, paso, dificultad, concepto, nivel, ejercicio, resultado });

  const registrar = (cambio: (a: typeof ayuda) => typeof ayuda) =>
    cambiar((x) => {
      const a = x.ayuda ?? ayudaInicial();
      const conModalidad = a.modalidades.includes(modalidad) ? a : { ...a, modalidades: [...a.modalidades, modalidad] };
      return { ...x, ayuda: cambio(conModalidad) };
    });

  const consultar = async () => {
    setError(null);
    setRespuesta(null);
    if (usadas >= cfg.limite) {
      setError('Llegaste al límite de consultas a la Guía en esta misión. Sigue con las pistas de la misión o pregunta a tu docente.');
      return;
    }
    setConsultando(true);
    try {
      const r = await consultarGuia(M, consulta, ejercicio);
      if (!r.ok) {
        registrar((a) => ({ ...a, bloqueadas: a.bloqueadas + 1 }));
        setError(`La Guía no está disponible: ${r.motivo}.`);
        return;
      }
      registrar((a) => {
        const niveles = [...a.niveles] as [number, number, number];
        niveles[consulta.nivelPista - 1]++;
        return { ...a, consultas: { ...a.consultas, [dificultad]: (a.consultas[dificultad] ?? 0) + 1 }, niveles };
      });
      setRespuesta({ texto: r.texto, origen: r.origen });
      if (nivel < cfg.nivelMaximo) setNivel((nivel + 1) as 1 | 2 | 3);
    } catch {
      setError('No se pudo obtener una pista. Inténtalo de nuevo.');
    } finally {
      setConsultando(false);
    }
  };

  return (
    <aside className="tarjeta guia" aria-labelledby="guia-titulo" data-guia="mision">
      <h2 id="guia-titulo">
        Guía Matemática{' '}
        <span className="insignia demo">{real ? 'Pistas programadas · gratuita' : 'Simulación programada · no es IA'}</span>
      </h2>
      {!abierta ? (
        <>
          <p className="texto-suave">
            Te hace preguntas y te da pistas por niveles, sin resolver por ti. No lee lo que escribes en tus respuestas.
          </p>
          {cfg.indicaciones && <p className="texto-suave">{cfg.indicaciones}</p>}
          <div className="acciones">
            <button type="button" className="boton secundario" onClick={() => setAbierta(true)}>
              Pedir ayuda a la Guía
            </button>
            <button
              type="button"
              className="boton discreto"
              onClick={() => registrar((a) => ({ ...a, sinGuia: a.sinGuia + 1 }))}
            >
              Continuar sin la Guía
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="rejilla-guia">
            <div className="campo">
              <label htmlFor="guia-dif">¿Qué necesitas?</label>
              <select id="guia-dif" value={dificultad} onChange={(e) => setDificultad(e.target.value as Dificultad)}>
                {Object.entries(DIFICULTADES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="campo">
              <label htmlFor="guia-con">Sobre qué idea</label>
              <select id="guia-con" value={concepto} onChange={(e) => setConcepto(e.target.value as Concepto)}>
                {CONCEPTOS_POR_TEMA[M.id].map((k) => (
                  <option key={k} value={k}>
                    {CONCEPTOS[k]}
                  </option>
                ))}
              </select>
            </div>
            {paso === 4 && (
              <div className="campo">
                <label htmlFor="guia-ej">Ejercicio</label>
                <select id="guia-ej" value={ejercicioId} onChange={(e) => setEjercicioId(e.target.value)}>
                  <option value="">En general</option>
                  {M.ejercicios.map((e, i) => (
                    <option key={e.id} value={e.id}>
                      Ejercicio {i + 1}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="campo">
              <label htmlFor="guia-niv">Nivel de pista</label>
              <select id="guia-niv" value={nivel} onChange={(e) => setNivel(Number(e.target.value) as 1 | 2 | 3)}>
                {[1, 2, 3].filter((n) => n <= cfg.nivelMaximo).map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? '1 · Una pregunta que me oriente' : n === 2 ? '2 · Qué revisar' : '3 · Un ejemplo con otros números'}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {dificultad === 'razonabilidad' && (
            <label className="opcion">
              <input type="checkbox" checked={usarResultado} onChange={(e) => setUsarResultado(e.target.checked)} />
              Incluir solo el número de mi resultado {paso === 4 ? 'en el ejercicio elegido' : 'de la parte A'} (sin mis explicaciones)
            </label>
          )}
          <details>
            <summary>{real ? 'Ver qué datos usa la Guía' : 'Ver exactamente qué se enviará'}</summary>
            <pre className="mono" data-consulta-guia style={{ whiteSpace: 'pre-wrap', fontSize: '0.8rem' }}>
              {JSON.stringify(real ? { tema: consulta.tema, nivel: consulta.nivelPista } : consulta, null, 2)}
            </pre>
            <p className="texto-suave" style={{ fontSize: '0.85rem' }}>
              {real ? 'Supabase recibe el tema y el nivel para verificar el acceso y el límite. La pista se prepara aquí con el contexto de la actividad.'
                : 'En la demostración, estos datos se usan en este navegador.'}
            </p>
          </details>
          <div className="acciones">
            <button type="button" className="boton" disabled={consultando} onClick={consultar}>
              Preguntar a la Guía
            </button>
            <button type="button" className="boton discreto" onClick={() => setAbierta(false)}>
              Cerrar la Guía
            </button>
          </div>
          <p className="texto-suave" style={{ fontSize: '0.85rem' }}>
            Consultas en esta misión: {usadas} de {cfg.limite}.
          </p>
          {error && <Aviso tipo="revisar">{error}</Aviso>}
          {respuesta && (
            <div className="aviso info" role="status" data-respuesta-guia={respuesta.origen}>
              <strong>{respuesta.origen === 'programada' ? 'Guía:' : 'Guía (simulación programada):'}</strong> {respuesta.texto}
            </div>
          )}
        </>
      )}
    </aside>
  );
}
