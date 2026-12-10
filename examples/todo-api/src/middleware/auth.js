import { verifyToken } from '../auth/tokens.js';

export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Bearer ')) {
    return next(Object.assign(new Error('Falta el token'), { status: 401 }));
  }
  try {
    req.user = await verifyToken(header.slice(7));
    next();
  } catch {
    next(Object.assign(new Error('Token no válido'), { status: 401 }));
  }
}
