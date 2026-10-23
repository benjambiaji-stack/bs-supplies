import { query } from '../config/db.js';

export const getSalesSummary = async (tenantId) => {
  const sql = `
    SELECT
      COUNT(id) as total_sales,
      COALESCE(SUM(total_amount), 0) as total_revenue
    FROM sales
    WHERE tenant_id = $1;
  `;
  const result = await query(sql, [tenantId]);
  return result.rows[0];
};
