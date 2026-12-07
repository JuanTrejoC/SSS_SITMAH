import { memo, useEffect, useId, useState } from 'react';

function sanitizeId(raw) {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '');
}

const ESTRELLAS_DESPEGUE = [
  { id: 'td-1', x: -10, y: 54, size: 14, color: '#fde047', delay: '0s',     dur: '0.78s', dy: '14px' },
  { id: 'td-2', x: -26, y: 44, size: 11, color: '#ffffff', delay: '-0.18s', dur: '0.88s', dy: '9px' },
  { id: 'td-3', x: -20, y: 66, size: 12, color: '#fef08a', delay: '-0.38s', dur: '0.72s', dy: '20px' },
  { id: 'td-4', x: -38, y: 56, size: 10, color: '#f5d67b', delay: '-0.56s', dur: '0.92s', dy: '12px' },
  { id: 'td-5', x: -32, y: 36, size: 9,  color: '#ffffff', delay: '-0.28s', dur: '0.84s', dy: '16px' },
  { id: 'td-6', x: -6,  y: 62, size: 11, color: '#fde047', delay: '-0.48s', dur: '0.68s', dy: '22px' },
  { id: 'td-7', x: -46, y: 48, size: 8,  color: '#fef08a', delay: '-0.64s', dur: '0.95s', dy: '10px' },
];

/**
 * Animación fluida estilo "Pit Stop" de Santa Claus en su trineo:
 * 1. Cae descompuesto desde arriba de la página con humo y rebote al aterrizar.
 * 2. Santa salta de la cabina y sube el trineo en un gato hidráulico rojo.
 * 3. Pit 1 (frente): se agacha y usa una pistola de impacto neumática con chispas.
 * 4. Corre a toda velocidad hacia la parte trasera del trineo (piernas animadas + polvo).
 * 5. Pit 2 (atrás): ajusta el propulsor trasero con un martillo dorado y chispas.
 * 6. Regresa corriendo al frente, aplica aceite/polvo mágico dorado, baja el gato
 *    y el humo desaparece con destello de "¡listo!".
 * 7. Salta de vuelta a la cabina, enciende estela mágica y despega hacia el cielo.
 */
