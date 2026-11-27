// createSale now accepts an external query function `q` so it runs inside
// the tenant-context transaction opened by the caller. This ensures RLS
// (enabled in 2C-4) sees app.tenant_id for every query.
//
// The caller MUST wrap with withTenantContext(req.user.tenantId, async (q) => ...)
// and pass `q` here.

export const createSale = async (q, tenantId, userId, items, paymentMethod = 'cash') => {
  let totalAmount = 0;
  const saleItemsData = [];

  for (const item of items) {
    const productRes = await q(
      `SELECT id, name, selling_price, stock_quantity
       FROM products WHERE id = $1 AND tenant_id = $2 FOR UPDATE`,
      [item.productId, tenantId]
    );
    const product = productRes.rows[0];
    if (!product) throw new Error('Product not found');
    if (product.stock_quantity < item.quantity) {
      throw new Error(`Insufficient stock for ${product.name}. Available: ${product.stock_quantity}`);
    }
    const itemTotal = parseFloat(product.selling_price) * item.quantity;
    totalAmount += itemTotal;
    saleItemsData.push({
      productId: product.id, quantity: item.quantity,
      unitPrice: product.selling_price, totalPrice: itemTotal,
    });
    await q(
      `UPDATE products SET stock_quantity = stock_quantity - $1 WHERE id = $2`,
      [item.quantity, product.id]
    );
  }

  const saleRes = await q(
    `INSERT INTO sales (tenant_id, user_id, total_amount, payment_method)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [tenantId, userId, totalAmount, paymentMethod]
  );
  const sale = saleRes.rows[0];

  for (const item of saleItemsData) {
    await q(
      `INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, total_price)
       VALUES ($1, $2, $3, $4, $5)`,
      [sale.id, item.productId, item.quantity, item.unitPrice, item.totalPrice]
    );
  }

  return { ...sale, items: saleItemsData };
};
