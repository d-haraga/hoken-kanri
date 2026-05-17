// ===== Tab 1: ダッシュボード =====

function renderDashboardTab() {
  const totals      = calcTotals();
  const activeCount = state.cases.filter(c => c.status === 'active').length;
  const closedCount = state.cases.filter(c => c.status === 'closed').length;
  const totalCount  = state.cases.length;

  const el = document.getElementById('tab-dashboard');
  if (!el) return;

  el.innerHTML = `
    <!-- メトリクスカード（4枚グリッド） -->
    <div class="metrics-grid">
      <!-- 案件数 -->
      <div class="metric-card">
        <div class="metric-label">案件数</div>
        <div class="metric-value">${totalCount}<span class="metric-unit">件</span></div>
        <div class="metric-sub">
          <span style="color:var(--color-success,#10B981)">治療中 ${activeCount}件</span>
          <span style="color:var(--color-gray-400,#9CA3AF)"> / 完了 ${closedCount}件</span>
        </div>
      </div>

      <!-- 出費累計 -->
      <div class="metric-card">
        <div class="metric-label">出費累計</div>
        <div class="metric-value text-negative">${fmtYen(totals.totalExpense)}</div>
        <div class="metric-sub">保険料・診療費・回数券</div>
      </div>

      <!-- 給付見込額累計 -->
      <div class="metric-card">
        <div class="metric-label">給付見込額累計</div>
        <div class="metric-value text-positive">${fmtYen(totals.benefitTotal)}</div>
        <div class="metric-sub">全受診記録の合計</div>
      </div>

      <!-- 収支累計（ハイライト） -->
      <div class="metric-card highlight">
        <div class="metric-label">収支累計（見込）</div>
        <div class="metric-value ${totals.balance >= 0 ? 'text-positive' : 'text-negative'}">${fmtBal(totals.balance)}</div>
        <div class="metric-sub">給付見込額 − 出費</div>
      </div>
    </div>

    <!-- 出費の内訳（横棒グラフ） -->
    ${renderExpenseBreakdown(totals)}

    <!-- 案件別収支カード一覧 -->
    <div class="card">
      <div class="card-title">案件別収支</div>
      ${renderCaseCardGrid()}
    </div>
  `;
}

// ===== 出費の内訳 =====
function renderExpenseBreakdown(totals) {
  if (!totals.totalExpense || totals.totalExpense === 0) return '';

  const total = totals.totalExpense;

  function pct(val) {
    return Math.round((val / total) * 100);
  }

  return `
    <div class="card">
      <div class="card-title">出費の内訳</div>
      <div style="display:flex;flex-direction:column;gap:10px">
        ${renderExpenseBar('保険料',           totals.premiumTotal,   pct(totals.premiumTotal),   '#6366F1')}
        ${renderExpenseBar('保険診療費',        totals.hokenFeeTotal,  pct(totals.hokenFeeTotal),  '#F87171')}
        ${renderExpenseBar('自由診療費',        totals.jiyuFeeTotal,   pct(totals.jiyuFeeTotal),   '#FB923C')}
        ${renderExpenseBar('回数券購入額',      totals.ticketTotal,    pct(totals.ticketTotal),    '#EF4444')}
      </div>
    </div>
  `;
}

function renderExpenseBar(label, amount, pctVal, color) {
  return `
    <div>
      <div style="display:flex;justify-content:space-between;margin-bottom:4px">
        <span style="font-size:13px;color:var(--color-gray-600,#4B5563)">${label}</span>
        <span style="font-size:13px;font-weight:600">${fmtYen(amount)}</span>
      </div>
      <div class="progress-bar-wrap">
        <div class="progress-bar-fill" style="width:${pctVal}%;background:${color}"></div>
      </div>
    </div>
  `;
}

// ===== 案件カードグリッド =====
function renderCaseCardGrid() {
  if (state.cases.length === 0) {
    return `
      <div class="empty-state">
        <div class="empty-icon">📋</div>
        <div class="empty-text">案件がまだ登録されていません<br>「案件・受診記録」タブから登録できます</div>
      </div>
    `;
  }

  // 治療中→完了、発症日降順
  const sorted = [...state.cases].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
    const dA = a.onsetDate || '';
    const dB = b.onsetDate || '';
    return dB.localeCompare(dA);
  });

  return `<div class="case-cards-grid">${sorted.map(c => renderDashboardCaseCard(c)).join('')}</div>`;
}

