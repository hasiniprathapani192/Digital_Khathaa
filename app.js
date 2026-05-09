// ── State ──────────────────────────────────────────────────────────────
const STORE_KEY = 'digitalkhata_v1';

let state = {
  shop: { name: 'My Shop', owner: 'Owner', phone: '' },
  customers: [],
  transactions: [],
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) state = JSON.parse(raw);
  } catch (e) {}
}

function saveState() {
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// ── Helpers ────────────────────────────────────────────────────────────
function fmt(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function fmtDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ' · ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function fmtDateShort(iso) {
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function initials(name) {
  return name.trim().split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

function avatarColor(name) {
  const colors = [
    'linear-gradient(135deg,#00c896,#00a8ff)',
    'linear-gradient(135deg,#f5a623,#ff5f7e)',
    'linear-gradient(135deg,#4f8ef7,#a855f7)',
    'linear-gradient(135deg,#00c896,#f5a623)',
    'linear-gradient(135deg,#ff5f7e,#4f8ef7)',
  ];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) & 0xffff;
  return colors[h % colors.length];
}

function getBalance(customerId) {
  return state.transactions
    .filter(t => t.customerId === customerId)
    .reduce((sum, t) => t.type === 'credit' ? sum + t.amount : sum - t.amount, 0);
}

function getCustomerTxns(customerId) {
  return state.transactions
    .filter(t => t.customerId === customerId)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

function toast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast ${type} show`;
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2800);
}

// ── Routing ────────────────────────────────────────────────────────────
let currentView = 'dashboard';
let currentCustomerId = null;

function navigate(view, customerId) {
  currentView = view;
  currentCustomerId = customerId || null;
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const viewEl = document.getElementById('view-' + view);
  if (viewEl) viewEl.classList.add('active');
  const navEl = document.querySelector(`.nav-btn[data-view="${view}"]`);
  if (navEl) navEl.classList.add('active');
  render();
}

// ── Render ─────────────────────────────────────────────────────────────
function render() {
  updateShopHeader();
  if (currentView === 'dashboard') renderDashboard();
  if (currentView === 'customers') renderCustomers();
  if (currentView === 'ledger') renderLedger();
  if (currentView === 'reports') renderReports();
  if (currentView === 'settings') renderSettings();
}

function updateShopHeader() {
  const el = document.getElementById('shop-info');
  if (el) el.innerHTML = `<strong>${state.shop.name}</strong>${state.shop.owner}`;
}

// ── Dashboard ──────────────────────────────────────────────────────────
function renderDashboard() {
  const totalOut = state.customers.reduce((s, c) => {
    const b = getBalance(c.id); return b > 0 ? s + b : s;
  }, 0);
  const totalPaid = state.transactions.filter(t => t.type === 'payment').reduce((s, t) => s + t.amount, 0);
  const overdueCount = state.customers.filter(c => getBalance(c.id) > 0).length;
  const totalCustomers = state.customers.length;

  // Today's transactions
  const today = new Date().toDateString();
  const todayTxns = state.transactions.filter(t => new Date(t.date).toDateString() === today);
  const todayCredit = todayTxns.filter(t => t.type === 'credit').reduce((s, t) => s + t.amount, 0);
  const todayPayment = todayTxns.filter(t => t.type === 'payment').reduce((s, t) => s + t.amount, 0);

  document.getElementById('stat-outstanding').textContent = fmt(totalOut);
  document.getElementById('stat-customers').textContent = totalCustomers;
  document.getElementById('stat-overdue').textContent = overdueCount;
  document.getElementById('stat-recovered').textContent = fmt(totalPaid);
  document.getElementById('today-credit').textContent = fmt(todayCredit);
  document.getElementById('today-payment').textContent = fmt(todayPayment);

  // Recent
  const recent = [...state.transactions]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 8);

  const recentEl = document.getElementById('recent-list');
  if (!recent.length) {
    recentEl.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><div class="empty-title">No transactions yet</div><div class="empty-sub">Start by adding a customer and logging a credit</div></div>`;
    return;
  }
  recentEl.innerHTML = recent.map(t => {
    const cust = state.customers.find(c => c.id === t.customerId) || { name: 'Unknown', id: '' };
    const isCredit = t.type === 'credit';
    return `<div class="recent-item" onclick="navigate('ledger','${cust.id}')">
      <div class="recent-avatar" style="background:${avatarColor(cust.name)}">${initials(cust.name)}</div>
      <div class="recent-text">
        <div class="recent-name">${cust.name}</div>
        <div class="recent-note">${t.note || (isCredit ? 'Udhaar (Credit)' : 'Wapasi (Payment)')} · ${fmtDateShort(t.date)}</div>
      </div>
      <div class="recent-amount" style="color:${isCredit ? 'var(--red)' : 'var(--green)'}">${isCredit ? '+' : '-'}${fmt(t.amount)}</div>
    </div>`;
  }).join('');
}

// ── Customers ──────────────────────────────────────────────────────────
let custFilter = 'all';
let custSearch = '';

function renderCustomers() {
  let list = [...state.customers];

  if (custSearch) {
    const q = custSearch.toLowerCase();
    list = list.filter(c => c.name.toLowerCase().includes(q) || (c.phone || '').includes(q));
  }
  if (custFilter === 'overdue') list = list.filter(c => getBalance(c.id) > 0);
  if (custFilter === 'settled') list = list.filter(c => getBalance(c.id) <= 0);

  const grid = document.getElementById('customers-grid');
  document.getElementById('cust-count').textContent = list.length;

  if (!list.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">👤</div><div class="empty-title">${custSearch ? 'No customers found' : 'No customers yet'}</div><div class="empty-sub">${custSearch ? 'Try a different name or phone' : 'Tap "Add Customer" to get started'}</div></div>`;
    return;
  }

  grid.innerHTML = list.map(c => {
    const bal = getBalance(c.id);
    const txnCount = state.transactions.filter(t => t.customerId === c.id).length;
    const lastTxn = state.transactions.filter(t => t.customerId === c.id).sort((a, b) => new Date(b.date) - new Date(a.date))[0];
    const cls = bal > 0 ? 'overdue' : bal < 0 ? '' : 'settled';
    const badgeCls = bal > 0 ? 'badge-red' : 'badge-green';
    const badgeText = bal > 0 ? 'Pending' : 'Cleared';
    return `<div class="customer-card ${cls}" onclick="navigate('ledger','${c.id}')">
      <div class="customer-top">
        <div class="avatar" style="background:${avatarColor(c.name)}">${initials(c.name)}</div>
        <div class="customer-info">
          <div class="customer-name">${c.name}</div>
          <div class="customer-phone">${c.phone || 'No phone'}</div>
        </div>
        <div class="customer-bal">
          <div class="bal-label">${bal > 0 ? 'Owes' : bal < 0 ? 'Advance' : 'Balance'}</div>
          <div class="bal-amount ${bal > 0 ? 'owe' : 'clear'}">${fmt(Math.abs(bal))}</div>
        </div>
      </div>
      <div class="customer-footer">
        <div class="customer-meta">${txnCount} txn${txnCount !== 1 ? 's' : ''} · ${lastTxn ? fmtDateShort(lastTxn.date) : 'No activity'}</div>
        <span class="badge ${badgeCls}">${badgeText}</span>
      </div>
    </div>`;
  }).join('');
}

// ── Ledger ─────────────────────────────────────────────────────────────
let ledgerFilter = 'all';

function renderLedger() {
  const cust = state.customers.find(c => c.id === currentCustomerId);
  if (!cust) { navigate('customers'); return; }

  document.getElementById('ledger-name').textContent = cust.name;
  document.getElementById('ledger-phone').textContent = cust.phone || 'No phone number';
  document.getElementById('ledger-avatar').textContent = initials(cust.name);
  document.getElementById('ledger-avatar').style.background = avatarColor(cust.name);

  const bal = getBalance(cust.id);
  const balEl = document.getElementById('ledger-bal');
  balEl.textContent = fmt(Math.abs(bal));
  balEl.className = 'ledger-bal-value ' + (bal > 0 ? 'owe' : 'clear');
  document.getElementById('ledger-bal-label').textContent = bal > 0 ? '⚠ Owes You' : bal < 0 ? '↑ Advance Paid' : '✓ Settled';

  let txns = getCustomerTxns(cust.id);
  if (ledgerFilter === 'credit') txns = txns.filter(t => t.type === 'credit');
  if (ledgerFilter === 'payment') txns = txns.filter(t => t.type === 'payment');

  // Running balance (ascending order for calculation)
  const ascTxns = [...state.transactions.filter(t => t.customerId === cust.id)].sort((a, b) => new Date(a.date) - new Date(b.date));
  const runMap = {};
  let run = 0;
  for (const t of ascTxns) {
    run = t.type === 'credit' ? run + t.amount : run - t.amount;
    runMap[t.id] = run;
  }

  const list = document.getElementById('txn-list');
  if (!txns.length) {
    list.innerHTML = `<div class="empty-state"><div class="empty-icon">📝</div><div class="empty-title">No transactions</div><div class="empty-sub">Log a credit or payment for ${cust.name}</div></div>`;
    return;
  }
  list.innerHTML = txns.map(t => {
    const isCredit = t.type === 'credit';
    return `<div class="txn-item">
      <div class="txn-dot ${t.type}">${isCredit ? '🔴' : '🟢'}</div>
      <div class="txn-body">
        <div class="txn-note">${t.note || (isCredit ? 'Udhaar (Credit)' : 'Wapasi (Payment)')}</div>
        <div class="txn-date">${fmtDate(t.date)}</div>
      </div>
      <div class="txn-right">
        <div class="txn-amount ${t.type}">${isCredit ? '+' : '-'}${fmt(t.amount)}</div>
        <div class="txn-balance">Bal: ${fmt(Math.abs(runMap[t.id]))} ${runMap[t.id] > 0 ? '↑ due' : runMap[t.id] < 0 ? '↓ adv' : '✓'}</div>
      </div>
      <button class="txn-del" onclick="deleteTxn('${t.id}')" title="Delete">✕</button>
    </div>`;
  }).join('');
}

// ── Reports ─────────────────────────────────────────────────────────────
function renderReports() {
  const totalOut = state.customers.reduce((s, c) => {
    const b = getBalance(c.id); return b > 0 ? s + b : s;
  }, 0);
  const totalPaid = state.transactions.filter(t => t.type === 'payment').reduce((s, t) => s + t.amount, 0);
  const totalCredit = state.transactions.filter(t => t.type === 'credit').reduce((s, t) => s + t.amount, 0);

  document.getElementById('rep-outstanding').textContent = fmt(totalOut);
  document.getElementById('rep-credit').textContent = fmt(totalCredit);
  document.getElementById('rep-paid').textContent = fmt(totalPaid);
  document.getElementById('rep-net').textContent = fmt(totalOut);

  const topOwers = state.customers
    .map(c => ({ ...c, bal: getBalance(c.id) }))
    .filter(c => c.bal > 0)
    .sort((a, b) => b.bal - a.bal)
    .slice(0, 10);

  const topList = document.getElementById('top-owes-list');
  if (!topOwers.length) {
    topList.innerHTML = `<div class="empty-state"><div class="empty-icon">🎉</div><div class="empty-title">No pending dues!</div></div>`;
    return;
  }
  topList.innerHTML = topOwers.map((c, i) => `
    <div class="recent-item" onclick="navigate('ledger','${c.id}')">
      <div style="font-size:1rem;font-weight:700;color:var(--text-muted);width:24px">${i + 1}</div>
      <div class="recent-avatar" style="background:${avatarColor(c.name)}">${initials(c.name)}</div>
      <div class="recent-text">
        <div class="recent-name">${c.name}</div>
        <div class="recent-note">${c.phone || 'No phone'}</div>
      </div>
      <div class="recent-amount" style="color:var(--red)">${fmt(c.bal)}</div>
    </div>`).join('');
}

// ── Settings ─────────────────────────────────────────────────────────────
function renderSettings() {
  document.getElementById('set-shop-name').value = state.shop.name || '';
  document.getElementById('set-owner').value = state.shop.owner || '';
  document.getElementById('set-phone').value = state.shop.phone || '';
}

// ── CRUD ───────────────────────────────────────────────────────────────
function addCustomer(name, phone, notes) {
  const c = { id: genId(), name: name.trim(), phone: phone.trim(), notes: notes.trim(), createdAt: new Date().toISOString() };
  state.customers.push(c);
  saveState();
  return c;
}

function updateCustomer(id, name, phone, notes) {
  const c = state.customers.find(c => c.id === id);
  if (!c) return;
  c.name = name.trim(); c.phone = phone.trim(); c.notes = notes.trim();
  saveState();
}

function deleteCustomer(id) {
  if (!confirm('Delete this customer and all their transactions? This cannot be undone.')) return;
  state.customers = state.customers.filter(c => c.id !== id);
  state.transactions = state.transactions.filter(t => t.customerId !== id);
  saveState();
  navigate('customers');
  toast('Customer deleted');
}

function addTransaction(customerId, type, amount, note) {
  const t = { id: genId(), customerId, type, amount: parseFloat(amount), note: note.trim(), date: new Date().toISOString() };
  state.transactions.push(t);
  saveState();
  return t;
}

function deleteTxn(id) {
  if (!confirm('Delete this transaction?')) return;
  state.transactions = state.transactions.filter(t => t.id !== id);
  saveState();
  renderLedger();
  toast('Transaction deleted');
}

// ── Modals ─────────────────────────────────────────────────────────────
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// Customer Modal
let editingCustomerId = null;
function openAddCustomer(id) {
  editingCustomerId = id || null;
  const cust = id ? state.customers.find(c => c.id === id) : null;
  document.getElementById('cust-modal-title').textContent = cust ? 'Edit Customer' : 'Add Customer';
  document.getElementById('cust-name').value = cust ? cust.name : '';
  document.getElementById('cust-phone').value = cust ? cust.phone : '';
  document.getElementById('cust-notes').value = cust ? cust.notes : '';
  openModal('modal-customer');
}

function submitCustomer() {
  const name = document.getElementById('cust-name').value.trim();
  const phone = document.getElementById('cust-phone').value.trim();
  const notes = document.getElementById('cust-notes').value.trim();
  if (!name) { toast('Customer name is required', 'error'); return; }
  if (editingCustomerId) {
    updateCustomer(editingCustomerId, name, phone, notes);
    toast('Customer updated ✓');
  } else {
    addCustomer(name, phone, notes);
    toast('Customer added ✓');
  }
  closeModal('modal-customer');
  render();
}

// Transaction Modal
let txnType = 'credit';
function openAddTxn(type) {
  txnType = type || 'credit';
  document.getElementById('txn-note').value = '';
  document.getElementById('txn-amount').value = '';
  updateTxnTypeUI();
  openModal('modal-txn');
}

function updateTxnTypeUI() {
  document.getElementById('type-credit').classList.toggle('active', txnType === 'credit');
  document.getElementById('type-payment').classList.toggle('active', txnType === 'payment');
  const btn = document.getElementById('txn-submit-btn');
  btn.textContent = txnType === 'credit' ? '📌 Add Udhaar (Credit)' : '✅ Add Wapasi (Payment)';
  btn.className = txnType === 'credit' ? 'btn btn-danger' : 'btn btn-primary';
}

function submitTxn() {
  const amt = parseFloat(document.getElementById('txn-amount').value);
  const note = document.getElementById('txn-note').value.trim();
  if (!amt || amt <= 0) { toast('Enter a valid amount', 'error'); return; }
  if (!currentCustomerId) { toast('No customer selected', 'error'); return; }
  addTransaction(currentCustomerId, txnType, amt, note);
  closeModal('modal-txn');
  renderLedger();
  toast(txnType === 'credit' ? 'Udhaar added ✓' : 'Payment recorded ✓');
}

// Quick Add from Customers page
function openQuickTxn(custId, type) {
  currentCustomerId = custId;
  openAddTxn(type);
}

// ── Settings Save ──────────────────────────────────────────────────────
function saveSettings() {
  state.shop.name = document.getElementById('set-shop-name').value.trim() || 'My Shop';
  state.shop.owner = document.getElementById('set-owner').value.trim() || 'Owner';
  state.shop.phone = document.getElementById('set-phone').value.trim();
  saveState();
  updateShopHeader();
  toast('Settings saved ✓');
}

// ── Export / Clear ─────────────────────────────────────────────────────
function exportData() {
  const json = JSON.stringify(state, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'digital-khata-backup.json';
  a.click();
  toast('Data exported ✓');
}

function clearAllData() {
  if (!confirm('⚠️ This will DELETE ALL customers and transactions. Are you sure?')) return;
  if (!confirm('Last chance — all data will be permanently erased!')) return;
  localStorage.removeItem(STORE_KEY);
  location.reload();
}

function printLedger() {
  window.print();
}

// ── Init ───────────────────────────────────────────────────────────────
function init() {
  loadState();

  // Seed demo data if empty
  if (!state.customers.length) {
    const c1 = addCustomer('Ramesh Kumar', '9876543210', 'Regular customer');
    const c2 = addCustomer('Suresh Sharma', '9123456789', '');
    const c3 = addCustomer('Priya Patel', '9012345678', 'Pays on time');
    addTransaction(c1.id, 'credit', 500, 'Rice & Dal');
    addTransaction(c1.id, 'credit', 250, 'Cooking oil');
    addTransaction(c1.id, 'payment', 300, 'Cash paid');
    addTransaction(c2.id, 'credit', 1200, 'Monthly grocery');
    addTransaction(c2.id, 'payment', 500, 'UPI payment');
    addTransaction(c3.id, 'credit', 800, 'Vegetables');
    addTransaction(c3.id, 'payment', 800, 'Full payment');
    saveState();
  }

  // Nav
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.view));
  });

  // Search
  document.getElementById('cust-search').addEventListener('input', e => {
    custSearch = e.target.value;
    renderCustomers();
  });

  // Filter tabs
  document.querySelectorAll('.cust-filter').forEach(tab => {
    tab.addEventListener('click', () => {
      custFilter = tab.dataset.filter;
      document.querySelectorAll('.cust-filter').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      renderCustomers();
    });
  });

  // Ledger filter
  document.querySelectorAll('.ledger-filter').forEach(tab => {
    tab.addEventListener('click', () => {
      ledgerFilter = tab.dataset.filter;
      document.querySelectorAll('.ledger-filter').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      renderLedger();
    });
  });

  // Txn type toggle
  document.getElementById('type-credit').addEventListener('click', () => { txnType = 'credit'; updateTxnTypeUI(); });
  document.getElementById('type-payment').addEventListener('click', () => { txnType = 'payment'; updateTxnTypeUI(); });

  // Close modals on overlay click
  document.querySelectorAll('.modal-overlay').forEach(ov => {
    ov.addEventListener('click', e => { if (e.target === ov) ov.classList.remove('open'); });
  });

  navigate('dashboard');
}

window.addEventListener('DOMContentLoaded', init);
