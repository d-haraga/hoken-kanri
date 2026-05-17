// ===== Tab 2: 案件・受診記録 =====

function renderCasesTab() {
  const el = document.getElementById('tab-cases');
  el.innerHTML = `
    <div class="cases-layout">
      <div class="cases-sidebar">
        <div class="sidebar-header">
          <div class="section-title">📋 案件一覧</div>
          <button class="btn btn-primary btn-sm" onclick="openCaseModal()">＋ 案件を追加</button>
        </div>
        <div id="case-list">${renderCaseList()}</div>
      </div>
      <div class="cases-main" id="case-detail">
        ${state.selectedCaseId ? renderCaseDetail(state.selectedCaseId) : renderCaseDetailEmpty()}
      </div>
    </div>
  `;
}

// ===== 案件一覧 =====
function renderCaseList() {
  if (state.cases.length === 0) {
    return `<div class="empty-state" style="padding:32px 12px">
      <div class="empty-icon">📋</div>
      <div class="empty-text">案件がありません</div>
    </div>`;
  }
  const sorted = [...state.cases].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
    return (b.onsetDate || '').localeCompare(a.onsetDate || '');
  });
  return sorted.map(c => {
    const totals = calcCaseTotals(c.id);
    const isSelected = c.id === state.selectedCaseId;
    const dl = c.status === 'active' ? deadlineInfo(c.onsetDate) : null;
    return `
      <div class="case-list-item ${isSelected ? 'selected' : ''}" onclick="selectCase('${c.id}')">
        <div class="case-list-top">
          <span class="badge ${c.status === 'active' ? 'badge-active' : 'badge-closed'}">${c.status === 'active' ? '治療中' : '完了'}</span>
          <span class="case-list-name">${escHtml(c.name)}</span>
        </div>
        ${dl ? `<div class="case-list-dl ${dl.colorClass}" style="font-size:11px;margin-top:2px">${dl.text}</div>` : ''}
        <div class="case-list-meta">
          <span>${c.onsetDate || '—'} · ${totals.visitCount}回</span>
          <span class="${totals.balance >= 0 ? 'text-positive' : 'text-negative'}">${fmtBal(totals.balance)}</span>
        </div>
      </div>
    `;
  }).join('');
}

function selectCase(id) {
  state.selectedCaseId = id;
  document.getElementById('case-list').innerHTML = renderCaseList();
  document.getElementById('case-detail').innerHTML = renderCaseDetail(id);
}

function renderCaseDetailEmpty() {
  return `<div class="empty-state" style="padding:80px 20px">
    <div class="empty-icon">👈</div>
    <div class="empty-text">左の一覧から案件を選択してください</div>
  </div>`;
}

