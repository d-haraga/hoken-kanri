// ===== Utility Functions =====

// ¥1,234 形式
function fmtYen(n) {
  return '¥' + Math.round(n || 0).toLocaleString('ja-JP');
}

// +¥1,234 / -¥1,234 形式
function fmtBal(n) {
  const rounded = Math.round(n || 0);
  if (rounded >= 0) return '+¥' + rounded.toLocaleString('ja-JP');
  return '-¥' + Math.abs(rounded).toLocaleString('ja-JP');
}

// YYYY-MM-DD 文字列（ローカル時刻）
function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// DateオブジェクトまたはISO文字列をYYYY-MM-DDに変換
function toDateStr(d) {
  if (!d) return '';
  if (typeof d === 'string') {
    // すでにYYYY-MM-DD形式ならそのまま返す
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
    // ISO文字列の場合はローカル変換
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return '';
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  if (d instanceof Date) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  return '';
}

// HTMLエスケープ
function escHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// 日付文字列に日数を加算してYYYY-MM-DD返す
function addDays(dateStr, days) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// 日数差
function daysBetween(fromStr, toStr) {
  if (!fromStr || !toStr) return 0;
  const from = new Date(fromStr + 'T00:00:00');
  const to   = new Date(toStr   + 'T00:00:00');
  return Math.round((to - from) / (1000 * 60 * 60 * 24));
}

// 180日カウンター情報
function deadlineInfo(onsetDate) {
  if (!onsetDate) return null;
  const deadline = addDays(onsetDate, 179);
  const today    = todayStr();
  const daysLeft = daysBetween(today, deadline);

  let text, colorClass;
  if (daysLeft < 0) {
    text       = '請求期限超過';
    colorClass = 'text-negative';
  } else if (daysLeft <= 7) {
    text       = `あと${daysLeft}日 ⚠️`;
    colorClass = 'text-negative';
  } else if (daysLeft <= 30) {
    text       = `あと${daysLeft}日 ⚠️`;
    colorClass = 'text-warning';
  } else {
    text       = `あと${daysLeft}日`;
    colorClass = 'text-muted';
  }

  return { deadline, daysLeft, text, colorClass };
}

// 保険契約終了アラート
function insuranceDeadlineInfo(contractEnd) {
  if (!contractEnd) return null;
  const today    = todayStr();
  const daysLeft = daysBetween(today, contractEnd);

  if (daysLeft < 0) {
    return { text: '契約終了', colorClass: 'text-muted' };
  } else if (daysLeft <= 7) {
    return { text: `契約終了まであと${daysLeft}日 ⚠️`, colorClass: 'text-negative' };
  } else if (daysLeft <= 30) {
    return { text: `契約終了まであと${daysLeft}日 ⚠️`, colorClass: 'text-warning' };
  }
  return null;
}

// 2次元配列をUTF-8 BOM付きCSVとしてダウンロード
function downloadCsv(filename, rows) {
  const csvContent = rows.map(row =>
    row.map(cell => {
      const s = String(cell == null ? '' : cell);
      // カンマ・改行・ダブルクォートを含む場合はクォート
      if (s.includes(',') || s.includes('\n') || s.includes('"')) {
        return '"' + s.replace(/"/g, '""') + '"';
      }
      return s;
    }).join(',')
  ).join('\r\n');

  const bom  = '\uFEFF';
  const blob = new Blob([bom + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// state全データをJSONファイルとしてダウンロード
function exportAllJson() {
  const data = {
    insurances: state.insurances,
    cases:      state.cases,
    claims:     state.claims,
    visits:     state.visits,
    clinics:    state.clinics,
    tickets:    state.tickets,
    exportedAt: new Date().toISOString(),
  };
  const json     = JSON.stringify(data, null, 2);
  const blob     = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url      = URL.createObjectURL(blob);
  const a        = document.createElement('a');
  a.href         = url;
  a.download     = `insurance_backup_${todayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// FileをPromiseでJSONパースして返す
function importJsonFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('ファイルが選択されていません'));
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        // バリデーション: insurances/cases/visitsのいずれかが存在すること
        if (!parsed.insurances && !parsed.cases && !parsed.visits) {
          reject(new Error('有効なバックアップファイルではありません（insurances/cases/visitsが見つかりません）'));
          return;
        }
        resolve(parsed);
      } catch (err) {
        reject(new Error('JSONの解析に失敗しました: ' + err.message));
      }
    };
    reader.onerror = () => reject(new Error('ファイルの読み込みに失敗しました'));
    reader.readAsText(file, 'utf-8');
  });
}
