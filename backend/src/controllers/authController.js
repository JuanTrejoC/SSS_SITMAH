const path = require('path');
const fs = require('fs');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const prisma = require('../config/db');
const { ok, fail } = require('../utils/response');
const { formatearNombrePorApellido } = require('../utils/formatoNombre');

const perfilesDir = path.join(__dirname, '../../uploads/perfiles');
fs.mkdirSync(perfilesDir, { recursive: true });

let columnaFotoVerificada = false;
async function asegurarColumnaFotoPerfil() {
  if (columnaFotoVerificada) return;
  try {
    await prisma.$executeRawUnsafe(
      'ALTER TABLE usuario ADD COLUMN IF NOT EXISTS foto_perfil VARCHAR(255) NULL'
    );
    columnaFotoVerificada = true;
  } catch (err) {
    // Si MySQL antiguo no soporta IF NOT EXISTS o la columna ya existe, ignorar error de duplicado
    if (String(err?.message || '').toLowerCase().includes('duplicate column')) {
      columnaFotoVerificada = true;
    } else {
      console.warn('Aviso verificando columna foto_perfil en usuario:', err?.message || err);
    }
  }
}

function borrarFotoDisco(nombreArchivo) {
  if (!nombreArchivo) return;
  const ruta = path.join(perfilesDir, path.basename(nombreArchivo));
  fs.promises.unlink(ruta).catch(() => {});
}

// Lee y actualiza foto_perfil por SQL parametrizado para funcionar de inmediato
// incluso si Prisma Client aún no se regeneró tras el despliegue.
async function leerFotoPerfilDb(userId) {
  await asegurarColumnaFotoPerfil();
  try {
    const filas = await prisma.$queryRawUnsafe(
      'SELECT foto_perfil AS fotoPerfil FROM usuario WHERE id = ? LIMIT 1',
      Number(userId)
    );
    return filas?.[0]?.fotoPerfil || null;
  } catch (err) {
    console.warn('Aviso leyendo foto_perfil:', err?.message || err);
    return null;
  }
}

async function guardarFotoPerfilDb(userId, nombreArchivo) {
  await asegurarColumnaFotoPerfil();
  await prisma.$executeRawUnsafe(
    'UPDATE usuario SET foto_perfil = ? WHERE id = ?',
    nombreArchivo || null,
    Number(userId)
  );
}

function serializarUsuario(usuario, fotoPerfil = null) {
  return {
    id: usuario.id,
    username: usuario.username,
    nombre: usuario.nombre ? formatearNombrePorApellido(usuario.nombre) : usuario.nombre,
    email: usuario.email,
    rol: usuario.rol,
    fotoPerfil: fotoPerfil ?? usuario.fotoPerfil ?? null,
    createdAt: usuario.createdAt || null,
  };
}

const loginSchema = z.object({
  username: z.string().min(1, 'Usuario requerido'),
  password: z.string().min(1, 'Contraseña requerida'),
});

const perfilSchema = z.object({
  nombre: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(100, 'Máximo 100 caracteres'),
  email: z.string().trim().email('Ingresa un correo electrónico válido').max(100, 'Máximo 100 caracteres'),
});

const passwordSchema = z.object({
  passwordActual: z.string().min(1, 'Ingresa tu contraseña actual'),
  passwordNueva: z.string().min(6, 'La nueva contraseña debe tener al menos 6 caracteres').max(100),
});

async function login(req, res) {
  await asegurarColumnaFotoPerfil();
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return fail(res, parsed.error);
  }

  const { username, password } = parsed.data;
  const usernameTrim = (username || '').trim();

  const usuario = await prisma.usuario.findFirst({
    where: {
      OR: [
        { username: usernameTrim },
        { email: usernameTrim }
      ]
    },
    select: {
      id: true,
      username: true,
      email: true,
      passwordHash: true,
      nombre: true,
      rol: true,
      createdAt: true,
    }
  });
  if (!usuario) {
    return fail(res, 'Usuario o contraseña incorrectos', 401);
  }

  const valido = await bcrypt.compare(password, usuario.passwordHash);
  if (!valido) {
    return fail(res, 'Usuario o contraseña incorrectos', 401);
  }

  const fotoPerfil = await leerFotoPerfilDb(usuario.id);

  const token = jwt.sign(
    { id: usuario.id, username: usuario.username, rol: usuario.rol },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '12h' }
  );

  ok(res, {
    token,
    usuario: serializarUsuario(usuario, fotoPerfil),
  });
}

async function renovar(req, res) {
  await asegurarColumnaFotoPerfil();
  const usuarioToken = req.usuario;
  if (!usuarioToken?.id) {
    return fail(res, 'No autorizado', 401);
  }

  const usuario = await prisma.usuario.findUnique({
    where: { id: usuarioToken.id },
    select: {
      id: true,
      username: true,
      nombre: true,
      email: true,
      rol: true,
      createdAt: true,
    },
  });

  if (!usuario) {
    return fail(res, 'Usuario no encontrado', 401);
  }

  const fotoPerfil = await leerFotoPerfilDb(usuario.id);

  const token = jwt.sign(
    { id: usuario.id, username: usuario.username, rol: usuario.rol },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '12h' }
  );

  ok(res, {
    token,
    usuario: serializarUsuario(usuario, fotoPerfil),
  });
}

