/**
 * Página de presentación para el director de tesis y evaluadores.
 * Pública, sin acceso y sin datos: describe el prototipo y su estado real.
 */
import { Link } from 'react-router-dom';
import { useContenido } from '../contenido/ContenidoContext';
import { DESCRIPCION_ESTADO, ETIQUETA_ESTADO } from '../contenido/estado';
import { PASOS_MISION } from '../datos/tipos';
import { VERSION_EVA } from '../config';

const HERRAMIENTA: Record<string, string> = {
  pitagoras: 'Teorema de Pitágoras',
  senos: 'Ley de senos',
  cosenos: 'Ley de cosenos',
  heron: 'Fórmula de Herón (herramienta geométrica complementaria)',
  integradora: 'Elegir y justificar la herramienta en cada situación',
};

const IMPLEMENTADO: [string, string][] = [
  ['Cinco misiones con la ruta de 9 pasos (situación → reflexión y transferencia), con 5 ejercicios progresivos por misión', 'Implementado. Pitágoras probada con estudiantes ficticios en Chrome; las otras cuatro en versión preliminar, con recorrido completo probado de forma automática y pendientes de revisión docente.'],
  ['Guía Matemática (asistente pedagógico)', 'Modo demostración: respuestas programadas, rotuladas como simulación. La conexión con un proveedor de IA está preparada en un servicio de servidor separado y desactivada: recibe solo consultas estructuradas, sin texto del estudiante ni códigos. No aparece en las pruebas A y B.'],
  ['Revisión formativa de resultados numéricos (tolerancias, unidades y diagnóstico de errores frecuentes, sin revelar el resultado)', 'Implementado y probado con pruebas automáticas para las cinco misiones.'],
  ['Construcciones GeoGebra (Pitágoras, senos, cosenos, Herón)', 'Creadas y verificadas dentro de GeoGebra 5.4. Cada una tiene un explorador propio de respaldo si GeoGebra no carga.'],
  ['Videos de YouTube', 'Configurados para Pitágoras, ley de senos y Herón (canal Matemáticas profe Alex), pendientes de revisión docente. Ley de cosenos usa por ahora la explicación en texto.'],
  ['Guardado cifrado en el navegador, reanudación por partes, respaldo para cambiar de computador', 'Implementado y probado.'],
  ['Panel docente y editor de actividades con versiones y registro de cambios entre ciclos', 'Implementado y probado en modo demostración.'],
  ['Pretest A, postest B y rúbrica de 4 dimensiones (48 puntos)', 'Pantallas, habilitación docente, guardado, entrega, calificación manual con historial y exportación implementadas. Los enunciados oficiales no están en esta versión pública: solo se cargarán en el servidor protegido (diseñado y probado localmente, aún no creado). Aquí se prueban con problemas ficticios.'],
  ['Servidor protegido (Supabase)', 'Diseñado y probado con PostgreSQL local y datos ficticios (reglas de acceso por fila). Pendiente: crear el proyecto, la pantalla de inicio de sesión contra el servidor y la verificación en el colegio.'],
  ['Foto del cuaderno', 'Preparada y desactivada.'],
];

