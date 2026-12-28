require('dotenv').config();

const express = require('express');
const compression = require('compression');
const cors = require('cors');
const helmet = require('helmet');
const errorHandler = require('./middleware/errorHandler');
const { ok } = require('./utils/response');

const authRoutes = require('./routes/authRoutes');
const catalogoRoutes = require('./routes/catalogoRoutes');
const reporteRoutes = require('./routes/reporteRoutes');
const adminRoutes = require('./routes/adminRoutes');
const evidenciaRoutes = require('./routes/evidenciaRoutes');
const inventarioRoutes = require('./routes/inventarioRoutes');
const equipoTecnologicoRoutes = require('./routes/equipoTecnologicoRoutes');
const resguardoRoutes = require('./routes/resguardoRoutes');
const { obtenerTemaPublico } = require('./controllers/configSistemaController');
const asyncHandler = require('./utils/asyncHandler');

const app = express();

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  crossOriginEmbedderPolicy: false,
  xFrameOptions: false,
  contentSecurityPolicy: false
}));
app.use(compression({ threshold: 1024 }));
const allowedOrigins = [
  'https://stm-solicitudes.tuzobus.gob.mx',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (
      allowedOrigins.includes(origin) ||
      origin.endsWith('.tuzobus.gob.mx') ||
      origin.includes('localhost') ||
      origin.includes('127.0.0.1') ||
      /^https?:\/\/(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/.test(origin)
    ) {
      return callback(null, true);
    }
    return callback(new Error('Acceso no permitido por política CORS'));
  },
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (req, res) => {
  ok(res, { message: 'SITRAC-H API funcionando' });
});

app.get('/api/config/tema', asyncHandler(obtenerTemaPublico));

app.use('/api/auth', authRoutes);
app.use('/api/catalogos', catalogoRoutes);
app.use('/api/reportes', reporteRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/evidencias', evidenciaRoutes);
app.use('/api/inventario', inventarioRoutes);
app.use('/api/inventario-tecnologico', equipoTecnologicoRoutes);
app.use('/api/resguardos', resguardoRoutes);

app.use(errorHandler);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`SITRAC-H API corriendo en http://localhost:${PORT}`);
});

module.exports = app;
