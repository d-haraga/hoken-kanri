// ===== Tab 3: 保険・費用管理 =====

function renderInsuranceTab() {
  const el = document.getElementById('tab-insurance');
  el.innerHTML = `
    <!-- 保険契約 -->
    <div class="card">
      <div class="flex justify-between items-center" style="margin-bottom:16px">
        <div class="card-title" style="margin:0">🛡️ 保険契約</div>
        <button class="btn btn-primary btn-sm" onclick="openInsuranceModal()">＋ 保険を追加</button>
      </div>
      ${renderInsuranceList()}
    </div>

    <!-- 回数券管理 -->
    <div class="card">
      <div class="flex justify-between items-center" style="margin-bottom:16px">
        <div class="card-title" style="margin:0">🎟️ 回数券管理</div>
        <button class="btn btn-primary btn-sm" onclick="openTicketModal()">＋ 回数券を追加</button>
      </div>
      ${renderTicketSection()}
    </div>

    <!-- 医療機関等 -->
    <div class="card">
      <div class="flex justify-between items-center" style="margin-bottom:16px">
        <div class="card-title" style="margin:0">🏥 医療機関等</div>
        <button class="btn btn-primary btn-sm" onclick="openClinicModal()">＋ 医療機関等を追加</button>
      </div>
      ${renderClinicSection()}
    </div>
  `;
}

// ===== 保険契約一覧 =====
function renderInsuranceList() {
  if (state.insurances.length === 0) {
    return `<div class="empty-state" style="padding:32px">
      <div class="empty-icon">🛡️</div>
      <div class="empty-text">保険契約が登録されていません</div>
    </div>`;
  }
  return `<div class="insurance-cards-grid">${state.insurances.map(ins => renderInsuranceCard(ins)).join('')}</div>`;
}

