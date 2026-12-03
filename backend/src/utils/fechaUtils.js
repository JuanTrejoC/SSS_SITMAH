/**
 * Parsea una fecha/hora de resolución enviada por el cliente.
 * - Si ya trae zona horaria (Z o ±HH:MM), se respeta tal cual.
 * - Si viene sin zona horaria ("YYYY-MM-DD HH:mm:ss", "YYYY-MM-DDTHH:mm:ss" o "YYYY-MM-DD"),
 *   se interpreta en hora local de Hidalgo / Centro de México (UTC-06:00) para evitar
 *   desfases de 6 horas cuando el servidor Linux corre en UTC.
 */
function parsearFechaMexico(valor) {
  if (!valor) return null;
  if (valor instanceof Date) return isNaN(valor.getTime()) ? null : valor;
  const s = String(valor).trim();
  if (!s) return null;
  if (/([zZ]|[+-]\d{2}:?\d{2})$/.test(s)) {
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }
  const isoMatch = s.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}(?::\d{2})?))?$/);
  if (isoMatch) {
    const fecha = isoMatch[1];
    let hora = isoMatch[2] || '12:00:00';
    if (hora.length === 5) hora = `${hora}:00`;
    const d = new Date(`${fecha}T${hora}-06:00`);
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

module.exports = { parsearFechaMexico };
