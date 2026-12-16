const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const asyncHandler = require('../utils/asyncHandler');
const {
  login,
  renovar,
  obtenerPerfil,
  actualizarPerfil,
  cambiarPassword,
  subirFotoPerfil,
  eliminarFotoPerfil,
  obtenerFotoPerfil,
} = require('../controllers/authController');
const { loginLimiter } = require('../middleware/rateLimit');
const authAdminOrInfra = require('../middleware/authAdminOrInfra');

const perfilesDir = path.join(__dirname, '../../uploads/perfiles');
fs.mkdirSync(perfilesDir, { recursive: true });

const MIME_EXT = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storageAvatar = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, perfilesDir),
  filename: (req, file, cb) => {
    const ext = MIME_EXT[file.mimetype] || path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const userId = req.usuario?.id || 'u';
    cb(null, `perfil-${userId}-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  },
});

const uploadAvatar = multer({
  storage: storageAvatar,
  fileFilter: (_req, file, cb) => {
    if (MIME_EXT[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten imágenes JPG, PNG o WebP'));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

const router = express.Router();

router.post('/login', loginLimiter, asyncHandler(login));
router.post('/renovar', authAdminOrInfra, asyncHandler(renovar));

router.get('/perfil', authAdminOrInfra, asyncHandler(obtenerPerfil));
router.put('/perfil', authAdminOrInfra, asyncHandler(actualizarPerfil));
router.put('/perfil/password', authAdminOrInfra, asyncHandler(cambiarPassword));
router.post('/perfil/foto', authAdminOrInfra, uploadAvatar.single('foto'), asyncHandler(subirFotoPerfil));
router.delete('/perfil/foto', authAdminOrInfra, asyncHandler(eliminarFotoPerfil));
router.get('/perfil/foto/:archivo', authAdminOrInfra, asyncHandler(obtenerFotoPerfil));

module.exports = router;