const TrineoSantaAnimado = memo(function TrineoSantaAnimado({
  duracionSegundos = 20,
  pausaSegundos = 60,
} = {}) {
  const reactId = useId();
  const uid = sanitizeId(reactId);
  const [activo, setActivo] = useState(true);
  const [ciclo, setCiclo] = useState(0);

  useEffect(() => {
    const esperaMs = (activo ? duracionSegundos : pausaSegundos) * 1000;
    const timer = window.setTimeout(() => {
      if (activo) {
        setActivo(false);
      } else {
        setCiclo((prev) => prev + 1);
        setActivo(true);
      }
    }, esperaMs);

    return () => window.clearTimeout(timer);
  }, [activo, duracionSegundos, pausaSegundos]);

  if (!activo) {
    return null;
  }

  return (
    <div
      key={ciclo}
      className="deco-trineo__escenario"
      style={{ '--trineo-duracion': `${duracionSegundos}s` }}
      aria-hidden="true"
    >
      <div className="deco-trineo__escena">
        {/* Polvo/nieve del aterrizaje brusco sobre el borde del banner */}
        <svg className="deco-trineo__polvo" viewBox="0 0 180 42" aria-hidden="true">
          <g fill="#f8fafc" opacity="0.9">
            <circle cx="26" cy="32" r="8" />
            <circle cx="44" cy="26" r="11" />
            <circle cx="64" cy="33" r="7" />
            <circle cx="116" cy="32" r="8" />
            <circle cx="136" cy="25" r="11" />
            <circle cx="154" cy="33" r="7" />
          </g>
        </svg>

        {/* Gato hidráulico rojo estilo pit stop que levanta el trineo */}
        <svg className="deco-trineo__gato" viewBox="0 0 64 34" aria-hidden="true">
          <g className="deco-trineo__gato-brazo">
            <line x1="18" y1="24" x2="36" y2="11" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
            <rect x="28" y="7" width="18" height="4.5" rx="2" fill="#facc15" stroke="#92400e" strokeWidth="0.9" />
          </g>
          {/* Base roja con rueditas del gato */}
          <path d="M10 24 L46 24 L52 29 L8 29 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1" />
          <circle cx="15" cy="30" r="3" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
          <circle cx="45" cy="30" r="3" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
          <line x1="48" y1="25" x2="60" y2="16" stroke="#e2e8f0" strokeWidth="2.4" strokeLinecap="round" />
        </svg>

        {/* Polvo rápido de los sprints de Santa */}
        <svg className="deco-trineo__sprint-polvo" viewBox="0 0 70 28" aria-hidden="true">
          <g fill="#f1f5f9" opacity="0.82">
            <circle cx="14" cy="20" r="6" />
            <circle cx="28" cy="17" r="7.5" />
            <circle cx="44" cy="20" r="5.5" />
            <line x1="4" y1="12" x2="26" y2="12" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
            <line x1="10" y1="24" x2="34" y2="24" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
          </g>
        </svg>

        {/* Destello dorado de "¡Trineo reparado!" */}
        <div className="deco-trineo__listo">
          <svg viewBox="0 0 52 52" className="deco-trineo__listo-svg" aria-hidden="true">
            <circle cx="26" cy="26" r="18" fill="#fde047" opacity="0.32" />
            <path
              d="M26 4 L30 22 L48 26 L30 30 L26 48 L22 30 L4 26 L22 22 Z"
              fill="#fef08a"
            />
            <circle cx="40" cy="11" r="2.8" fill="#ffffff" />
            <circle cx="12" cy="40" r="2.4" fill="#fde047" />
            <circle cx="42" cy="38" r="1.9" fill="#ffffff" />
          </svg>
        </div>

        {/* Trineo móvil (cae -> sube al gato -> vibra en pits -> baja -> despega) */}
        <div className="deco-trineo__movil">
          {/* Humo gris de avería */}
          <div className="deco-trineo__humo-grupo">
            <span className="deco-trineo__humo deco-trineo__humo--1" />
            <span className="deco-trineo__humo deco-trineo__humo--2" />
            <span className="deco-trineo__humo deco-trineo__humo--3" />
          </div>

          {/* Llama/impulso dorado trasero + estela mágica al despegar */}
          <div className="deco-trineo__estela-magica">
            <span className="deco-trineo__turbo" />
            {ESTRELLAS_DESPEGUE.map((est) => (
              <span
                key={est.id}
                className="deco-trineo__estrella"
                style={{
                  left: `${est.x}px`,
                  top: `${est.y}px`,
                  animationDuration: est.dur,
                  animationDelay: est.delay,
                  '--trineo-dy': est.dy,
                }}
              >
                <svg width={est.size} height={est.size} viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    d="M12 1 L14.6 9.4 L23 12 L14.6 14.6 L12 23 L9.4 14.6 L1 12 L9.4 9.4 Z"
                    fill={est.color}
                  />
                </svg>
              </span>
            ))}
          </div>

          {/* SVG del Trineo + Santa a bordo */}
          <svg viewBox="0 0 136 82" className="deco-trineo__svg" aria-hidden="true">
            <defs>
              <linearGradient id={`trineo-rojo-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ef4444" />
                <stop offset="55%" stopColor="#b91c1c" />
                <stop offset="100%" stopColor="#7f1d1d" />
              </linearGradient>
              <linearGradient id={`trineo-oro-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="48%" stopColor="#d4a04a" />
                <stop offset="100%" stopColor="#92400e" />
              </linearGradient>
              <linearGradient id={`costal-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#d97706" />
                <stop offset="65%" stopColor="#92400e" />
                <stop offset="100%" stopColor="#5c2807" />
              </linearGradient>
              <radialGradient id={`faro-trineo-${uid}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="40%" stopColor="#fde047" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Costal de regalos en la parte trasera */}
            <g>
              <ellipse cx="38" cy="40" rx="18" ry="15" fill={`url(#costal-${uid})`} />
              <path d="M27 29 Q35 20 45 27" fill="#b45309" stroke="#78350f" strokeWidth="1.2" />
              <rect x="26" y="21" width="11" height="10" rx="1.5" fill="#16a34a" transform="rotate(-12 31 26)" />
              <rect x="30" y="21" width="2.4" height="10" fill="#fde047" transform="rotate(-12 31 26)" />
              <rect x="37" y="19" width="10" height="10" rx="1.5" fill="#2563eb" transform="rotate(10 42 24)" />
              <rect x="41" y="19" width="2.2" height="10" fill="#f8fafc" transform="rotate(10 42 24)" />
              <path d="M25 32 Q38 36 52 31" fill="none" stroke="#fde047" strokeWidth="1.8" strokeLinecap="round" />
            </g>

            {/* Santa Claus sentado a bordo (visible durante caída y despegue) */}
            <g className="deco-trineo__santa-abordo">
              <path d="M56 50 C56 34, 82 34, 84 50 Z" fill={`url(#trineo-rojo-${uid})`} />
              <ellipse cx="70" cy="36" rx="10" ry="3.6" fill="#ffffff" />
              <circle cx="71" cy="27" r="8.2" fill="#fed7aa" />
              <circle cx="74.5" cy="27.5" r="1.7" fill="#fb7185" opacity="0.7" />
              <circle cx="74.5" cy="24.5" r="1.2" fill="#1e293b" />
              <path
                d="M64 28 C64 38, 79 39, 80 28 C77 30, 74 30, 72 29 C70 30, 67 30, 64 28 Z"
                fill="#ffffff"
              />
              <ellipse cx="74" cy="28.5" rx="3.4" ry="1.5" fill="#f8fafc" />
              <circle cx="76.5" cy="26.5" r="1.6" fill="#f87171" />
              <path d="M62 22 C63 11, 76 9, 81 19 Z" fill="#dc2626" />
              <path d="M63 17 C57 17, 54 20, 54 23" fill="none" stroke="#dc2626" strokeWidth="4.2" strokeLinecap="round" />
              <circle cx="53.5" cy="23.5" r="3.2" fill="#ffffff" />
              <rect x="61.5" y="19.5" width="19.5" height="4.2" rx="2.1" fill="#ffffff" />
              <path d="M77 40 L90 35" stroke="#dc2626" strokeWidth="4.8" strokeLinecap="round" />
              <circle cx="91.5" cy="34.5" r="2.8" fill="#1e293b" />
            </g>

            {/* Carrocería del trineo */}
            <path
              d="M16 36 C18 55, 28 63, 46 63 L98 63 C112 63, 118 52, 112 43 C106 38, 96 42, 92 48 L60 48 C54 48, 50 42, 46 37 C36 34, 24 33, 16 36 Z"
              fill={`url(#trineo-rojo-${uid})`}
              stroke="#7f1d1d"
              strokeWidth="1.2"
            />
            <path
              d="M17 37 C26 35, 36 36, 46 39 C51 44, 54 49, 60 49 L92 49 C96 43, 105 40, 111 44"
              fill="none"
              stroke={`url(#trineo-oro-${uid})`}
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M36 55 Q66 59 98 54"
              fill="none"
              stroke="#fde047"
              strokeWidth="1.8"
              strokeLinecap="round"
              opacity="0.88"
            />

            {/* Propulsor mágico trasero (donde martilla Santa en Pit 2) */}
            <rect x="13" y="48" width="9" height="9" rx="2.5" fill="#475569" stroke="#cbd5e1" strokeWidth="1" />
            <circle cx="15" cy="52.5" r="2" fill="#fde047" opacity="0.85" />

            {/* Soportes y patines dorados */}
            <line x1="34" y1="62" x2="31" y2="73" stroke={`url(#trineo-oro-${uid})`} strokeWidth="3" strokeLinecap="round" />
            <line x1="66" y1="62" x2="66" y2="73" stroke={`url(#trineo-oro-${uid})`} strokeWidth="3" strokeLinecap="round" />
            <line x1="96" y1="62" x2="98" y2="73" stroke={`url(#trineo-oro-${uid})`} strokeWidth="3" strokeLinecap="round" />
            <path
              d="M14 74 L112 74 C123 74, 129 66, 124 58 C121 54, 115 56, 116 61"
              fill="none"
              stroke={`url(#trineo-oro-${uid})`}
              strokeWidth="4.2"
              strokeLinecap="round"
            />

            {/* Farol mágico delantero */}
            <circle cx="115" cy="46" r="11" fill={`url(#faro-trineo-${uid})`} className="deco-trineo__faro-luz" />
            <circle cx="114" cy="46" r="3.2" fill="#fef08a" stroke="#92400e" strokeWidth="1" />
          </svg>
        </div>

        {/* Chispas Pit 1 (pistola de impacto neumática en el frente) */}
        <svg className="deco-trineo__chispas-frente" viewBox="0 0 44 44" aria-hidden="true">
          <g stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round">
            <line x1="22" y1="22" x2="8"  y2="11" />
            <line x1="22" y1="22" x2="34" y2="9" />
            <line x1="22" y1="22" x2="6"  y2="27" />
          </g>
          <g stroke="#fde047" strokeWidth="2.2" strokeLinecap="round">
            <line x1="22" y1="22" x2="33" y2="33" />
            <line x1="22" y1="22" x2="14" y2="36" />
          </g>
          <circle cx="22" cy="22" r="4.5" fill="#ffffff" />
          <circle cx="10" cy="12" r="2.2" fill="#fde047" />
          <circle cx="33" cy="10" r="2.2" fill="#7dd3fc" />
        </svg>

        {/* Chispas Pit 2 (martillo en el propulsor trasero) */}
        <svg className="deco-trineo__chispas-atras" viewBox="0 0 44 44" aria-hidden="true">
          <g stroke="#fb923c" strokeWidth="2.4" strokeLinecap="round">
            <line x1="22" y1="22" x2="9"  y2="10" />
            <line x1="22" y1="22" x2="35" y2="12" />
            <line x1="22" y1="22" x2="34" y2="32" />
          </g>
          <g stroke="#fde047" strokeWidth="2.2" strokeLinecap="round">
            <line x1="22" y1="22" x2="11" y2="33" />
            <line x1="22" y1="22" x2="22" y2="6" />
          </g>
          <circle cx="22" cy="22" r="4.5" fill="#ffffff" />
          <circle cx="34" cy="13" r="2.2" fill="#fde047" />
        </svg>

        {/* Gotas/polvo mágico dorado de la aceitera en Pit 3 */}
        <svg className="deco-trineo__spray-magico" viewBox="0 0 44 38" aria-hidden="true">
          <g fill="#fde047">
            <circle cx="30" cy="20" r="2.6" />
            <circle cx="22" cy="15" r="3.2" fill="#ffffff" />
            <circle cx="14" cy="21" r="2.8" />
            <circle cx="18" cy="27" r="2.2" fill="#fef08a" />
            <path d="M9 12 L10.5 16.5 L15 18 L10.5 19.5 L9 24 L7.5 19.5 L3 18 L7.5 16.5 Z" fill="#fef08a" />
          </g>
        </svg>

        {/* Santa Claus mecánico articulado (corre frente <-> atrás con 3 herramientas de pit stop) */}
        <div className="deco-trineo__santa-mecanico">
          <svg viewBox="0 0 74 86" className="deco-trineo__santa-svg" aria-hidden="true">
            <defs>
              <linearGradient id={`mec-rojo-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ef4444" />
                <stop offset="100%" stopColor="#991b1b" />
              </linearGradient>
              <linearGradient id={`metal-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="55%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
              <linearGradient id={`oro-herr-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="60%" stopColor="#eab308" />
                <stop offset="100%" stopColor="#92400e" />
              </linearGradient>
            </defs>

            {/* Piernas articuladas para correr estilo Pit Stop */}
            <g className="deco-trineo__pierna-izq">
              <rect x="33" y="61" width="7.5" height="14" rx="2.5" fill="#b91c1c" />
              <rect x="30.5" y="72" width="10.5" height="7.5" rx="3" fill="#1e293b" />
            </g>
            <g className="deco-trineo__pierna-der">
              <rect x="43.5" y="61" width="7.5" height="14" rx="2.5" fill="#991b1b" />
              <rect x="42" y="72" width="10.5" height="7.5" rx="3" fill="#0f172a" />
            </g>

            {/* Torso articulado (se agacha, vibra, se inclina al correr y rebota) */}
            <g className="deco-trineo__torso">
              {/* Brazo trasero de equilibrio */}
              <path d="M48 45 L58 51" stroke="#991b1b" strokeWidth="5.4" strokeLinecap="round" />
              <circle cx="59" cy="51.5" r="3.2" fill="#ffffff" />

              {/* Abrigo gordito de Santa */}
              <ellipse cx="42" cy="51" rx="15.5" ry="15" fill={`url(#mec-rojo-${uid})`} />
              <rect x="27.5" y="61" width="29" height="4.8" rx="2.4" fill="#ffffff" />
              {/* Cinturón negro y hebilla dorada */}
              <rect x="27" y="52" width="30" height="4.8" rx="1.6" fill="#0f172a" />
              <rect x="38" y="51.2" width="7.2" height="6.4" rx="1.2" fill="none" stroke="#fde047" strokeWidth="1.9" />

              {/* Cabeza articulada (mira al trabajo y asiente) */}
              <g className="deco-trineo__cabeza">
                <circle cx="41" cy="27" r="10.5" fill="#fed7aa" />
                <circle cx="36" cy="24.8" r="1.5" fill="#1e293b" />
                <circle cx="36.5" cy="28.5" r="2.2" fill="#fb7185" opacity="0.68" />
                {/* Barba esponjosa */}
                <path
                  d="M30.5 28 C30.5 40.5, 50 41.5, 50.5 29 C46.5 31.8, 42 31.8, 39.8 30.2 C37 31.8, 33 31.8, 30.5 28 Z"
                  fill="#ffffff"
                />
                <ellipse cx="36.5" cy="29.6" rx="4.2" ry="1.8" fill="#f8fafc" />
                <circle cx="33.5" cy="27.2" r="2" fill="#f87171" />

                {/* Gorro navideño con pompón dinámico */}
                <path d="M30.5 20 C32 8, 48 6.5, 52.5 18 Z" fill="#dc2626" />
                <g className="deco-trineo__gorro-cola">
                  <path d="M49.5 14.5 C56.5 14.5, 60 19, 60 23.5" fill="none" stroke="#dc2626" strokeWidth="4.8" strokeLinecap="round" />
                  <circle cx="60.5" cy="24.5" r="3.8" fill="#ffffff" />
                </g>
                <rect x="29.5" y="17.5" width="24" height="5" rx="2.5" fill="#ffffff" />
              </g>

              {/* Brazo de trabajo articulado con 3 herramientas intercambiables */}
              <g className="deco-trineo__brazo">
                <path d="M36 45 L20 43" stroke="#dc2626" strokeWidth="6" strokeLinecap="round" />
                <circle cx="19" cy="43" r="3.6" fill="#ffffff" />

                {/* Herramienta 1: Pistola de impacto neumática estilo F1 (Pit 1 frente) */}
                <g className="deco-trineo__herramienta deco-trineo__herramienta--pistola" transform="translate(17 43)">
                  <rect x="-15" y="-5.5" width="15" height="7" rx="2" fill="#0284c7" stroke="#0c4a6e" strokeWidth="0.8" />
                  <rect x="-21" y="-3.8" width="6.5" height="3.6" rx="1" fill={`url(#metal-${uid})`} />
                  <rect x="-5" y="1" width="5" height="7" rx="1.5" fill="#1e293b" />
                  <circle cx="-10" cy="-2" r="1.4" fill="#fde047" />
                </g>

                {/* Herramienta 2: Martillo dorado (Pit 2 atrás) */}
                <g className="deco-trineo__herramienta deco-trineo__herramienta--martillo" transform="translate(17 43) rotate(-18)">
                  <rect x="-17" y="-1.8" width="17" height="3.6" rx="1.4" fill="#b45309" stroke="#78350f" strokeWidth="0.6" />
                  <rect x="-21" y="-7.5" width="7.5" height="14.5" rx="2" fill={`url(#oro-herr-${uid})`} stroke="#78350f" strokeWidth="0.7" />
                </g>

                {/* Herramienta 3: Aceitera / Polvo mágico dorado (Pit 3 frente) */}
                <g className="deco-trineo__herramienta deco-trineo__herramienta--aceitera" transform="translate(17 43)">
                  <ellipse cx="-6" cy="0" rx="6.5" ry="5.5" fill={`url(#oro-herr-${uid})`} stroke="#92400e" strokeWidth="0.8" />
                  <path d="M-12 -1 L-21 -5" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />
                  <circle cx="-21.5" cy="-5.2" r="1.6" fill="#ffffff" />
                </g>
              </g>
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
});

export default TrineoSantaAnimado;