function renderInsuranceCard(ins) {
  const { totalPremium, coveragePerClaim } = calcInsurance(ins);
  const dl = insuranceDeadlineInfo(ins.contractEnd);
  const today = todayStr();
  const isExpired = ins.contractEnd && ins.contractEnd < today;

  const payLabel = ins.paymentType === 'monthly'
    ? `月払い（月額 ${fmtYen(totalPremium / 12)}）`
    : `年払い（${ins.paymentMonth || 1}月）`;

  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(ins.companyName || '')}`;
  const linkHref  = ins.companyUrl || searchUrl;
  const linkLabel = ins.companyUrl ? '🔗 公式HP' : '🔍 Google検索';

  let alertHtml = '';
  if (dl) {
    const color = dl.colorClass === 'text-negative' ? 'var(--danger)' : dl.colorClass === 'text-warning' ? 'var(--warning)' : 'var(--gray-400)';
    alertHtml = `<div style="font-size:11px;font-weight:600;color:${color};margin-top:6px">${escHtml(dl.text)}</div>`;
  }

  return `
    <div class="ins-card ${isExpired ? 'opacity-60' : ''}">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
        <div class="ins-card-name">${escHtml(ins.companyName)}</div>
        <span class="badge badge-closed">${escHtml(ins.insuranceType)}</span>
      </div>
      <div class="ins-premium-main">${fmtYen(totalPremium)} <span style="font-size:13px;font-weight:400;color:var(--gray-500)">/ 年</span></div>
      <div class="ins-premium-sub">1口 ${fmtYen(ins.premiumPerUnit)} × ${ins.units}口</div>
      <div class="ins-meta">
        <div>${escHtml(ins.coverageType)}・${fmtYen(coveragePerClaim)} / 回</div>
        <div>契約: ${escHtml(ins.contractStart)} 〜 ${escHtml(ins.contractEnd)}</div>
        <div>${payLabel}</div>
        ${ins.memo ? `<div style="color:var(--gray-400)">${escHtml(ins.memo)}</div>` : ''}
      </div>
      ${alertHtml}
      <div class="ins-links">
        <a href="${escHtml(linkHref)}" target="_blank" rel="noopener" class="ins-link">${linkLabel}</a>
      </div>
      <div class="ins-actions">
        <button class="btn btn-secondary btn-sm" onclick="openInsuranceModal('${ins.id}')">編集</button>
        <button class="btn btn-ghost btn-sm" onclick="confirmDeleteInsurance('${ins.id}')">🗑️</button>
      </div>
    </div>
  `;
}

// ===== 保険モーダル =====
function openInsuranceModal(id) {
  state.editingInsuranceId = id || null;
  const ins = id ? state.insurances.find(x => x.id === id) : null;

  document.getElementById('modal-insurance-title').textContent = ins ? '保険契約を編集' : '保険契約を追加';
  document.getElementById('ins-companyName').value     = ins ? (ins.companyName || '') : '';
  document.getElementById('ins-insuranceType').value   = ins ? (ins.insuranceType || '') : '';
  document.getElementById('ins-companyUrl').value      = ins ? (ins.companyUrl || '') : '';
  document.getElementById('ins-contractStart').value   = ins ? (ins.contractStart || '') : '';
  document.getElementById('ins-contractEnd').value     = ins ? (ins.contractEnd || '') : '';
  document.getElementById('ins-premiumPerUnit').value  = ins ? (ins.premiumPerUnit || '') : '';
  document.getElementById('ins-units').value           = ins ? (ins.units || '') : '';
  document.getElementById('ins-coverageType').value    = ins ? (ins.coverageType || '') : '';
  document.getElementById('ins-coveragePerUnit').value = ins ? (ins.coveragePerUnit || '') : '';
  document.getElementById('ins-memo').value            = ins ? (ins.memo || '') : '';

  const payType = ins ? (ins.paymentType || 'annual') : 'annual';
  document.getElementById('ins-paymentType').value = payType;
  document.querySelectorAll('#form-insurance .toggle-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.value === payType);
  });

  const currentMonth = new Date().getMonth() + 1;
  document.getElementById('ins-paymentMonth').value = ins ? (ins.paymentMonth || currentMonth) : currentMonth;

  updatePaymentMonthVisibility();
  updateInsuranceCalc();
  openModal('modal-insurance');
}

function setToggleIns(value, btn) {
  document.getElementById('ins-paymentType').value = value;
  const group = btn.closest('.toggle-group');
  if (group) group.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  updatePaymentMonthVisibility();
}

function updatePaymentMonthVisibility() {
  const payType = document.getElementById('ins-paymentType').value;
  document.getElementById('ins-paymentMonth-group').style.display = payType === 'annual' ? 'block' : 'none';
}

function updateInsuranceCalc() {
  const premium = parseFloat(document.getElementById('ins-premiumPerUnit').value) || 0;
  const units   = parseFloat(document.getElementById('ins-units').value) || 0;
  const coverage = parseFloat(document.getElementById('ins-coveragePerUnit').value) || 0;

  const premiumPreview  = document.getElementById('ins-premium-preview');
  const coveragePreview = document.getElementById('ins-coverage-preview');

  if (premium > 0 && units > 0) {
    premiumPreview.textContent  = `年間保険料合計: ${fmtYen(premium * units)}`;
    premiumPreview.style.display = 'block';
  } else {
    premiumPreview.style.display = 'none';
  }

  if (coverage > 0 && units > 0) {
    coveragePreview.textContent  = `1通院あたり給付見込額: ${fmtYen(coverage * units)}`;
    coveragePreview.style.display = 'block';
  } else {
    coveragePreview.style.display = 'none';
  }
}

function submitInsurance(e) {
  e.preventDefault();
  const data = {
    companyName:     document.getElementById('ins-companyName').value.trim(),
    insuranceType:   document.getElementById('ins-insuranceType').value,
    companyUrl:      document.getElementById('ins-companyUrl').value.trim(),
    contractStart:   document.getElementById('ins-contractStart').value,
    contractEnd:     document.getElementById('ins-contractEnd').value,
    paymentType:     document.getElementById('ins-paymentType').value,
    paymentMonth:    parseInt(document.getElementById('ins-paymentMonth').value),
    premiumPerUnit:  parseFloat(document.getElementById('ins-premiumPerUnit').value) || 0,
    units:           parseFloat(document.getElementById('ins-units').value) || 1,
    coverageType:    document.getElementById('ins-coverageType').value,
    coveragePerUnit: parseFloat(document.getElementById('ins-coveragePerUnit').value) || 0,
    memo:            document.getElementById('ins-memo').value.trim(),
  };

  if (state.editingInsuranceId) {
    const idx = state.insurances.findIndex(x => x.id === state.editingInsuranceId);
    if (idx !== -1) state.insurances[idx] = { ...state.insurances[idx], ...data };
  } else {
    state.insurances.push({ id: genId(), createdAt: new Date().toISOString(), ...data });
  }
  saveData();
  closeModal('modal-insurance');
  renderInsuranceTab();
}

function confirmDeleteInsurance(id) {
  const ins = state.insurances.find(x => x.id === id);
  if (!ins) return;
  showConfirm(`「${ins.companyName}」を削除しますか？`, () => {
    state.insurances = state.insurances.filter(x => x.id !== id);
    saveData();
    renderInsuranceTab();
  });
}

// ===== 回数券一覧 =====
function renderTicketSection() {
  if (state.tickets.length === 0) {
    return `<div class="empty-state" style="padding:24px">
      <div class="empty-icon">🎟️</div>
      <div class="empty-text">回数券が登録されていません</div>
    </div>`;
  }
  return `<div class="ticket-cards-grid">${state.tickets.map(t => renderTicketCard(t)).join('')}</div>`;
}

function renderTicketCard(t) {
  const d = calcTicketDerived(t);
  const clinic = state.clinics.find(c => c.id === t.clinicId);
  const pct = t.totalSessions > 0 ? Math.round((d.remainingSessions / t.totalSessions) * 100) : 0;
  const barColor = pct > 50 ? 'success' : pct > 20 ? 'warning' : 'danger';
  const mapUrl = clinic
    ? (clinic.mapUrl || `https://www.google.com/maps/search/${encodeURIComponent(clinic.name)}`)
    : '';

  return `
    <div class="ticket-card">
      <div class="ticket-card-name">${escHtml(t.name)}</div>
      <div style="font-size:12px;color:var(--gray-500);margin-bottom:8px">
        ${clinic ? escHtml(clinic.name) : '不明'} · 購入: ${escHtml(t.purchaseDate || '—')}
        ${t.expiryDate ? ` · 期限: ${escHtml(t.expiryDate)}` : ''}
      </div>
      <div class="ticket-sessions">
        <span>残: ${d.remainingSessions}回 / ${t.totalSessions}回</span>
        <span>${fmtYen(d.remainingAmount)}</span>
      </div>
      <div class="ticket-progress">
        <div class="progress-bar-wrap">
          <div class="progress-bar-fill ${barColor}" style="width:${pct}%"></div>
        </div>
      </div>
      <div style="font-size:11px;color:var(--gray-500)">1回 ${fmtYen(d.pricePerSession)} · 購入額 ${fmtYen(t.totalAmount)}</div>
      ${clinic && mapUrl ? `<div class="clinic-links" style="margin-top:6px">
        ${clinic.officialUrl ? `<a href="${escHtml(clinic.officialUrl)}" target="_blank" rel="noopener" class="clinic-link">🔗 公式HP</a>` : ''}
        <a href="${escHtml(mapUrl)}" target="_blank" rel="noopener" class="clinic-link">📍 マップ</a>
      </div>` : ''}
      <div class="ins-actions" style="margin-top:8px">
        <button class="btn btn-secondary btn-sm" onclick="openTicketModal('${t.id}')">編集</button>
        <button class="btn btn-ghost btn-sm" onclick="confirmDeleteTicket('${t.id}')">🗑️</button>
      </div>
    </div>
  `;
}

