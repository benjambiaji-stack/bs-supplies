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
  document.getElementById('dashboard-screen').classList.remove('active');
  document.getElementById('login-screen').classList.add('active');
}

function showDashboard() {
  document.getElementById('login-screen').classList.remove('active');
  document.getElementById('dashboard-screen').classList.add('active');
  loadProducts();
}

// --- DATA FETCHING ---

async function loadProducts() {
  const tbody = document.querySelector('#products-table tbody');
  tbody.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';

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
           data.data.forEach(product => {
        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${product.sku}</td>
          <td>${product.name}</td>
          <td>$${parseFloat(product.selling_price).toFixed(2)}</td>
          <td>${product.stock_quantity}</td>
          <td></td>
        `;

        const btn = document.createElement('button');
        btn.innerText = 'Sell 1';
        btn.style.cssText = 'background:#007bff; color:white; border:none; padding:5px 10px; border-radius:4px; cursor:pointer;';
        btn.onclick = () => sellProduct(product.id, product.stock_quantity);

        row.lastElementChild.appendChild(btn);
        tbody.appendChild(row);
      });
    }
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="4" style="color:red;">Failed to load products.</td></tr>';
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
      loadProducts(); // Refresh the table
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
