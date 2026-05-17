// ===== Tab 4: シミュレーター =====

let _simChartInstance = null;

function renderSimulatorTab() {
  const el = document.getElementById('tab-simulator');
  const totals = calcTotals();
  const activeCases = state.cases.filter(c => c.status === 'active');

  el.innerHTML = `
    <!-- メトリクスカード -->
    <div class="metrics-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px">
      <div class="metric-card">
        <div class="metric-label">出費累計</div>
        <div class="metric-value text-negative">${fmtYen(totals.totalExpense)}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">給付見込額累計</div>
        <div class="metric-value text-positive">${fmtYen(totals.benefitTotal)}</div>
      </div>
      <div class="metric-card highlight">
        <div class="metric-label">収支累計（見込）</div>
        <div class="metric-value ${totals.balance >= 0 ? 'text-positive' : 'text-negative'}">${fmtBal(totals.balance)}</div>
      </div>
    </div>

    <!-- 通院回数 -->
    <div class="card">
      <div class="card-title">📋 案件別通院回数</div>
      ${renderVisitCountTable()}
    </div>

    <!-- 案件別収支グラフ -->
    <div class="card">
      <div class="card-title">📈 案件別収支グラフ</div>
      ${state.cases.length === 0
        ? `<div class="empty-state" style="padding:40px"><div class="empty-icon">📊</div><div class="empty-text">案件が登録されるとグラフが表示されます</div></div>`
        : `<div class="sim-chart-wrap"><canvas id="sim-chart"></canvas></div>`
      }
    </div>

    <!-- シナリオ試算 -->
    <div class="card">
      <div class="card-title">🧮 シナリオ試算</div>
      ${activeCases.length === 0
        ? `<div class="empty-state" style="padding:24px"><div class="empty-text">治療中の案件がありません</div></div>`
        : `
          <div class="form-group">
            <label class="form-label">対象案件</label>
            <select id="sim-case-select" class="form-input" style="max-width:300px" onchange="renderScenario()">
              ${activeCases.map(c => `<option value="${c.id}">${escHtml(c.name)}</option>`).join('')}
            </select>
          </div>
          <div id="sim-scenario-body"></div>
        `
      }
    </div>

    <!-- データ管理 -->
    <div class="card">
      <div class="card-title">💾 データ管理</div>
      <div class="data-mgmt-btns">
        <button class="btn btn-secondary" onclick="exportVisitsCsv()">📥 受診記録をCSV出力</button>
        <button class="btn btn-secondary" onclick="exportInsurancesCsv()">📥 保険契約をCSV出力</button>
        <button class="btn btn-secondary" onclick="exportAllCsv()">📥 全データをCSV出力</button>
        <button class="btn btn-primary" onclick="exportAllJson()">💾 JSONでエクスポート</button>
        <label class="btn btn-secondary" style="cursor:pointer">
          📂 JSONからインポート
          <input type="file" accept=".json" style="display:none" onchange="handleImportJson(this)">
        </label>
      </div>
      <div style="margin-top:10px;font-size:11px;color:var(--gray-400)">
        ※ インポートすると現在のデータが上書きされます。事前にエクスポートでバックアップを取ってください。
      </div>
    </div>
  `;

  if (state.cases.length > 0) {
    requestAnimationFrame(() => renderSimChart());
  }
  if (activeCases.length > 0) {
    renderScenario();
  }
}

