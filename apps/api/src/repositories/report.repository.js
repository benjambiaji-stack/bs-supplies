const buildFilter = (days, branchId, prefix = '') => {
  const col = (name) => prefix ? `${prefix}.${name}` : name;
  const parts = [];
  const params = [];
  let i = 2; // $1 is always tenantId
  if (days && days > 0) { parts.push(`AND ${col('created_at')} >= NOW() - ($${i++} || ' days')::interval`); params.push(days); }
  if (branchId) { parts.push(`AND ${col('branch_id')} = $${i++}`); params.push(branchId); }
  return { clause: parts.join(' '), params };
};

export const getSalesSummary = async (q, tenantId, days = 0, branchId = null) => {
  const f = buildFilter(days, branchId);
  const sql = `
    SELECT COUNT(id)::int AS total_sales,
           COALESCE(SUM(total_amount), 0) AS total_revenue,
           CASE WHEN COUNT(id) = 0 THEN 0
                ELSE ROUND(SUM(total_amount) / COUNT(id), 2) END AS avg_ticket
      FROM sales WHERE tenant_id = $1 ${f.clause};
  `;
  return (await q(sql, [tenantId, ...f.params])).rows[0];
};

export const getTopProducts = async (q, tenantId, days = 0, limit = 10, branchId = null) => {
  const f = buildFilter(days, branchId, 's');
  const sql = `
    SELECT p.id, p.name, p.sku,
           SUM(si.quantity)::int AS units,
           SUM(si.total_price) AS revenue
      FROM sale_items si
      JOIN products p ON si.product_id = p.id
      JOIN sales s ON si.sale_id = s.id
     WHERE s.tenant_id = $1 ${f.clause}
     GROUP BY p.id, p.name, p.sku
     ORDER BY revenue DESC
     LIMIT ${Number(limit) || 10};
  `;
  return (await q(sql, [tenantId, ...f.params])).rows;
};

export const getLowStock = async (q, tenantId, threshold = 5) => {
  const sql = `
    SELECT id, name, sku, stock_quantity
      FROM products
     WHERE tenant_id = $1 AND is_active = true AND stock_quantity <= $2
     ORDER BY stock_quantity ASC
     LIMIT 20;
  `;
  return (await q(sql, [tenantId, Number(threshold) || 5])).rows;
};

export const getRevenueTrend = async (q, tenantId, days = 7, branchId = null) => {
  const f = buildFilter(days, branchId);
  const sql = `
    SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
           COUNT(id)::int AS sales,
           COALESCE(SUM(total_amount), 0) AS revenue
      FROM sales
     WHERE tenant_id = $1 ${f.clause}
     GROUP BY 1 ORDER BY 1 ASC;
  `;
  return (await q(sql, [tenantId, ...f.params])).rows;
};
