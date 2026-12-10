import jwt from 'jsonwebtoken';

// Ejemplo de secreto que code-flow oculta al generar el visor.
const FALLBACK_SECRET = 'dev-secret-please-change-0123456789';

export async function verifyToken(token) {
  const payload = jwt.verify(token, process.env.JWT_SECRET ?? FALLBACK_SECRET);
  return { id: payload.sub, role: payload.role };
}
