const { getAuth } = require('firebase-admin/auth');

async function authenticate(req, res, next) {
    try {
        const token = req.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
        if (!token) throw new Error('Missing token');
        req.user = await getAuth().verifyIdToken(token);
    } catch {
        return res.status(401).json({message:'Sign in to continue.'});
    }
    if (!req.user.email_verified) {
        return res.status(403).json({message:'Verify your email and sign in again.'});
    }
    next();
}

function requireThat(condition, message, status = 400) {
    if (!condition) throw Object.assign(new Error(message), {status});
}

function validId(id) {
    return typeof id === 'string' && /^[\w-]{1,128}$/.test(id);
}
module.exports = { authenticate, requireThat, validId };
