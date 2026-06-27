const jwt = require('jsonwebtoken');

module.exports = function (req, res, next) {
  // Get token from header or query parameters
  const authHeader = req.header('Authorization');
  let token = null;

  if (authHeader) {
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7, authHeader.length).trim();
    } else {
      token = authHeader.trim();
    }
  } else if (req.query.token) {
    token = req.query.token.trim();
  }

  if (!token) {
    return res.status(401).json({ msg: 'No token, authorization denied' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecretjwtkey_change_this_in_production');
    req.user = decoded.user;
    next();
  } catch (err) {
    res.status(401).json({ msg: 'Token is not valid' });
  }
};