// ===== 案件詳細 =====
function renderCaseDetail(caseId) {
  const c = state.cases.find(x => x.id === caseId);
  if (!c) return renderCaseDetailEmpty();

  ensureClaimsForCase(caseId);

  const totals  = calcCaseTotals(caseId);
  const dl      = c.status === 'active' ? deadlineInfo(c.onsetDate) : null;
  const balClass = totals.balance >= 0 ? 'text-positive' : 'text-negative';

  const metaParts = [];
  if (c.where) metaParts.push(`📍 ${escHtml(c.where)}`);
  if (c.what)  metaParts.push(`🏃 ${escHtml(c.what)}`);

  const caseVisits = state.visits
    .filter(v => v.caseId === caseId)
    .sort((a, b) => (b.visitDate || '').localeCompare(a.visitDate || ''));

  return `
    <div class="card">
      <!-- 案件ヘッダー -->
      <div class="case-detail-header">
        <div>
          <div class="flex items-center gap-8" style="margin-bottom:4px">
            <h2 class="case-detail-title">${escHtml(c.name)}</h2>
            <span class="badge ${c.status === 'active' ? 'badge-active' : 'badge-closed'}">${c.status === 'active' ? '治療中' : '完了'}</span>
          </div>
          ${metaParts.length ? `<div class="case-meta-text">${metaParts.join('　')}</div>` : ''}
          ${c.how ? `<div class="case-meta-text" style="margin-top:2px">💬 ${escHtml(c.how)}</div>` : ''}
          ${dl ? `<div class="deadline-badge ${dl.colorClass}" style="margin-top:6px">⏰ ${dl.text}（期限: ${dl.deadline}）</div>` : ''}
        </div>
        <div class="flex gap-8">
          <button class="btn btn-secondary btn-sm" onclick="openCaseModal('${c.id}')">編集</button>
          <button class="btn btn-ghost btn-sm" onclick="confirmDeleteCase('${c.id}')">🗑️</button>
        </div>
      </div>

      <!-- 案件収支サマリー -->
      <div class="metrics-grid-4" style="margin-bottom:20px">
        <div class="metric-box">
          <div class="metric-label">診療費累計</div>
          <div class="metric-value text-negative">${fmtYen(totals.visitExpense)}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">給付見込額累計</div>
          <div class="metric-value text-positive">${fmtYen(totals.benefit)}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">案件収支</div>
          <div class="metric-value ${balClass}">${fmtBal(totals.balance)}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">通院回数</div>
          <div class="metric-value">${totals.visitCount}回</div>
        </div>
      </div>
      ${totals.ticketSessions > 0 ? `
        <div class="ticket-summary-row">
          <span>🎟️ 回数券消化: ${totals.ticketSessions}回 / ${fmtYen(totals.ticketAmount)}</span>
          <span>実質収支: <strong class="${totals.realBalance >= 0 ? 'text-positive' : 'text-negative'}">${fmtBal(totals.realBalance)}</strong></span>
        </div>
      ` : ''}

      <!-- 請求管理セクション -->
      ${renderClaimsSection(caseId)}

      <!-- 受診記録 -->
      <div class="section-divider"></div>
      <div class="flex justify-between items-center" style="margin-bottom:12px">
        <div class="card-title" style="margin:0">受診記録（${caseVisits.length}件）</div>
        <button class="btn btn-primary btn-sm" onclick="openVisitModal('${caseId}')">＋ 受診を追加</button>
      </div>
      ${caseVisits.length === 0
        ? `<div class="empty-state" style="padding:24px"><div class="empty-text">受診記録がありません</div></div>`
        : `<div class="table-wrap"><table class="data-table">
            <thead><tr>
              <th>受診日</th><th>医療機関</th><th>診療区分</th>
              <th>出費</th><th>給付見込額</th><th>メモ</th><th></th>
            </tr></thead>
            <tbody>${caseVisits.map(v => renderVisitRow(v)).join('')}</tbody>
          </table></div>`
      }
    </div>
  `;
}

