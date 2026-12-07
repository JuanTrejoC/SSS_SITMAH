import {
  AlaNavidad,
  EsquinaNavidad,
} from './TemaNavidad';
import TrineoSantaAnimado from '../TrineoSantaAnimado';

/**
 * Registro de temas festivos disponibles.
 *
 * Para agregar una nueva festividad (ej. 14 de febrero, Día de Muertos, Fiestas Patrias):
 * 1. Crea `TemaSanValentin.jsx` o `TemaDiaMuertos.jsx` exportando sus componentes SVG
 *    (`AlaLateral`, `ColgantesCentrales`, `Accesorio`, `ParticulaEstela`).
 * 2. Registra el tema aquí con la misma estructura que `navidad`.
 * 3. Actívalo en `src/config/festividades.js` (cambiando `FESTIVIDAD_ACTIVA` o habilitándolo en modo `'auto'`).
 */
export const TEMAS_FESTIVOS = {
  navidad: {
    id: 'navidad',
    nombre: 'Temporada Navideña',
    AlaLateral: AlaNavidad,
    EsquinaLateral: EsquinaNavidad,
    ColgantesCentrales: null,
    escenaAnimada: {
      Componente: TrineoSantaAnimado,
      duracionSegundos: 20,
      pausaSegundos: 60,
    },
  },
};