// ===== 通院回数テーブル =====
function renderVisitCountTable() {
  if (state.cases.length === 0) {
    return `<div class="empty-state" style="padding:24px"><div class="empty-text">案件が登録されていません</div></div>`;
  }

  const sorted = [...state.cases].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
    return (b.onsetDate || '').localeCompare(a.onsetDate || '');
  });

  const rows = sorted.map(c => {
    const t = calcCaseTotals(c.id);
    const balClass = t.balance >= 0 ? 'text-positive' : 'text-negative';
    return `
      <tr>
        <td>
          <span class="badge ${c.status === 'active' ? 'badge-active' : 'badge-closed'}" style="margin-right:6px">${c.status === 'active' ? '治療中' : '完了'}</span>
          ${escHtml(c.name)}
        </td>
        <td class="text-right">${t.visitCount}回</td>
        <td class="text-right text-negative">${fmtYen(t.visitExpense)}</td>
        <td class="text-right text-positive">${fmtYen(t.benefit)}</td>
        <td class="text-right ${balClass}">${fmtBal(t.balance)}</td>
      </tr>
    `;
  }).join('');

  const allVisits = state.visits.length;
  const allExpense = sorted.reduce((s, c) => s + calcCaseTotals(c.id).visitExpense, 0);
  const allBenefit = sorted.reduce((s, c) => s + calcCaseTotals(c.id).benefit, 0);
  const allBalance = allBenefit - allExpense;

  return `
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr>
          <th>案件名</th>
          <th class="text-right">通院回数</th>
          <th class="text-right">診療費</th>
          <th class="text-right">給付見込額</th>
          <th class="text-right">案件収支</th>
        </tr></thead>
        <tbody>${rows}</tbody>
        <tfoot>
          <tr style="font-weight:700;border-top:2px solid var(--gray-200)">
            <td>合計</td>
            <td class="text-right">${allVisits}回</td>
            <td class="text-right text-negative">${fmtYen(allExpense)}</td>
            <td class="text-right text-positive">${fmtYen(allBenefit)}</td>
            <td class="text-right ${allBalance >= 0 ? 'text-positive' : 'text-negative'}">${fmtBal(allBalance)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  `;
}

// ===== 案件別収支グラフ =====
function renderSimChart() {
  const canvas = document.getElementById('sim-chart');
  if (!canvas) return;

  if (_simChartInstance) { _simChartInstance.destroy(); _simChartInstance = null; }

  const sorted = [...state.cases].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
    return (b.onsetDate || '').localeCompare(a.onsetDate || '');
  });

  const labels   = sorted.map(c => c.name);
  const expenses = sorted.map(c => calcCaseTotals(c.id).visitExpense);
  const benefits = sorted.map(c => calcCaseTotals(c.id).benefit);
  const balances = sorted.map(c => calcCaseTotals(c.id).balance);
  const dotColors = balances.map(b => b >= 0 ? '#10B981' : '#EF4444');

  _simChartInstance = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          type: 'bar', label: '出費',
          data: expenses,
          backgroundColor: 'rgba(239,68,68,0.6)', borderColor: '#EF4444', borderWidth: 1, order: 2,
        },
        {
          type: 'bar', label: '給付見込額',
          data: benefits,
          backgroundColor: 'rgba(16,185,129,0.6)', borderColor: '#10B981', borderWidth: 1, order: 2,
        },
        {
          type: 'line', label: '案件収支',
          data: balances,
          borderColor: '#7C3AED', backgroundColor: 'transparent', borderWidth: 2,
          pointBackgroundColor: dotColors, pointBorderColor: dotColors,
          pointRadius: 6, tension: 0.2, order: 1,
        },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', labels: { font: { size: 12 } } },
        tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ${fmtBal(ctx.raw)}` } },
      },
      scales: {
        y: {
          grid: {
            color: ctx => ctx.tick.value === 0 ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.06)',
            lineWidth: ctx => ctx.tick.value === 0 ? 2 : 1,
          },
          ticks: { callback: v => fmtYen(v), font: { size: 11 } },
        },
        x: { ticks: { font: { size: 11 } } },
      },
    },
  });
}

// ===== シナリオ試算 =====
function renderScenario() {
  const body = document.getElementById('sim-scenario-body');
  if (!body) return;

  const sel = document.getElementById('sim-case-select');
  if (!sel) return;
  const caseId = sel.value;
  const c = state.cases.find(x => x.id === caseId);
  if (!c) { body.innerHTML = ''; return; }

  const t = calcCaseTotals(caseId);
  const visitCount = t.visitCount;
  const benefitPerVisit  = visitCount > 0 ? t.benefit / visitCount : 0;
  const expensePerVisit  = visitCount > 0 ? t.visitExpense / visitCount : 0;
  const currentBalance   = t.balance;

  const months = [1, 3, 6, 12];
  const rates  = [1, 3, 5];

  const tableRows = months.map(m => {
    const cells = rates.map(r => {
      const addVisits  = r * m;
      const futureBal  = currentBalance + (benefitPerVisit - expensePerVisit) * addVisits;
      const balClass   = futureBal >= 0 ? 'text-positive' : 'text-negative';
      return `
        <td style="padding:10px 12px;text-align:center;border-top:1px solid var(--gray-100)">
          <div style="font-size:11px;color:var(--gray-400)">+${addVisits}回</div>
          <div style="font-size:11px;color:var(--success)">+${fmtYen(benefitPerVisit * addVisits)}</div>
          <div style="font-size:14px;font-weight:700" class="${balClass}">${fmtBal(futureBal)}</div>
        </td>
      `;
    }).join('');
    return `<tr><td style="padding:10px 12px;font-weight:600;border-top:1px solid var(--gray-100)">${m}ヶ月後</td>${cells}</tr>`;
  }).join('');

  body.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px;background:var(--gray-50);padding:12px;border-radius:var(--radius-md)">
      <div><div style="font-size:11px;color:var(--gray-500)">1回あたり給付見込額</div><div style="font-size:15px;font-weight:700;color:var(--success)">${fmtYen(benefitPerVisit)}</div></div>
      <div><div style="font-size:11px;color:var(--gray-500)">1回あたり診療費</div><div style="font-size:15px;font-weight:700;color:var(--danger)">${fmtYen(expensePerVisit)}</div></div>
      <div><div style="font-size:11px;color:var(--gray-500)">現在の通院回数</div><div style="font-size:15px;font-weight:700">${visitCount}回</div></div>
      <div><div style="font-size:11px;color:var(--gray-500)">現在の案件収支</div><div style="font-size:15px;font-weight:700" class="${currentBalance >= 0 ? 'text-positive' : 'text-negative'}">${fmtBal(currentBalance)}</div></div>
    </div>
    ${visitCount === 0
      ? `<div style="text-align:center;padding:16px;color:var(--warning);font-size:13px">受診記録を追加すると試算が表示されます</div>`
      : `
        <div style="font-size:11px;color:var(--gray-400);margin-bottom:6px">各セル: 追加通院回数 / 追加給付見込額 / 将来の案件収支</div>
        <div class="table-wrap">
          <table style="width:100%;border-collapse:collapse">
            <thead>
              <tr style="background:var(--gray-50)">
                <th style="padding:8px 12px;text-align:left;font-size:11px;color:var(--gray-500)">試算期間</th>
                ${rates.map(r => `<th style="padding:8px 12px;text-align:center;font-size:11px;color:var(--gray-500)">月${r}回</th>`).join('')}
              </tr>
            </thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>
      `
    }
  `;
}

