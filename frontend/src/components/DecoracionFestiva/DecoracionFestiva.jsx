import { memo } from 'react';
import { resolverFestividadActiva } from './festividades';
import { TEMAS_FESTIVOS } from './temas';
import VehiculoFestivo from './VehiculoFestivo';
import './DecoracionFestiva.css';

/**
 * Contenedor genérico de decoraciones de temporada (overlay flotante 0px en flujo).
 *
 * - Para desactivar en toda la app: poner `FESTIVIDAD_ACTIVA = null` en `./festividades.js`.
 * - Para activar automáticamente por calendario: poner `FESTIVIDAD_ACTIVA = 'auto'`.
 * - Para previsualizar un tema específico: pasar prop `festividad="navidad"`.
 */
const DecoracionFestiva = memo(function DecoracionFestiva({ festividad, conUsuario = false } = {}) {
  const festividadId = resolverFestividadActiva(festividad);
  const tema = festividadId ? TEMAS_FESTIVOS[festividadId] : null;

  if (!tema) {
    return null;
  }

  const { AlaLateral, EsquinaLateral, ColgantesCentrales, escenaAnimada, vehiculo } = tema;
  const EscenaComponente = escenaAnimada?.Componente || null;

  return (
    <div
      className={`deco-festiva deco-festiva--${tema.id}${conUsuario ? ' deco-festiva--auth' : ''}`}
      aria-hidden="true"
      data-festividad={tema.id}
    >
      {EsquinaLateral && (
        <>
          <div className="deco-festiva__esquina deco-festiva__esquina--izq">
            <EsquinaLateral lado="izq" />
          </div>
          <div className="deco-festiva__esquina deco-festiva__esquina--der">
            <EsquinaLateral lado="der" />
          </div>
        </>
      )}

      {AlaLateral && (
        <>
          <div className="deco-festiva__ala deco-festiva__ala--izq">
            <AlaLateral lado="izq" />
          </div>
          <div className="deco-festiva__ala deco-festiva__ala--der">
            <AlaLateral lado="der" />
          </div>
        </>
      )}

      {ColgantesCentrales && (
        <div className="deco-festiva__centro">
          <ColgantesCentrales />
        </div>
      )}

      {EscenaComponente && (
        <EscenaComponente
          duracionSegundos={escenaAnimada.duracionSegundos}
          pausaSegundos={escenaAnimada.pausaSegundos}
        />
      )}

      {!EscenaComponente && vehiculo && <VehiculoFestivo {...vehiculo} />}
    </div>
  );
});

export default DecoracionFestiva;