// ===== 回数券モーダル =====
function openTicketModal(id) {
  state.editingTicketId = id || null;
  const t = id ? state.tickets.find(x => x.id === id) : null;

  document.getElementById('modal-ticket-title').textContent = t ? '回数券を編集' : '回数券を追加';
  document.getElementById('ticket-name').value           = t ? t.name : '';
  document.getElementById('ticket-purchaseDate').value   = t ? (t.purchaseDate || '') : todayStr();
  document.getElementById('ticket-expiryDate').value     = t ? (t.expiryDate || '') : '';
  document.getElementById('ticket-totalSessions').value  = t ? t.totalSessions : '';
  document.getElementById('ticket-totalAmount').value    = t ? t.totalAmount : '';

  const clinicSel = document.getElementById('ticket-clinicId');
  clinicSel.innerHTML = '<option value="">選択してください</option>' +
    state.clinics.map(c => `<option value="${c.id}" ${t && t.clinicId === c.id ? 'selected' : ''}>${escHtml(c.name)}</option>`).join('');

  updateTicketCalc();
  openModal('modal-ticket');
}

function updateTicketCalc() {
  const sessions = parseFloat(document.getElementById('ticket-totalSessions').value) || 0;
  const amount   = parseFloat(document.getElementById('ticket-totalAmount').value) || 0;
  const preview  = document.getElementById('ticket-price-preview');
  if (sessions > 0 && amount > 0) {
    preview.textContent = `1回あたり: ${fmtYen(amount / sessions)}`;
    preview.style.display = 'block';
  } else {
    preview.style.display = 'none';
  }
}