// ===== CSV エクスポート =====
function exportVisitsCsv() {
  const header = ['受診日', '案件名', '医療機関', '診療区分', '窓口支払合計', '給付見込額', 'メモ'];
  const diagLabels = { hoken: '保険診療', jiyu: '自由診療', both: '保険＋自由' };
  const rows = state.visits.map(v => {
    const c  = state.cases.find(x => x.id === v.caseId);
    const cl = state.clinics.find(x => x.id === v.clinicId);
    return [
      v.visitDate || '',
      c ? c.name : '',
      cl ? cl.name : (v.clinicName || ''),
      diagLabels[v.diagnosisType] || v.diagnosisType || '',
      calcVisitExpense(v),
      v.expectedBenefit || 0,
      v.memo || '',
    ];
  });
  downloadCsv(`visits_${todayStr()}.csv`, [header, ...rows]);
}

function exportInsurancesCsv() {
  const header = ['保険会社名', '保険種別', '契約開始日', '契約終了日', '支払い方法', '年間保険料', '補償種別', '1口補償額'];
  const rows = state.insurances.map(ins => {
    const { totalPremium } = calcInsurance(ins);
    return [
      ins.companyName || '',
      ins.insuranceType || '',
      ins.contractStart || '',
      ins.contractEnd || '',
      ins.paymentType === 'monthly' ? '月払い' : '年払い',
      totalPremium,
      ins.coverageType || '',
      ins.coveragePerUnit || 0,
    ];
  });
  downloadCsv(`insurances_${todayStr()}.csv`, [header, ...rows]);
}

function exportAllCsv() {
  exportVisitsCsv();
  setTimeout(() => exportInsurancesCsv(), 300);
}

function handleImportJson(input) {
  const file = input.files[0];
  if (!file) return;
  importJsonFile(file).then(data => {
    if (!confirm('現在のデータを上書きしてインポートしますか？この操作は元に戻せません。')) {
      input.value = '';
      return;
    }
    state.insurances = data.insurances || [];
    state.cases      = data.cases      || [];
    state.claims     = data.claims     || [];
    state.visits     = data.visits     || [];
    state.clinics    = data.clinics    || [];
    state.tickets    = data.tickets    || [];
    saveData();
    input.value = '';
    renderCurrentTab();
    alert('インポートが完了しました。');
  }).catch(err => {
    alert('インポートエラー: ' + err.message);
    input.value = '';
  });
}
