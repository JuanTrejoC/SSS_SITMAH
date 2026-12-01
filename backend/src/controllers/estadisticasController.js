const { obtenerEstadisticas } = require('../services/statsService');
const { ok } = require('../utils/response');

async function listar(req, res) {
  const filtroTiempo = req.query.filtroTiempo || 'todo';
  const modulo = req.query.modulo || 'todos';
  const { dia, semana, mes, anio } = req.query;
  const data = await obtenerEstadisticas(filtroTiempo, modulo, { dia, semana, mes, anio });
  ok(res, data);
}

module.exports = { listar };