function submitTicket(e) {
  e.preventDefault();
  const data = {
    name:          document.getElementById('ticket-name').value.trim(),
    clinicId:      document.getElementById('ticket-clinicId').value,
    purchaseDate:  document.getElementById('ticket-purchaseDate').value,
    expiryDate:    document.getElementById('ticket-expiryDate').value,
    totalSessions: parseInt(document.getElementById('ticket-totalSessions').value) || 0,
    totalAmount:   parseFloat(document.getElementById('ticket-totalAmount').value) || 0,
  };
  if (!data.name || !data.totalSessions) return;

  if (state.editingTicketId) {
    const idx = state.tickets.findIndex(x => x.id === state.editingTicketId);
    if (idx !== -1) state.tickets[idx] = { ...state.tickets[idx], ...data };
  } else {
    state.tickets.push({ id: genId(), createdAt: new Date().toISOString(), ...data });
  }
  saveData();
  closeModal('modal-ticket');
  renderInsuranceTab();
}

function confirmDeleteTicket(id) {
  const t = state.tickets.find(x => x.id === id);
  if (!t) return;
  showConfirm(`「${t.name}」を削除しますか？`, () => {
    state.tickets = state.tickets.filter(x => x.id !== id);
    saveData();
    renderInsuranceTab();
  });
}

// ===== 医療機関一覧 =====
function renderClinicSection() {
  if (state.clinics.length === 0) {
    return `<div class="empty-state" style="padding:24px">
      <div class="empty-icon">🏥</div>
      <div class="empty-text">医療機関等が登録されていません</div>
    </div>`;
  }
  return `<div class="clinic-cards-grid">${state.clinics.map(c => renderClinicCard(c)).join('')}</div>`;
}

function renderClinicCard(c) {
  const visitCount  = state.visits.filter(v => v.clinicId === c.id).length;
  const lastVisit   = state.visits.filter(v => v.clinicId === c.id).sort((a, b) => (b.visitDate || '').localeCompare(a.visitDate || ''))[0];
  const mapUrl      = c.mapUrl || `https://www.google.com/maps/search/${encodeURIComponent(c.name)}`;

  return `
    <div class="clinic-card">
      <div class="clinic-card-name">${escHtml(c.name)}</div>
      <div class="clinic-links">
        ${c.officialUrl ? `<a href="${escHtml(c.officialUrl)}" target="_blank" rel="noopener" class="clinic-link">🔗 公式HP</a>` : ''}
        <a href="${escHtml(mapUrl)}" target="_blank" rel="noopener" class="clinic-link">📍 マップ</a>
      </div>
      <div style="font-size:12px;color:var(--gray-500)">
        通院 ${visitCount}回
        ${lastVisit ? `・最終: ${escHtml(lastVisit.visitDate)}` : ''}
      </div>
      <div class="ins-actions" style="margin-top:8px">
        <button class="btn btn-secondary btn-sm" onclick="openClinicModal('${c.id}')">編集</button>
        <button class="btn btn-ghost btn-sm" onclick="confirmDeleteClinic('${c.id}')">🗑️</button>
      </div>
    </div>
  `;
}

// ===== 医療機関モーダル =====
function openClinicModal(id) {
  state.editingClinicId = id || null;
  const c = id ? state.clinics.find(x => x.id === id) : null;

  document.getElementById('modal-clinic-title').textContent = c ? '医療機関等を編集' : '医療機関等を追加';
  document.getElementById('clinic-name').value        = c ? c.name : '';
  document.getElementById('clinic-officialUrl').value = c ? (c.officialUrl || '') : '';
  document.getElementById('clinic-mapUrl').value      = c ? (c.mapUrl || '') : '';

  openModal('modal-clinic');
}

function submitClinic(e) {
  e.preventDefault();
  const data = {
    name:        document.getElementById('clinic-name').value.trim(),
    officialUrl: document.getElementById('clinic-officialUrl').value.trim(),
    mapUrl:      document.getElementById('clinic-mapUrl').value.trim(),
  };
  if (!data.name) return;

  if (state.editingClinicId) {
    const idx = state.clinics.findIndex(x => x.id === state.editingClinicId);
    if (idx !== -1) state.clinics[idx] = { ...state.clinics[idx], ...data };
  } else {
    state.clinics.push({ id: genId(), createdAt: new Date().toISOString(), ...data });
  }
  saveData();
  closeModal('modal-clinic');
  renderInsuranceTab();
}

function confirmDeleteClinic(id) {
  const c = state.clinics.find(x => x.id === id);
  if (!c) return;
  showConfirm(`「${c.name}」を削除しますか？`, () => {
    state.clinics = state.clinics.filter(x => x.id !== id);
    saveData();
    renderInsuranceTab();
  });
}
