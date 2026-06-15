import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'newsservices-jwt-secret-key-for-hs256-signing-2026';

export const verifyJwt = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    req.user = {
      email: decoded.sub,
      role_id: decoded.role_id,
    };
  } catch (err) {
    console.error('JWT verification error:', err.message);
    req.user = null;
  }
  next();
};

export const requireAuth = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized: Authentication token required' });
  }
  next();
};

export const requireRole = (minRoleId) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized: Authentication required' });
    }
    if (req.user.role_id < minRoleId) {
      return res.status(403).json({ error: `Forbidden: Requires role_id >= ${minRoleId}` });
    }
    next();
  };
};
