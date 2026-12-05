export const createSale = async (q, tenantId, userId, items, paymentMethod = 'cash', branchId = null) => {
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
    await q(
      `INSERT INTO stock_movements
        (tenant_id, product_id, branch_id, user_id, movement_type, quantity, quantity_before, quantity_after, reference)
       VALUES ($1, $2, $3, $4, 'sale', $5, $6, $7, 'pos')`,
      [tenantId, product.id, branchId, userId, -item.quantity, product.stock_quantity, product.stock_quantity - item.quantity]
    );
  }

  const saleRes = await q(
    `INSERT INTO sales (tenant_id, user_id, total_amount, payment_method, branch_id)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [tenantId, userId, totalAmount, paymentMethod, branchId]
  );
  const sale = saleRes.rows[0];

  for (const item of saleItemsData) {
    await q(
      `INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, total_price, branch_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [sale.id, item.productId, item.quantity, item.unitPrice, item.totalPrice, branchId]
    );
  }

  return { ...sale, items: saleItemsData };
};