// ===== 案件カード1枚 =====
function renderDashboardCaseCard(c) {
  const totals    = calcCaseTotals(c.id);
  const isActive  = c.status === 'active';
  const caseIdEsc = escHtml(c.id);

  // ヘッダー行
  const badgeClass = isActive ? 'badge-active' : 'badge-closed';
  const badgeText  = isActive ? '治療中' : '完了';

  // 発症状況
  const metaParts = [];
  if (c.where) metaParts.push(`📍 ${escHtml(c.where)}`);
  if (c.what)  metaParts.push(`🏃 ${escHtml(c.what)}`);
  if (c.how)   metaParts.push(`💬 ${escHtml(c.how)}`);
  const metaHtml = metaParts.length
    ? `<div class="case-card-meta" style="font-size:12px;color:var(--color-gray-500,#6B7280);margin-bottom:8px">${metaParts.join('　')}</div>`
    : '';

  // 180日カウンター（治療中のみ）
  let deadlineHtml = '';
  if (isActive && c.onsetDate) {
    const info = deadlineInfo(c.onsetDate);
    if (info) {
      deadlineHtml = `
        <div class="deadline-counter ${info.colorClass}" style="font-size:12px;margin-bottom:8px">
          180日カウンター：${info.text}（期限 ${info.deadline}）
        </div>
      `;
    }
  }

  // メトリクス行
  const balClass = totals.balance >= 0 ? 'text-positive' : 'text-negative';
  const metricsHtml = `
    <div class="case-card-metrics" style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:8px">
      <div class="metric-item">
        <div class="metric-item-label" style="font-size:11px;color:var(--color-gray-500,#6B7280)">診療費累計</div>
        <div class="metric-item-value text-negative" style="font-size:13px;font-weight:600">${fmtYen(totals.visitExpense)}</div>
      </div>
      <div class="metric-item">
        <div class="metric-item-label" style="font-size:11px;color:var(--color-gray-500,#6B7280)">給付見込額累計</div>
        <div class="metric-item-value text-positive" style="font-size:13px;font-weight:600">${fmtYen(totals.benefit)}</div>
      </div>
      <div class="metric-item">
        <div class="metric-item-label" style="font-size:11px;color:var(--color-gray-500,#6B7280)">案件収支</div>
        <div class="metric-item-value ${balClass}" style="font-size:13px;font-weight:600">${fmtBal(totals.balance)}</div>
      </div>
      <div class="metric-item">
        <div class="metric-item-label" style="font-size:11px;color:var(--color-gray-500,#6B7280)">通院</div>
        <div class="metric-item-value" style="font-size:13px;font-weight:600">${totals.visitCount}回</div>
      </div>
    </div>
  `;

  // 回数券セクション
  let ticketHtml = '';
  if (totals.ticketSessions > 0) {
    const realBalClass = totals.realBalance >= 0 ? 'text-positive' : 'text-negative';
    ticketHtml = `
      <div class="ticket-section" style="font-size:12px;color:var(--color-gray-600,#4B5563);margin-bottom:8px;padding:6px 8px;background:var(--color-gray-50,#F9FAFB);border-radius:6px">
        <div>回数券消化: ${totals.ticketSessions}回 / ${fmtYen(totals.ticketAmount)}</div>
        <div>実質収支: <span class="${realBalClass}" style="font-weight:600">${fmtBal(totals.realBalance)}</span></div>
      </div>
    `;
  }

  // プログレスバー（治療中のみ）
  let progressHtml = '';
  if (isActive && c.onsetDate) {
    const info      = deadlineInfo(c.onsetDate);
    const daysLeft  = info ? info.daysLeft : 180;
    const elapsed   = 180 - Math.max(0, daysLeft);
    const elapsedPct = Math.min(100, Math.max(0, Math.round((elapsed / 180) * 100)));

    let barColor;
    if (daysLeft <= 7) {
      barColor = '#EF4444'; // 赤（危険）
    } else if (daysLeft <= 30) {
      barColor = '#F97316'; // オレンジ（警告）
    } else {
      barColor = '#3B82F6'; // 青（通常）
    }

    progressHtml = `
      <div class="progress-section" style="margin-top:4px">
        <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--color-gray-500,#6B7280);margin-bottom:3px">
          <span>発症から ${elapsed}日経過</span>
          <span>180日中</span>
        </div>
        <div class="progress-bar-wrap">
          <div class="progress-bar-fill" style="width:${elapsedPct}%;background:${barColor}"></div>
        </div>
      </div>
    `;
  }

  return `
    <div class="case-card" onclick="state.selectedCaseId='${caseIdEsc}';switchTab('cases');" style="cursor:pointer">
      <div class="case-card-header" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
        <div class="case-card-name" style="font-weight:700;font-size:15px">${escHtml(c.name)}</div>
        <span class="badge ${badgeClass}">${badgeText}</span>
      </div>
      ${metaHtml}
      ${deadlineHtml}
      ${metricsHtml}
      ${ticketHtml}
      ${progressHtml}
    </div>
  `;
}
