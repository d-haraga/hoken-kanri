// ===== Tab Switching =====
function switchTab(tab) {
  state.currentTab = tab;
  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  document.querySelectorAll('.tab-panel').forEach(panel => {
    panel.classList.toggle('active', panel.id === 'tab-' + tab);
  });
  renderCurrentTab();
}

function renderCurrentTab() {
  switch (state.currentTab) {
    case 'dashboard':  renderDashboardTab();  break;
    case 'cases':      renderCasesTab();      break;
    case 'insurance':  renderInsuranceTab();  break;
    case 'simulator':  renderSimulatorTab();  break;
  }
}

// ===== Modal =====
function openModal(id) { document.getElementById(id).style.display = 'flex'; }
function closeModal(id) { document.getElementById(id).style.display = 'none'; }

let _overlayMousedownTarget = null;
document.addEventListener('mousedown', e => { _overlayMousedownTarget = e.target; });
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay') && _overlayMousedownTarget === e.target) {
    e.target.style.display = 'none';
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay').forEach(m => { m.style.display = 'none'; });
  }
});

// ===== Confirm Dialog =====
let _confirmCallback = null;
function showConfirm(message, onOk, okLabel) {
  document.getElementById('confirm-message').textContent = message;
  document.getElementById('confirm-ok-btn').textContent = okLabel || 'OK';
  _confirmCallback = onOk;
  openModal('modal-confirm');
}
document.getElementById('confirm-ok-btn').addEventListener('click', () => {
  closeModal('modal-confirm');
  if (_confirmCallback) { _confirmCallback(); _confirmCallback = null; }
});

// ===== Init =====
document.addEventListener('DOMContentLoaded', () => {
  loadData();
  renderCurrentTab();
});
