// Small helpers for working with req.user.tenantId consistently.

export function getCurrentTenantId(req) {
  if (!req.user || !req.user.tenantId) {
    throw new Error('No tenant context on request');
  }
  return req.user.tenantId;
}

export default { getCurrentTenantId };