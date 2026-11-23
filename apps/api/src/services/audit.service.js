// Audit logging service. Writes to the audit_logs table.
//
// Key guarantees:
//   - NEVER throws — audit failure must not break the business operation.
//   - Callers pass ONLY sanitized entities (no password_hash, no refresh_token).
//   - tenant_id and user_id come from req.user (the JWT), not from the request
//     body or query params.

import { query } from '../config/db.js';
import { logger } from '../utils/logger.js';

/**
 * Write one audit_logs row.
 *
 * @param {object} params
 * @param {string} params.tenantId       - UUID from req.user.tenantId
 * @param {string} [params.userId]       - UUID from req.user.userId (nullable if system action)
 * @param {string} params.action         - e.g. 'product.created'
 * @param {string} params.entityType     - e.g. 'product', 'sale', 'user'
 * @param {string} [params.entityId]     - UUID of the affected record
 * @param {object} [params.beforeData]   - JSONB: entity state before (null for create)
 * @param {object} [params.afterData]    - JSONB: entity state after  (null for delete)
 * @param {string} [params.ipAddress]    - req.ip
 * @param {string} [params.userAgent]    - req.headers['user-agent']
 * @param {string} [params.requestId]    - req.id (from requestIdMiddleware)
 * @returns {Promise<{ id: number } | null>} - the audit row id, or null if the
 *   write failed (error is logged but not thrown)
 */
export async function logAudit({
  tenantId,
  userId,
  action,
  entityType,
  entityId,
  beforeData,
  afterData,
  ipAddress,
  userAgent,
  requestId,
}) {
  if (!tenantId || !action || !entityType) {
    logger.warn('audit_log_missing_required_fields', {
      action,
      entityType,
      hasTenantId: Boolean(tenantId),
    });
    return null;
  }

  try {
    const result = await query(
      `INSERT INTO audit_logs
         (tenant_id, user_id, action, entity_type, entity_id,
          before_data, after_data, ip_address, user_agent, request_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        tenantId,
        userId || null,
        action,
        entityType,
        entityId || null,
        beforeData || null,
        afterData || null,
        ipAddress || null,
        userAgent || null,
        requestId || null,
      ]
    );
    return result.rows[0];
  } catch (err) {
    // Never let audit failure break the caller's business operation.
    logger.error('audit_log_write_failed', {
      action,
      entityType,
      entityId,
      message: err.message,
    });
    return null;
  }
}

export default { logAudit };