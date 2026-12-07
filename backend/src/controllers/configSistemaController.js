const fs = require('fs');
const path = require('path');
const { ok, fail } = require('../utils/response');

const uploadsDir = path.join(__dirname, '../../uploads');
const configPath = path.join(uploadsDir, 'config-sistema.json');

let cacheTema = null;

function leerConfigDesdeDisco() {
  try {
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf8');
      const parsed = JSON.parse(raw);
      return { escalaGrises: Boolean(parsed?.escalaGrises) };
    }
  } catch (err) {
    console.warn('No se pudo leer config-sistema.json, usando valores por defecto:', err.message);
  }
  return { escalaGrises: false };
}

function obtenerEstadoTema() {
  if (!cacheTema) {
    cacheTema = leerConfigDesdeDisco();
  }
  return cacheTema;
}

function guardarEstadoTema(escalaGrises) {
  const nuevoEstado = { escalaGrises: Boolean(escalaGrises) };
  try {
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    fs.writeFileSync(configPath, JSON.stringify(nuevoEstado, null, 2), 'utf8');
  } catch (err) {
    console.error('Error al guardar config-sistema.json:', err);
    throw err;
  }
  cacheTema = nuevoEstado;
  return nuevoEstado;
}

async function obtenerTemaPublico(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  ok(res, obtenerEstadoTema());
}

async function actualizarTemaAdmin(req, res) {
  const { escalaGrises } = req.body || {};
  if (typeof escalaGrises !== 'boolean') {
    return fail(res, 'El campo escalaGrises debe ser booleano', 400);
  }
  const actualizado = guardarEstadoTema(escalaGrises);
  ok(res, actualizado);
}

module.exports = {
  obtenerTemaPublico,
  actualizarTemaAdmin
};
