// Express middleware that verifies req.user.tenantId is present and copies
// it to req.tenantId for convenience. It does NOT itself open a transaction —
// route handlers explicitly call withTenantContext() to do that.
//
// Why not open the transaction in the middleware? Because Express's async
// flow makes it awkward to hold a transaction across next() calls, and because
// each handler should choose which queries run inside the tenant scope.

import { withTenantContext } from '../config/tenant-db.js';
import { getCurrentTenantId } from '../utils/tenant-info.js';

export const withTenantCtx = (req, res, next) => {
  try {
    req.tenantId = getCurrentTenantId(req);
    next();
  } catch {
    res.status(401).json({
      status: 'error',
      message: 'Tenant context requires authenticated user',
    });
  }
};

// Attach withTenantContext to the request so handlers can call req.runWithTenant(fn).
// This is a convenience so handlers do not have to import withTenantContext
// directly.
export const attachTenantContext = (req, res, next) => {
  try {
    const tenantId = getCurrentTenantId(req);
    req.tenantId = tenantId;
    req.runWithTenant = (fn) => withTenantContext(tenantId, fn);
    next();
  } catch {
    res.status(401).json({
      status: 'error',
      message: 'Tenant context requires authenticated user',
    });
  }
};

export default withTenantCtx;