// ===== 請求管理セクション =====
function renderClaimsSection(caseId) {
  const c = state.cases.find(x => x.id === caseId);
  const caseClaims = state.claims.filter(cl => cl.caseId === caseId);
  if (caseClaims.length === 0) return '';

  const statusLabels = {
    unclaimed: '未請求',
    claimed:   '請求済',
    received:  '受取済',
    skip:      '請求しない',
  };
  const statusColors = {
    unclaimed: 'badge-closed',
    claimed:   'badge-warning',
    received:  'badge-active',
    skip:      'badge-skip',
  };

  const rows = caseClaims.map(cl => {
    const ins = state.insurances.find(i => i.id === cl.insuranceId);
    const insName = ins ? `${escHtml(ins.companyName)}（${escHtml(ins.insuranceType)}）` : '不明';
    const expected = calcClaimExpected(caseId, cl.insuranceId);
    const diff = cl.actualAmount != null ? cl.actualAmount - expected : null;
    return `
      <tr>
        <td>${insName}</td>
        <td><input type="date" class="table-input" value="${escHtml(cl.claimDate || '')}" onchange="updateClaim('${cl.id}','claimDate',this.value)"></td>
        <td><input type="date" class="table-input" value="${escHtml(cl.receiptDate || '')}" onchange="updateClaim('${cl.id}','receiptDate',this.value)"></td>
        <td><input type="text" class="table-input" placeholder="口座名義・銀行名" value="${escHtml(cl.bankAccount || '')}" onchange="updateClaim('${cl.id}','bankAccount',this.value)"></td>
        <td class="text-right text-positive">${fmtYen(expected)}</td>
        <td><input type="number" class="table-input text-right" placeholder="未入力" value="${cl.actualAmount != null ? cl.actualAmount : ''}" onchange="updateClaim('${cl.id}','actualAmount',this.value)"></td>
        <td class="text-right ${diff == null ? '' : diff >= 0 ? 'text-positive' : 'text-negative'}">${diff == null ? '—' : fmtBal(diff)}</td>
        <td>
          <select class="table-select" onchange="updateClaimStatus('${cl.id}',this.value)">
            ${['unclaimed','claimed','received','skip'].map(s =>
              `<option value="${s}" ${cl.claimStatus === s ? 'selected' : ''}>${statusLabels[s]}</option>`
            ).join('')}
          </select>
        </td>
      </tr>
    `;
  }).join('');

  return `
    <div class="section-divider"></div>
    <div class="card-title">📄 請求管理</div>
    <div class="table-wrap" style="margin-bottom:8px">
      <table class="data-table claims-table">
        <thead><tr>
          <th>保険会社</th><th>請求日</th><th>受取日</th><th>受取口座</th>
          <th class="text-right">給付見込額</th><th class="text-right">実受取額</th>
          <th class="text-right">差額</th><th>ステータス</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function updateClaim(claimId, field, value) {
  const cl = state.claims.find(c => c.id === claimId);
  if (!cl) return;
  if (field === 'actualAmount') {
    cl.actualAmount = value === '' ? null : parseFloat(value);
  } else {
    cl[field] = value;
  }
  saveData();
  checkCaseCompletion(cl.caseId);
}

function updateClaimStatus(claimId, value) {
  const cl = state.claims.find(c => c.id === claimId);
  if (!cl) return;
  cl.claimStatus = value;
  saveData();
  checkCaseCompletion(cl.caseId);
  // テーブルのバッジだけ更新
  const sel = document.querySelector(`[data-claim-id="${claimId}"] .claim-status-badge`);
}

function checkCaseCompletion(caseId) {
  const c = state.cases.find(x => x.id === caseId);
  if (!c || c.status !== 'active') return;
  const caseClaims = state.claims.filter(cl => cl.caseId === caseId && cl.claimStatus !== 'skip');
  const allClaimed = caseClaims.length > 0 && caseClaims.every(cl => cl.claimDate);
  if (allClaimed) {
    showConfirm('全ての保険会社への請求日が入力されました。この案件を「完了」にしますか？', () => {
      c.status = 'closed';
      c.closedDate = todayStr();
      saveData();
      selectCase(caseId);
    }, '完了にする');
  }
}

// ===== 受診記録行 =====
function renderVisitRow(v) {
  const clinic = state.clinics.find(c => c.id === v.clinicId);
  const clinicName = clinic ? clinic.name : (v.clinicName || '—');
  const expense = calcVisitExpense(v);
  const diagLabels = { hoken: '保険診療', jiyu: '自由診療', both: '保険＋自由' };
  return `
    <tr>
      <td>${v.visitDate || '—'}</td>
      <td>${escHtml(clinicName)}</td>
      <td><span class="badge badge-closed">${diagLabels[v.diagnosisType] || '—'}</span></td>
      <td class="text-right text-negative">${fmtYen(expense)}</td>
      <td class="text-right text-positive">${fmtYen(v.expectedBenefit || 0)}</td>
      <td class="text-muted" style="max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(v.memo || '')}</td>
      <td>
        <button class="btn btn-ghost btn-sm btn-icon" onclick="openVisitModal('${v.caseId}','${v.id}')" title="編集">✏️</button>
        <button class="btn btn-ghost btn-sm btn-icon" onclick="confirmDeleteVisit('${v.id}')" title="削除">🗑️</button>
      </td>
    </tr>
  `;
}

// ===== 案件モーダル =====
function openCaseModal(id) {
  state.editingCaseId = id || null;
  const c = id ? state.cases.find(x => x.id === id) : null;

  document.getElementById('modal-case-title').textContent = c ? '案件を編集' : '案件を追加';
  document.getElementById('case-name').value       = c ? c.name : '';
  document.getElementById('case-onsetDate').value  = c ? (c.onsetDate || '') : '';
  document.getElementById('case-where').value      = c ? (c.where || '') : '';
  document.getElementById('case-what').value       = c ? (c.what || '') : '';
  document.getElementById('case-how').value        = c ? (c.how || '') : '';
  document.getElementById('case-closedDate').value = c ? (c.closedDate || '') : '';

  const status = c ? c.status : 'active';
  document.getElementById('case-status').value = status;
  document.querySelectorAll('#case-status-toggle .toggle-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.value === status);
  });
  document.getElementById('case-closedDate-group').style.display = status === 'closed' ? 'block' : 'none';

  openModal('modal-case');
}

function submitCase(e) {
  e.preventDefault();
  const status = document.getElementById('case-status').value;
  const data = {
    name:       document.getElementById('case-name').value.trim(),
    onsetDate:  document.getElementById('case-onsetDate').value,
    where:      document.getElementById('case-where').value.trim(),
    what:       document.getElementById('case-what').value.trim(),
    how:        document.getElementById('case-how').value.trim(),
    status,
    closedDate: status === 'closed' ? document.getElementById('case-closedDate').value : null,
  };
  if (!data.name || !data.onsetDate) return;

  if (state.editingCaseId) {
    const idx = state.cases.findIndex(c => c.id === state.editingCaseId);
    if (idx !== -1) state.cases[idx] = { ...state.cases[idx], ...data };
  } else {
    const newCase = { id: genId(), createdAt: new Date().toISOString(), ...data };
    state.cases.push(newCase);
    state.selectedCaseId = newCase.id;
  }
  saveData();
  closeModal('modal-case');
  renderCasesTab();
}

function confirmDeleteCase(id) {
  const c = state.cases.find(x => x.id === id);
  if (!c) return;
  showConfirm(`「${c.name}」と関連する受診記録・請求管理をすべて削除しますか？`, () => {
    state.cases   = state.cases.filter(x => x.id !== id);
    state.visits  = state.visits.filter(v => v.caseId !== id);
    state.claims  = state.claims.filter(cl => cl.caseId !== id);
    if (state.selectedCaseId === id) state.selectedCaseId = null;
    saveData();
    renderCasesTab();
  });
}

// ===== 受診モーダル =====
function openVisitModal(caseId, visitId) {
  const isNew = !visitId;
  state.editingVisitId = visitId || genId();
  state.editingVisitCaseId = caseId;

  const c = state.cases.find(x => x.id === caseId);
  const v = visitId ? state.visits.find(x => x.id === visitId) : null;

  document.getElementById('modal-visit-title').textContent = isNew ? '受診を追加' : '受診記録を編集';
  document.getElementById('visit-editingId').value = state.editingVisitId;
  document.getElementById('visit-caseId').value    = caseId;

  // 発症日の取得（保険の絞り込みに使用）
  const onsetDate = c ? c.onsetDate : null;

  // 前回値を取得
  let autofill = null;
  if (isNew && caseId) {
    autofill = getAutofillData(caseId, null);
  }

  // 受診日
  document.getElementById('visit-visitDate').value = v ? v.visitDate : todayStr();

  // 医療機関
  document.getElementById('visit-clinicId').value  = v ? (v.clinicId || '') : '';
  document.getElementById('visit-clinicId').dataset.autofill = autofill ? (autofill.clinicId || '') : '';
  renderClinicOptions('visit-clinicId', v ? v.clinicId : (autofill ? autofill.clinicId : null));

  // 診療区分
  const diagType = v ? v.diagnosisType : (autofill ? autofill.diagnosisType : 'hoken');
  document.getElementById('visit-diagnosisType').value = diagType;
  document.querySelectorAll('#visit-diagnosisType-toggle .toggle-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.value === diagType);
  });

  // 保険診療費
  document.getElementById('visit-hokenFeeTotal').value      = v ? (v.hokenFeeTotal ?? '') : (autofill ? (autofill.hokenFeeTotal ?? '') : '');
  document.getElementById('visit-hokenFeeInsured').value    = v ? (v.hokenFeeInsured ?? '') : (autofill ? (autofill.hokenFeeInsured ?? '') : '');
  document.getElementById('visit-hokenFeeNonInsured').value = v ? (v.hokenFeeNonInsured ?? '') : (autofill ? (autofill.hokenFeeNonInsured ?? '') : '');

  // 自由診療
  const jiyuType = v ? (v.jiyuPaymentType || 'direct') : 'direct';
  document.getElementById('visit-jiyuPaymentType').value = jiyuType;
  document.querySelectorAll('#visit-jiyuType-toggle .toggle-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.value === jiyuType);
  });
  document.getElementById('visit-jiyuDirectFee').value = v ? (v.jiyuDirectFee || '') : '';
  renderTicketOptions('visit-ticketId', v ? v.ticketId : null);

  // 保険選択（発症日時点で有効な保険のみ）
  renderClaimedInsurances(v ? (v.claimedInsurances || []) : (autofill ? (autofill.claimedInsurances || []) : []), onsetDate);

  // メモ
  document.getElementById('visit-memo').value = v ? (v.memo || '') : '';

  // 表示切り替え
  updateVisitFormSections();

  // 前回値インジケーター
  if (isNew && autofill) {
    document.getElementById('visit-autofill-notice').style.display = 'block';
    document.getElementById('visit-autofill-notice').textContent = '前回と同じ値を引き継ぎました';
  } else {
    document.getElementById('visit-autofill-notice').style.display = 'none';
  }

  openModal('modal-visit');
}

function getAutofillData(caseId, clinicId) {
  // 同じ案件×同じ医療機関 → 同じ医療機関 の優先順位
  const caseVisits = state.visits.filter(v => v.caseId === caseId)
    .sort((a, b) => (b.visitDate || '').localeCompare(a.visitDate || ''));

  let target = null;
  if (clinicId) {
    target = caseVisits.find(v => v.clinicId === clinicId);
    if (!target) target = state.visits.filter(v => v.clinicId === clinicId)
      .sort((a, b) => (b.visitDate || '').localeCompare(a.visitDate || ''))[0];
  } else {
    target = caseVisits[0];
  }
  return target || null;
}

function renderClinicOptions(selectId, selectedId) {
  const sel = document.getElementById(selectId);
  sel.innerHTML = '<option value="">選択してください</option>' +
    state.clinics.map(c =>
      `<option value="${c.id}" ${c.id === selectedId ? 'selected' : ''}>${escHtml(c.name)}</option>`
    ).join('');
}

function renderTicketOptions(selectId, selectedId) {
  const sel = document.getElementById(selectId);
  sel.innerHTML = '<option value="">使用しない</option>' +
    state.tickets
      .map(t => ({ t, d: calcTicketDerived(t) }))
      .filter(({ d, t }) => d.remainingSessions > 0 || t.id === selectedId)
      .map(({ t, d }) =>
        `<option value="${t.id}" ${t.id === selectedId ? 'selected' : ''}>${escHtml(t.name)}（残${d.remainingSessions}回 / ${fmtYen(d.pricePerSession)}/回）</option>`
      ).join('');
}

function renderClaimedInsurances(selectedIds, onsetDate) {
  const container = document.getElementById('visit-claimed-insurances');
  const activeIns = getActiveInsurancesForDate(onsetDate);
  if (activeIns.length === 0) {
    container.innerHTML = '<span class="text-muted text-sm">発症日時点で有効な保険がありません</span>';
    return;
  }
  container.innerHTML = activeIns.map(ins => {
    const { coveragePerClaim } = calcInsurance(ins);
    const checked = selectedIds.includes(ins.id);
    return `<label class="checkbox-label">
      <input type="checkbox" class="visit-ins-cb" value="${ins.id}" ${checked ? 'checked' : ''}
        onchange="updateExpectedBenefit()">
      <span>${escHtml(ins.companyName)}（${escHtml(ins.coverageType)}・${fmtYen(coveragePerClaim)}/回）</span>
    </label>`;
  }).join('');
  updateExpectedBenefit();
}

function updateExpectedBenefit() {
  const ids = Array.from(document.querySelectorAll('.visit-ins-cb:checked')).map(cb => cb.value);
  const benefit = calcExpectedBenefit(ids);
  document.getElementById('visit-expected-benefit').textContent = fmtYen(benefit);
}

function updateVisitFormSections() {
  const diag = document.getElementById('visit-diagnosisType').value;
  const jiyu = document.getElementById('visit-jiyuPaymentType').value;
  document.getElementById('visit-hoken-section').style.display = (diag === 'hoken' || diag === 'both') ? 'block' : 'none';
  document.getElementById('visit-jiyu-section').style.display  = (diag === 'jiyu'  || diag === 'both') ? 'block' : 'none';
  document.getElementById('visit-jiyu-ticket').style.display   = jiyu === 'ticket' ? 'block' : 'none';
  document.getElementById('visit-jiyu-direct').style.display   = jiyu === 'direct' ? 'block' : 'none';
}

function setToggleVisit(hiddenId, value, btn) {
  document.getElementById(hiddenId).value = value;
  const group = btn.closest('.toggle-group');
  if (group) group.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  updateVisitFormSections();
}

function onClinicChange() {
  const clinicId = document.getElementById('visit-clinicId').value;
  const caseId   = document.getElementById('visit-caseId').value;
  if (!clinicId) return;
  const autofill = getAutofillData(caseId, clinicId);
  if (!autofill) return;
  document.getElementById('visit-hokenFeeTotal').value      = autofill.hokenFeeTotal ?? '';
  document.getElementById('visit-hokenFeeInsured').value    = autofill.hokenFeeInsured ?? '';
  document.getElementById('visit-hokenFeeNonInsured').value = autofill.hokenFeeNonInsured ?? '';
  const diagType = autofill.diagnosisType || 'hoken';
  document.getElementById('visit-diagnosisType').value = diagType;
  document.querySelectorAll('#visit-diagnosisType-toggle .toggle-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.value === diagType);
  });

  const c = state.cases.find(x => x.id === caseId);
  renderClaimedInsurances(autofill.claimedInsurances || [], c ? c.onsetDate : null);
  updateVisitFormSections();
  document.getElementById('visit-autofill-notice').style.display = 'block';
  document.getElementById('visit-autofill-notice').textContent = `${escHtml(state.clinics.find(c=>c.id===clinicId)?.name || '')}の前回値を引き継ぎました`;
}

function onHokenTotalInput() {
  // 合計変更時に内訳ノーティスを非表示
  document.getElementById('visit-hoken-breakdown-notice').style.display = 'none';
}

function onHokenBreakdownInput() {
  const ins = parseFloat(document.getElementById('visit-hokenFeeInsured').value) || 0;
  const non = parseFloat(document.getElementById('visit-hokenFeeNonInsured').value) || 0;
  if (ins > 0 || non > 0) {
    document.getElementById('visit-hokenFeeTotal').value = ins + non;
    document.getElementById('visit-hoken-breakdown-notice').style.display = 'block';
  }
}

function toggleHokenBreakdown() {
  const bd = document.getElementById('visit-hoken-breakdown');
  const isOpen = bd.style.display !== 'none';
  bd.style.display = isOpen ? 'none' : 'block';
  document.getElementById('hoken-breakdown-toggle-btn').textContent =
    isOpen ? '▶ 健康保険分 / 保険外分を内訳入力（任意）' : '▼ 健康保険分 / 保険外分を内訳入力（任意）';
}

function submitVisit(e) {
  e.preventDefault();
  const caseId      = document.getElementById('visit-caseId').value;
  const visitDate   = document.getElementById('visit-visitDate').value;
  const clinicId    = document.getElementById('visit-clinicId').value;
  if (!visitDate || !clinicId) return;

  const hokenFeeTotal     = parseFloat(document.getElementById('visit-hokenFeeTotal').value);
  const hokenFeeInsured   = parseFloat(document.getElementById('visit-hokenFeeInsured').value);
  const hokenFeeNonIns    = parseFloat(document.getElementById('visit-hokenFeeNonInsured').value);
  const jiyuPaymentType   = document.getElementById('visit-jiyuPaymentType').value;
  const jiyuDirectFee     = parseFloat(document.getElementById('visit-jiyuDirectFee').value);
  const ticketId          = document.getElementById('visit-ticketId').value;
  const claimedInsurances = Array.from(document.querySelectorAll('.visit-ins-cb:checked')).map(cb => cb.value);
  const expectedBenefit   = calcExpectedBenefit(claimedInsurances);
  const memo              = document.getElementById('visit-memo').value.trim();

  const clinic = state.clinics.find(c => c.id === clinicId);

  const data = {
    caseId,
    visitDate,
    clinicId,
    clinicName: clinic ? clinic.name : '',
    diagnosisType:      document.getElementById('visit-diagnosisType').value,
    hokenFeeTotal:      isNaN(hokenFeeTotal)   ? 0    : hokenFeeTotal,
    hokenFeeInsured:    isNaN(hokenFeeInsured)  ? null : hokenFeeInsured,
    hokenFeeNonInsured: isNaN(hokenFeeNonIns)   ? null : hokenFeeNonIns,
    jiyuPaymentType,
    jiyuDirectFee: isNaN(jiyuDirectFee) ? 0 : jiyuDirectFee,
    ticketId: jiyuPaymentType === 'ticket' ? ticketId : null,
    claimedInsurances,
    expectedBenefit,
    memo,
  };

  const existingIdx = state.visits.findIndex(v => v.id === state.editingVisitId);
  if (existingIdx !== -1) {
    state.visits[existingIdx] = { ...state.visits[existingIdx], ...data };
  } else {
    state.visits.push({ id: state.editingVisitId, createdAt: new Date().toISOString(), ...data });
  }

  // claimレコードを自動生成
  ensureClaimsForCase(caseId);

  saveData();
  closeModal('modal-visit');
  selectCase(caseId);
}

function confirmDeleteVisit(visitId) {
  showConfirm('この受診記録を削除しますか？', () => {
    const v = state.visits.find(x => x.id === visitId);
    const caseId = v ? v.caseId : state.selectedCaseId;
    state.visits = state.visits.filter(x => x.id !== visitId);
    // claim の expected は visits から動的計算なので再保存のみ
    saveData();
    if (caseId) selectCase(caseId);
  });
}

// ===== Case status toggle =====
function setToggleCase(value, btn) {
  document.getElementById('case-status').value = value;
  const group = btn.closest('.toggle-group');
  if (group) group.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('case-closedDate-group').style.display = value === 'closed' ? 'block' : 'none';
}
