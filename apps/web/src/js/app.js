const API_BASE = 'http://localhost:4000/api/v1';
let currentToken = localStorage.getItem('bs_token');

// --- AUTHENTICATION ---

function togglePassword() {
  const passwordInput = document.getElementById('login-password');
  const toggleIcon = document.getElementById('toggle-password');

  if (passwordInput.type === 'password') {
    passwordInput.type = 'text';
    toggleIcon.classList.remove('fa-eye');
    toggleIcon.classList.add('fa-eye-slash');
  } else {
    passwordInput.type = 'password';
    toggleIcon.classList.remove('fa-eye-slash');
    toggleIcon.classList.add('fa-eye');
  }
}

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
      localStorage.setItem('bs_user', JSON.stringify(data.data.user)); // Save user info

      document.getElementById('user-email-display').innerText = data.data.user.email;

      // Check role for Admin panel visibility
      const userRole = data.data.user.role;
      if (userRole === 'owner' || userRole === 'admin') {
        document.getElementById('nav-team').style.display = 'block';
      } else {
        document.getElementById('nav-team').style.display = 'none';
      }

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
  localStorage.removeItem('bs_user');
  currentToken = null;
  document.getElementById('dashboard-screen').style.display = 'none';
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('login-error').innerText = '';
}

function showDashboard() {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('dashboard-screen').style.display = 'flex';
  showTab('dashboard'); // Default tab
  loadProducts();
  loadReport();
}

// --- TAB MANAGEMENT ---

function showTab(tabName) {
  // Hide all tabs
  document.getElementById('products-table').parentElement.style.display = 'none';
  document.getElementById('tab-team').style.display = 'none';

  // Remove active class from nav
  document.querySelectorAll('.sidebar-nav a').forEach(el => el.classList.remove('active'));

  if (tabName === 'dashboard' || tabName === 'inventory') {
    document.getElementById('products-table').parentElement.style.display = 'block';
    document.getElementById('nav-inventory').classList.add('active');
  } else if (tabName === 'team') {
    document.getElementById('tab-team').style.display = 'block';
    document.getElementById('nav-team').classList.add('active');
  }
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

    if (response.status === 401) { logout(); return; }

    const data = await response.json();

    if (data.status === 'success') {
      tbody.innerHTML = '';
      let totalValue = 0;

      data.data.forEach(product => {
        totalValue += (parseFloat(product.selling_price) * product.stock_quantity);

        const user = JSON.parse(localStorage.getItem('bs_user') || '{}');
        const isAdmin = (user.role === 'owner' || user.role === 'admin');

        // Admins see "Add Product" and "Sell", Sellers only see "Sell"
        const actionBtn = `<button class="btn-sell" onclick="sellProduct('${product.id}', ${product.stock_quantity})">Sell 1</button>`;

        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${product.sku}</td>
          <td>${product.name}</td>
          <td>$${parseFloat(product.selling_price).toFixed(2)}</td>
          <td>${product.stock_quantity}</td>
          <td>${actionBtn}</td>
        `;
        tbody.appendChild(row);
      });

      document.getElementById('stat-total-products').innerText = data.data.length;
      document.getElementById('stat-stock-value').innerText = `$${totalValue.toFixed(2)}`;
    }
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="5" style="color:red;">Failed to load products.</td></tr>';
  }
}

async function loadReport() {
  try {
    const response = await fetch(`${API_BASE}/reports/summary`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${currentToken}` }
    });

    const data = await response.json();
    if (data.status === 'success') {
      document.getElementById('stat-total-revenue').innerText = `$${parseFloat(data.data.total_revenue).toFixed(2)}`;
    }
  } catch (err) {
    console.error('Failed to load report');
  }
}

async function addProduct() {
  const sku = document.getElementById('p-sku').value;
  const name = document.getElementById('p-name').value;
  const sellingPrice = parseFloat(document.getElementById('p-price').value);
  const stockQuantity = parseInt(document.getElementById('p-stock').value);

  if (!sku || !name || isNaN(sellingPrice) || isNaN(stockQuantity)) {
    alert('Please fill in all fields correctly.'); return;
  }

  try {
    const response = await fetch(`${API_BASE}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${currentToken}` },
      body: JSON.stringify({ sku, name, purchasePrice: sellingPrice * 0.7, sellingPrice, stockQuantity })
    });

    const data = await response.json();
    if (data.status === 'success') {
      alert('Product added successfully!');
      document.getElementById('p-sku').value = '';
      document.getElementById('p-name').value = '';
      document.getElementById('p-price').value = '';
      document.getElementById('p-stock').value = '';
      loadProducts();
    } else {
      alert(data.message || 'Failed to add product');
    }
  } catch (err) {
    alert('Failed to connect to server.');
  }
}

async function sellProduct(productId, currentStock) {
  if (currentStock <= 0) { alert("Out of stock!"); return; }

  try {
    const response = await fetch(`${API_BASE}/sales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${currentToken}` },
      body: JSON.stringify({ paymentMethod: "cash", items: [{ productId: productId, quantity: 1 }] })
    });

    const data = await response.json();
    if (data.status === 'success') {
      alert('Sale successful!');
      loadProducts();
      loadReport(); // Update revenue immediately
    } else {
      alert(data.message);
    }
  } catch (err) {
    alert('Failed to process sale.');
  }
}

async function addUser() {
  const firstName = document.getElementById('u-fname').value;
  const lastName = document.getElementById('u-lname').value;
  const email = document.getElementById('u-email').value;
  const password = document.getElementById('u-pass').value;

  if (!firstName || !email || !password) {
    alert('First name, email, and password are required.'); return;
  }

  try {
    const response = await fetch(`${API_BASE}/auth/create-user`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${currentToken}` },
      body: JSON.stringify({ firstName, lastName, email, password, role: 'seller' })
    });

    const data = await response.json();
    if (data.status === 'success') {
      alert('Seller created successfully!');
      document.getElementById('u-fname').value = '';
      document.getElementById('u-lname').value = '';
      document.getElementById('u-email').value = '';
      document.getElementById('u-pass').value = '';
    } else {
      alert(data.message);
    }
  } catch (err) {
    alert('Failed to create user.');
  }
}

// Check if user is already logged in when page loads
if (currentToken) {
  showDashboard();
}
