// ===== Calculations =====

// 保険の基本計算
function calcInsurance(ins) {
  const totalPremium = (ins.premiumPerUnit || 0) * (ins.units || 0);
  const coveragePerClaim = (ins.coveragePerUnit || 0) * (ins.units || 0);
  return { totalPremium, coveragePerClaim };
}

// 支払い済み保険料（文字列比較でタイムゾーン安全に）
function calcPremiumPaid(ins, upToDate) {
  const startStr = ins.contractStart;
  const endStr   = ins.contractEnd;
  const toStr    = toDateStr(upToDate || new Date());
  if (!startStr || !endStr || toStr < startStr) return 0;
  const effectiveToStr = toStr < endStr ? toStr : endStr;
  const { totalPremium } = calcInsurance(ins);
  if (ins.paymentType === 'annual') {
    let paid = 0;
    const pm = String(ins.paymentMonth || 1).padStart(2, '0');
    const startYear = parseInt(startStr.slice(0, 4));
    const endYear   = parseInt(effectiveToStr.slice(0, 4));
    const startYM   = startStr.slice(0, 7);
    for (let y = startYear; y <= endYear; y++) {
      const payDateStr = `${y}-${pm}-01`;
      const payYM = payDateStr.slice(0, 7);
      if (payYM >= startYM && payDateStr <= effectiveToStr) paid += totalPremium;
    }
    return paid;
  } else {
    const monthlyPremium = totalPremium / 12;
    const startYM = parseInt(startStr.slice(0,4)) * 12 + parseInt(startStr.slice(5,7)) - 1;
    const toYM    = parseInt(effectiveToStr.slice(0,4)) * 12 + parseInt(effectiveToStr.slice(5,7)) - 1;
    return Math.max(0, toYM - startYM + 1) * monthlyPremium;
  }
}

// 受診1回の出費（保険診療窓口費 + 自由診療当日払い）
function calcVisitExpense(visit) {
  const hoken = visit.hokenFeeTotal || 0;
  const jiyu  = visit.jiyuPaymentType === 'direct' ? (visit.jiyuDirectFee || 0) : 0;
  return hoken + jiyu;
}

// 回数券の動的計算（usedSessionsはvisitsから計算）
function calcTicketUsedTotal(ticketId) {
  return state.visits.filter(v => v.ticketId === ticketId).length;
}

function calcTicketDerived(ticket) {
  const pricePerSession   = ticket.totalSessions > 0 ? ticket.totalAmount / ticket.totalSessions : 0;
  const usedSessions      = calcTicketUsedTotal(ticket.id);
  const remainingSessions = ticket.totalSessions - usedSessions;
  const remainingAmount   = pricePerSession * remainingSessions;
  return { pricePerSession, usedSessions, remainingSessions, remainingAmount };
}

// 案件の収支合計
function calcCaseTotals(caseId) {
  const caseVisits = state.visits.filter(v => v.caseId === caseId);
  let visitExpense = 0, benefit = 0, ticketSessions = 0, ticketAmount = 0;
  caseVisits.forEach(v => {
    visitExpense += calcVisitExpense(v);
    benefit += v.expectedBenefit || 0;
    if (v.jiyuPaymentType === 'ticket' && v.ticketId) {
      const ticket = state.tickets.find(t => t.id === v.ticketId);
      if (ticket) {
        const { pricePerSession } = calcTicketDerived(ticket);
        ticketSessions++;
        ticketAmount += pricePerSession;
      }
    }
  });
  const balance     = benefit - visitExpense;
  const realBalance = balance - ticketAmount;
  return { visitExpense, benefit, balance, ticketSessions, ticketAmount, realBalance, visitCount: caseVisits.length };
}

// 全体合計
function calcTotals() {
  const today = new Date();
  let premiumTotal = 0;
  state.insurances.forEach(ins => { premiumTotal += calcPremiumPaid(ins, today); });
  let hokenFeeTotal = 0, jiyuFeeTotal = 0, benefitTotal = 0;
  state.visits.forEach(v => {
    hokenFeeTotal += v.hokenFeeTotal || 0;
    if (v.jiyuPaymentType === 'direct') jiyuFeeTotal += v.jiyuDirectFee || 0;
    benefitTotal  += v.expectedBenefit || 0;
  });
  let ticketTotal = 0;
  state.tickets.forEach(t => { ticketTotal += t.totalAmount || 0; });
  const totalExpense = premiumTotal + hokenFeeTotal + jiyuFeeTotal + ticketTotal;
  return { premiumTotal, hokenFeeTotal, jiyuFeeTotal, ticketTotal, totalExpense, benefitTotal, balance: benefitTotal - totalExpense };
}

// 給付見込額の自動計算
function calcExpectedBenefit(claimedInsuranceIds) {
  let total = 0;
  (claimedInsuranceIds || []).forEach(id => {
    const ins = state.insurances.find(i => i.id === id);
    if (ins) total += calcInsurance(ins).coveragePerClaim;
  });
  return total;
}

// 発症日時点で有効な保険を取得
function getActiveInsurancesForDate(dateStr) {
  if (!dateStr) return state.insurances;
  return state.insurances.filter(ins =>
    ins.contractStart && ins.contractEnd &&
    ins.contractStart <= dateStr && ins.contractEnd >= dateStr
  );
}

// 案件のclaimレコードを自動生成（visitsから請求保険を集約）
function ensureClaimsForCase(caseId) {
  const caseVisits = state.visits.filter(v => v.caseId === caseId);
  const insuredIds = new Set();
  caseVisits.forEach(v => (v.claimedInsurances || []).forEach(id => insuredIds.add(id)));
  let changed = false;
  insuredIds.forEach(insId => {
    const exists = state.claims.some(c => c.caseId === caseId && c.insuranceId === insId);
    if (!exists) {
      state.claims.push({
        id: genId(), caseId, insuranceId: insId,
        claimDate: '', receiptDate: '', bankAccount: '',
        actualAmount: null, claimStatus: 'unclaimed',
        createdAt: new Date().toISOString(),
      });
      changed = true;
    }
  });
  if (changed) saveData();
  return changed;
}

// 案件×保険の給付見込額合計（visits集計）
function calcClaimExpected(caseId, insuranceId) {
  const ins = state.insurances.find(i => i.id === insuranceId);
  if (!ins) return 0;
  const { coveragePerClaim } = calcInsurance(ins);
  const count = state.visits.filter(v =>
    v.caseId === caseId && (v.claimedInsurances || []).includes(insuranceId)
  ).length;
  return coveragePerClaim * count;
}
