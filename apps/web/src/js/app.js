const API_BASE = 'http://localhost:4000/api/v1';
let currentToken = localStorage.getItem('bs_token');

// --- AUTHENTICATION ---

async function login() {
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;
  const errorEl = document.getElementById('login-error');

  try {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (data.status === 'success') {
      currentToken = data.data.token;
      localStorage.setItem('bs_token', currentToken);
      document.getElementById('user-email-display').innerText = data.data.user.email;
      showDashboard();
    } else {
      errorEl.innerText = data.message || 'Login failed';
    }
  } catch (err) {
    errorEl.innerText = 'Cannot connect to server. Is the API running?';
  }
}

function logout() {
  localStorage.removeItem('bs_token');
  currentToken = null;
  document.getElementById('dashboard-screen').style.display = 'none';
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('login-error').innerText = '';
}

function showDashboard() {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('dashboard-screen').style.display = 'flex';
  loadProducts();
}

// --- DATA FETCHING ---

async function loadProducts() {
  const tbody = document.querySelector('#products-table tbody');
  tbody.innerHTML = '<tr><td colspan="5">Loading...</td></tr>';

  try {
    const response = await fetch(`${API_BASE}/products`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${currentToken}` }
    });

    if (response.status === 401) {
      logout();
      return;
    }

    const data = await response.json();

    if (data.status === 'success') {
      tbody.innerHTML = '';
      let totalValue = 0;

      data.data.forEach(product => {
        totalValue += (parseFloat(product.selling_price) * product.stock_quantity);

        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${product.sku}</td>
          <td>${product.name}</td>
          <td>$${parseFloat(product.selling_price).toFixed(2)}</td>
          <td>${product.stock_quantity}</td>
          <td><button class="btn-sell" onclick="sellProduct('${product.id}', ${product.stock_quantity})">Sell 1</button></td>
        `;
        tbody.appendChild(row);
      });

      // Update Summary Cards
      document.getElementById('stat-total-products').innerText = data.data.length;
      document.getElementById('stat-stock-value').innerText = `$${totalValue.toFixed(2)}`;
    }
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="5" style="color:red;">Failed to load products.</td></tr>';
  }
}

async function sellProduct(productId, currentStock) {
  if (currentStock <= 0) {
    alert("Out of stock!");
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/sales`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentToken}`
      },
      body: JSON.stringify({
        paymentMethod: "cash",
        items: [{ productId: productId, quantity: 1 }]
      })
    });

    const data = await response.json();

    if (data.status === 'success') {
      alert('Sale successful!');
      loadProducts();
    } else {
      alert(data.message);
    }
  } catch (err) {
    alert('Failed to process sale.');
  }
}

// Check if user is already logged in when page loads
if (currentToken) {
  showDashboard();
}
