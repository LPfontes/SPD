import jwt from 'jsonwebtoken';

export const JWT_SECRET = process.env.JWT_SECRET || 'spd_segredo_super_secreto_2026';

/**
 * Middleware para validar o token JWT nas requisições.
 * Anexa o payload decodificado em req.usuario.
 */
export function autenticar(req, res, next) {
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];

  if (!authHeader) {
    return res.status(401).json({ error: 'Token de autenticação não fornecido' });
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({ error: 'Formato de token inválido. Esperado: Bearer <token>' });
  }

  const token = parts[1];

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.usuario = payload;
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido ou expirado' });
  }
}

/**
 * Middleware de controle de acesso baseado em papel (RBAC).
 * Exemplo de uso: autorizar(['ADMIN'])
 */
export function autorizar(rolesPermitidos = []) {
  return (req, res, next) => {
    if (!req.usuario) {
      return res.status(401).json({ error: 'Usuário não autenticado' });
    }

    if (rolesPermitidos.length > 0 && !rolesPermitidos.includes(req.usuario.role)) {
      return res.status(403).json({ error: 'Acesso negado: permissão insuficiente para este recurso' });
    }

    return next();
  };
}

/**
 * Middleware opcional para extrair o usuário autenticado caso o token exista,
 * sem barrar requisições públicas (útil para endpoints com comportamento híbrido).
 */
export function autenticarOpcional(req, res, next) {
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];
  if (!authHeader) return next();

  const parts = authHeader.split(' ');
  if (parts.length === 2 && parts[0] === 'Bearer') {
    try {
      req.usuario = jwt.verify(parts[1], JWT_SECRET);
    } catch (e) {
      // Ignora falha silenciosamente para rotas híbridas
    }
  }
  return next();
}

