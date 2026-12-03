import { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { BandaModo } from './componentes/basicos';
import { RutaPrueba } from './evaluacion/PruebaEstudiante';
import { PanelDocente } from './docente/PanelDocente';
import { Presentacion } from './presentacion/Presentacion';
import { Acceso, Bienvenida, MarcoEstudiante, RutaMision, Tablero } from './estudiante/Pantallas';
import { EsperarContenido, ProveedorContenido, useContenido } from './contenido/ContenidoContext';
import { ProveedorSesion, useSesionGlobal } from './estudiante/SesionContext';
import { aplicarActualizacion, suscribirActualizacion } from './pwa';

function AvisoActualizacion() {
  const [hay, setHay] = useState(false);
  const { pathname } = useLocation();
  const { sesion } = useSesionGlobal();
  useEffect(() => suscribirActualizacion(setHay), []);
  // No interrumpir durante una actividad.
  const enActividad = /^\/(mision|prueba)\//.test(pathname);
  if (!hay || enActividad) return null;
  return (
    <div className="aviso info" role="status" style={{ margin: 0, borderRadius: 0, textAlign: 'center' }}>
      Hay una versión nueva de la plataforma. Tu trabajo está guardado y no se perderá.{' '}
      <button
        type="button"
        className="boton pequeno"
        onClick={async () => {
          if (sesion) await sesion.guardarAhora();
          await aplicarActualizacion();
        }}
      >
        Actualizar ahora
      </button>
    </div>
  );
}

function AvisoVistaPrevia() {
  const { vistaPrevia, activarVistaPrevia } = useContenido();
  if (!vistaPrevia) return null;
  return (
    <div className="aviso revisar" role="status" style={{ margin: 0, borderRadius: 0, textAlign: 'center' }}>
      Vista previa de un borrador de actividades guardado solo en este equipo. Los estudiantes ven la versión publicada.{' '}
      <button type="button" className="boton pequeno secundario" onClick={() => activarVistaPrevia(false)}>
        Salir de la vista previa
      </button>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <ProveedorContenido>
      <ProveedorSesion>
        <a className="saltar" href="#contenido">
          Saltar al contenido
        </a>
        <BandaModo />
        <AvisoActualizacion />
        <AvisoVistaPrevia />
        <EsperarContenido>
        <Routes>
          <Route path="/" element={<Bienvenida />} />
          <Route path="/acceso" element={<Acceso />} />
          <Route path="/presentacion" element={<Presentacion />} />
          <Route element={<MarcoEstudiante />}>
            <Route path="/estudiante" element={<Tablero />} />
            <Route path="/mision/:id" element={<RutaMision />} />
            <Route path="/prueba/:id" element={<RutaPrueba />} />
          </Route>
          <Route path="/estudiante/pitagoras" element={<Navigate to="/mision/pitagoras" replace />} />
          <Route path="/estudiante/familiarizacion" element={<Navigate to="/mision/familiarizacion" replace />} />
          <Route path="/docente" element={<PanelDocente />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </EsperarContenido>
      </ProveedorSesion>
      </ProveedorContenido>
    </HashRouter>
  );
}
