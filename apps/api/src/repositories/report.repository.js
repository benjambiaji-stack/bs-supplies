export const getSalesSummary = async (q, tenantId) => {
  const sql = `
    SELECT COUNT(id) AS total_sales, COALESCE(SUM(total_amount), 0) AS total_revenue
    FROM sales WHERE tenant_id = $1;
  `;
  const result = await q(sql, [tenantId]);
  return result.rows[0];
};
