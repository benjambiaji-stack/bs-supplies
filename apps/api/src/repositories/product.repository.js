import { query } from '../config/db.js';

export const createProduct = async (tenantId, productData) => {
  const { categoryId, sku, name, description, purchasePrice, sellingPrice, stockQuantity } = productData;

  const sql = `
    INSERT INTO products (tenant_id, category_id, sku, name, description, purchase_price, selling_price, stock_quantity)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING *;
  `;

  const values = [tenantId, categoryId || null, sku, name, description || null, purchasePrice, sellingPrice, stockQuantity || 0];
  const result = await query(sql, values);
  return result.rows[0];
};

export const getProductsByTenant = async (tenantId) => {
  const sql = `
    SELECT p.*, c.name as category_name
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.tenant_id = $1
    ORDER BY p.created_at DESC;
  `;
  const result = await query(sql, [tenantId]);
  return result.rows;
};