export function Presentacion() {
  const { publicadas } = useContenido();
  const misiones = publicadas?.misiones ?? [];
  return (
    <main className="estrecho presentacion" id="contenido">
      <div className="tarjeta portada">
        <span className="insignia demo">Prototipo funcional en desarrollo · versión {VERSION_EVA.split(' ')[0]}</span>
        <h1>Entorno virtual de aprendizaje para resolver problemas de trigonometría aplicada</h1>
        <p>
          Investigación basada en diseño con adultos de jornada nocturna · Colegio Aulas Colombianas San Luis (IED), Bogotá ·
          Doctorado en Educación, UTEL.
        </p>
        <p className="texto-suave">
          Esta página presenta un <strong>prototipo funcional en desarrollo</strong>. La intervención con estudiantes todavía no se ha
          realizado: todo lo que se ve aquí funciona con datos ficticios, en el navegador de quien lo prueba, y nada se envía a
          ningún servidor.
        </p>
        <div className="acciones">
          <Link className="boton" to="/acceso">
            Probar como estudiante (demostración)
          </Link>
          <Link className="boton secundario" to="/docente">
            Ver el panel docente
          </Link>
        </div>
      </div>

      <section className="tarjeta">
        <h2>Objetivo educativo</h2>
        <p>
          Que estudiantes adultos de jornada nocturna resuelvan problemas contextualizados con triángulos —distancias, alturas y
          superficies— <strong>comprendiendo</strong> la situación, <strong>representándola</strong>, eligiendo un{' '}
          <strong>procedimiento</strong> pertinente y <strong>comprobando</strong> el resultado. Estas cuatro dimensiones son las
          mismas de la rúbrica del estudio. El entorno no busca rapidez: retroalimenta el razonamiento y permite retomar el trabajo
          en sesiones cortas.
        </p>
      </section>

      <section className="tarjeta">
        <h2>Las cinco misiones</h2>
        <p className="texto-suave">
          Ciclo 1 de diseño: misiones 1 y 2. Ciclo 2: misiones 3, 4 y 5. El estado de cada misión se toma de la configuración
          publicada.
        </p>
        <div className="desplazable">
          <table className="datos">
            <thead>
              <tr>
                <th>Misión</th>
                <th>Herramienta</th>
                <th>Situación</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {misiones.map((m) => (
                <tr key={m.id}>
                  <td>
                    {m.numero}. {m.titulo}
                    <br />
                    <small className="texto-suave">
                      Ciclo {m.ciclo} · Classroom: {m.moduloClassroom}
                    </small>
                  </td>
                  <td>{HERRAMIENTA[m.id]}</td>
                  <td>{m.situacion.titulo}</td>
                  <td>
                    <span className={`insignia ${m.estadoDesarrollo === 'probada' ? 'ok' : m.estadoDesarrollo === 'preliminar' ? '' : 'gris'}`}>
                      {ETIQUETA_ESTADO[m.estadoDesarrollo]}
                    </span>
                    <br />
                    <small className="texto-suave">{m.notaEstado || DESCRIPCION_ESTADO[m.estadoDesarrollo]}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="tarjeta">
        <h2>Secuencia de aprendizaje</h2>
        <p>Cada misión sigue la misma ruta de nueve pasos, agrupados en tres partes de 15 a 25 minutos que se pueden retomar:</p>
        <ol>
          <li>
            <strong>La situación y una primera idea</strong> (15–20 min): {PASOS_MISION.slice(0, 3).join(', ')}. Se identifica la
            incógnita y los datos (incluido uno que sobra), se hace una predicción y se ve un video corto o su explicación en texto,
            con una pregunta antes y preguntas de comprensión después.
          </li>
          <li>
            <strong>Explorar y practicar</strong> (20–25 min): {PASOS_MISION.slice(3, 5).join(', ')}. Se manipula la construcción
            GeoGebra, se registran mediciones, se contrasta la predicción con una simulación y se resuelven cinco ejercicios de
            dificultad creciente con diagnóstico de errores frecuentes.
          </li>
          <li>
            <strong>Resolver, justificar y comprobar</strong> (20–25 min): {PASOS_MISION.slice(5).join(', ')}. Se representa el
            reto, se resuelve por partes con pistas graduadas opcionales, se interpreta el resultado, se justifica la elección del
            procedimiento, se comprueba por otro camino, se reflexiona y se transfiere a una situación nueva.
          </li>
        </ol>
        <p className="texto-suave">
          Las pistas y la retroalimentación nunca muestran el resultado. Las respuestas abiertas no se califican automáticamente:
          las revisa el docente con la rúbrica.
        </p>
      </section>

      <section className="tarjeta">
        <h2>Cómo se articulan Classroom, GeoGebra y la plataforma</h2>
        <ul>
          <li>
            <strong>Google Classroom</strong> organiza el curso: anuncios, calendario y un enlace por actividad. Cada enlace abre
            directamente la misión correspondiente y la plataforma ofrece siempre «Volver a Classroom».
          </li>
          <li>
            <strong>La plataforma</strong> es el espacio de las misiones: guía la ruta, guarda el avance y registra el proceso
            (intentos, pistas usadas, tiempos por parte).
          </li>
          <li>
            <strong>GeoGebra</strong> está incrustado en el paso de exploración. Si no carga (conexión, teléfono pequeño), la
            plataforma ofrece un explorador propio con las mismas relaciones.
          </li>
          <li>
            <strong>YouTube</strong> aporta videos cortos configurables por el docente; siempre hay una explicación en texto como
            alternativa.
          </li>
        </ul>
      </section>

      <section className="tarjeta">
        <h2>Qué está implementado y qué está en desarrollo</h2>
        <div className="desplazable">
          <table className="datos">
            <tbody>
              {IMPLEMENTADO.map(([que, estado]) => (
                <tr key={que}>
                  <th scope="row" style={{ background: 'none', fontWeight: 600 }}>
                    {que}
                  </th>
                  <td>{estado}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="tarjeta">
        <h2>Cómo se registrarán las evidencias cuando se valide la seguridad</h2>
        <p>En esta versión pública no se registran evidencias reales. Cuando se valide la seguridad, el registro funcionará así:</p>
        <ol>
          <li>
            Cada estudiante tendrá un código de investigación seudónimo y una credencial individual aparte; el código por sí solo no
            permite entrar. No se piden nombres, documentos ni fechas de nacimiento.
          </li>
          <li>
            Las respuestas se guardan cifradas en el navegador: una copia con la clave del estudiante (para retomar) y otra con la
            clave pública del investigador.
          </li>
          <li>
            El envío a un servidor solo se activará después de revisar permisos, autenticación, control de acceso, cifrado y
            manejo de errores. Hasta entonces, la evidencia se recoge con archivos de respaldo cifrados.
          </li>
          <li>
            El docente-investigador abre las evidencias con su clave privada, que nunca está en el código de la plataforma, y las
            valora con la rúbrica de 4 dimensiones.
          </li>
          <li>
            El pretest A y el postest B se aplicarán por separado, sin videos, GeoGebra ni pistas, en un espacio con acceso
            protegido.
          </li>
        </ol>
      </section>

      <p className="texto-suave" style={{ textAlign: 'center', fontSize: '0.85rem' }}>
        <Link to="/">Inicio</Link> · Versión {VERSION_EVA}
      </p>
    </main>
  );
}
