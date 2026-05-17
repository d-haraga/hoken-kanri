// ===== State & Storage =====
const STORAGE_KEY = 'insurance_app_v2';

let state = {
  insurances: [],
  cases: [],
  claims: [],
  visits: [],
  clinics: [],
  tickets: [],
  currentTab: 'dashboard',
  selectedCaseId: null,
  editingInsuranceId: null,
  editingCaseId: null,
  editingVisitId: null,
  editingClinicId: null,
  editingTicketId: null,
};

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      state.insurances = parsed.insurances || [];
      state.cases      = parsed.cases      || [];
      state.claims     = parsed.claims     || [];
      state.visits     = parsed.visits     || [];
      state.clinics    = parsed.clinics    || [];
      state.tickets    = parsed.tickets    || [];
    }
  } catch (e) {
    console.error('loadData failed:', e);
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      insurances: state.insurances,
      cases:      state.cases,
      claims:     state.claims,
      visits:     state.visits,
      clinics:    state.clinics,
      tickets:    state.tickets,
    }));
  } catch (e) {
    console.error('saveData failed:', e);
  }
}

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