async function obtenerPerfil(req, res) {
  await asegurarColumnaFotoPerfil();
  const usuario = await prisma.usuario.findUnique({
    where: { id: Number(req.usuario.id) },
    select: {
      id: true,
      username: true,
      nombre: true,
      email: true,
      rol: true,
      createdAt: true,
    },
  });

  if (!usuario) {
    return fail(res, 'Usuario no encontrado', 404);
  }

  const fotoPerfil = await leerFotoPerfilDb(usuario.id);
  ok(res, serializarUsuario(usuario, fotoPerfil));
}

async function actualizarPerfil(req, res) {
  await asegurarColumnaFotoPerfil();
  const parsed = perfilSchema.safeParse(req.body);
  if (!parsed.success) {
    const primerError = parsed.error.issues?.[0]?.message || 'Datos inválidos';
    return fail(res, primerError, 400);
  }

  const userId = Number(req.usuario.id);
  const { nombre, email } = parsed.data;
  const emailNorm = email.toLowerCase();

  const existente = await prisma.usuario.findFirst({
    where: {
      email: emailNorm,
      id: { not: userId },
    },
    select: { id: true },
  });

  if (existente) {
    return fail(res, 'Ese correo electrónico ya está registrado en otra cuenta', 409);
  }

  const nombreNormalizado = formatearNombrePorApellido(nombre);

  const actualizado = await prisma.usuario.update({
    where: { id: userId },
    data: {
      nombre: nombreNormalizado,
      email: emailNorm,
    },
    select: {
      id: true,
      username: true,
      nombre: true,
      email: true,
      rol: true,
      createdAt: true,
    },
  });

  const fotoPerfil = await leerFotoPerfilDb(userId);
  ok(res, serializarUsuario(actualizado, fotoPerfil));
}

async function cambiarPassword(req, res) {
  const parsed = passwordSchema.safeParse(req.body);
  if (!parsed.success) {
    const primerError = parsed.error.issues?.[0]?.message || 'Datos inválidos';
    return fail(res, primerError, 400);
  }

  const userId = Number(req.usuario.id);
  const { passwordActual, passwordNueva } = parsed.data;

  const usuario = await prisma.usuario.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });

  if (!usuario) {
    return fail(res, 'Usuario no encontrado', 404);
  }

  const coincide = await bcrypt.compare(passwordActual, usuario.passwordHash);
  if (!coincide) {
    return fail(res, 'La contraseña actual es incorrecta', 400);
  }

  if (passwordActual === passwordNueva) {
    return fail(res, 'La nueva contraseña debe ser diferente a la actual', 400);
  }

  const nuevoHash = await bcrypt.hash(passwordNueva, 10);
  await prisma.usuario.update({
    where: { id: userId },
    data: { passwordHash: nuevoHash },
  });

  ok(res, { message: 'Contraseña actualizada correctamente' });
}

async function subirFotoPerfil(req, res) {
  await asegurarColumnaFotoPerfil();
  if (!req.file) {
    return fail(res, 'Selecciona una imagen válida (JPG, PNG o WebP)', 400);
  }

  const userId = Number(req.usuario.id);
  const usuario = await prisma.usuario.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      nombre: true,
      email: true,
      rol: true,
      createdAt: true,
    },
  });

  if (!usuario) {
    borrarFotoDisco(req.file.filename);
    return fail(res, 'Usuario no encontrado', 404);
  }

  const fotoAnterior = await leerFotoPerfilDb(userId);
  await guardarFotoPerfilDb(userId, req.file.filename);

  if (fotoAnterior && fotoAnterior !== req.file.filename) {
    borrarFotoDisco(fotoAnterior);
  }

  ok(res, serializarUsuario(usuario, req.file.filename));
}

async function eliminarFotoPerfil(req, res) {
  await asegurarColumnaFotoPerfil();
  const userId = Number(req.usuario.id);
  const usuario = await prisma.usuario.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      nombre: true,
      email: true,
      rol: true,
      createdAt: true,
    },
  });

  if (!usuario) {
    return fail(res, 'Usuario no encontrado', 404);
  }

  const fotoAnterior = await leerFotoPerfilDb(userId);
  await guardarFotoPerfilDb(userId, null);

  if (fotoAnterior) {
    borrarFotoDisco(fotoAnterior);
  }

  ok(res, serializarUsuario(usuario, null));
}

async function obtenerFotoPerfil(req, res) {
  const nombreSeguro = path.basename(req.params.archivo || '');
  if (!nombreSeguro || nombreSeguro.includes('..')) {
    return fail(res, 'Archivo no válido', 400);
  }

  const ruta = path.join(perfilesDir, nombreSeguro);
  if (!fs.existsSync(ruta)) {
    return fail(res, 'Foto de perfil no encontrada', 404);
  }

  res.setHeader('Cache-Control', 'private, max-age=3600');
  return res.sendFile(ruta);
}

module.exports = {
  login,
  renovar,
  obtenerPerfil,
  actualizarPerfil,
  cambiarPassword,
  subirFotoPerfil,
  eliminarFotoPerfil,
  obtenerFotoPerfil,
};
