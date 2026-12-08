const STORAGE_KEY = 'organizador_contas_app_v2_bs5';
const SIDEBAR_COLLAPSE_KEY = 'organizador_contas_sidebar_collapsed';
const DEFAULT_SHEET_URL = '';
const DEFAULT_WEBHOOK_URL = '';

const MONTH_NAMES_PT = {
  '01': 'Janeiro', '02': 'Fevereiro', '03': 'Março', '04': 'Abril',
  '05': 'Maio', '06': 'Junho', '07': 'Julho', '08': 'Agosto',
  '09': 'Setembro', '10': 'Outubro', '11': 'Novembro', '12': 'Dezembro'
};

const WEEKDAY_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WEEKDAY_FULL_PT = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

let sortState = { field: 'manual', direction: 'asc' };
let draggedBillId = null;

function getEasterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day, 12, 0, 0);
}

function addDaysToDate(dateObj, days) {
  const d = new Date(dateObj.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

function toISODateString(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getHolidaysMapForYear(year) {
  const map = {};
  map[`${year}-01-01`] = 'Confraternização Universal';
  map[`${year}-04-21`] = 'Tiradentes';
  map[`${year}-05-01`] = 'Dia do Trabalho';
  map[`${year}-09-07`] = 'Independência do Brasil';
  map[`${year}-10-12`] = 'Nossa Senhora Aparecida';
  map[`${year}-11-02`] = 'Finados';
  map[`${year}-11-15`] = 'Proclamação da República';
  map[`${year}-11-20`] = 'Dia da Consciência Negra';
  map[`${year}-12-25`] = 'Natal';

  map[`${year}-06-24`] = 'São João (BA)';
  map[`${year}-07-02`] = 'Independência da Bahia';
  map[`${year}-12-08`] = 'Nossa Sra. da Conceição da Praia (Salvador)';

  const easter = getEasterSunday(year);
  map[toISODateString(addDaysToDate(easter, -48))] = 'Segunda-feira de Carnaval';
  map[toISODateString(addDaysToDate(easter, -47))] = 'Terça-feira de Carnaval';
  map[toISODateString(addDaysToDate(easter, -2))] = 'Sexta-Feira Santa';
  map[toISODateString(easter)] = 'Domingo de Páscoa';
  map[toISODateString(addDaysToDate(easter, 60))] = 'Corpus Christi';

  const customList = (typeof appState !== 'undefined' && appState && Array.isArray(appState.customHolidays)) ? appState.customHolidays : [];
  customList.forEach(item => {
    if (item && item.date && item.name) {
      map[item.date] = item.name;
    }
  });

  return map;
}

function getNonBusinessDayReason(dateObj) {
  const dow = dateObj.getDay();
  const iso = toISODateString(dateObj);
  const holidays = getHolidaysMapForYear(dateObj.getFullYear());
  const holidayName = holidays[iso] || null;

  if (holidayName && (dow === 0 || dow === 6)) {
    return `${WEEKDAY_FULL_PT[dow]} (${holidayName})`;
  }
  if (holidayName) {
    return `Feriado: ${holidayName}`;
  }
  if (dow === 6) return 'Sábado';
  if (dow === 0) return 'Domingo';
  return null;
}

function resolveEffectiveDueDate(dueDay, monthKey) {
  if (!dueDay || !monthKey) return null;
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const lastDay = new Date(y, m, 0).getDate();
  const clampedDay = Math.min(lastDay, Math.max(1, Number(dueDay)));

  const originalDate = new Date(y, m - 1, clampedDay, 12, 0, 0);
  const originalReason = getNonBusinessDayReason(originalDate);

  let effectiveDate = new Date(originalDate.getTime());
  let safetyCounter = 0;
  while (getNonBusinessDayReason(effectiveDate) !== null && safetyCounter < 15) {
    effectiveDate = addDaysToDate(effectiveDate, 1);
    safetyCounter++;
  }

  const shifted = toISODateString(effectiveDate) !== toISODateString(originalDate);
  const effDay = String(effectiveDate.getDate()).padStart(2, '0');
  const effMonth = String(effectiveDate.getMonth() + 1).padStart(2, '0');
  const effWeekdayShort = WEEKDAY_SHORT_PT[effectiveDate.getDay()];

  return {
    originalDate,
    originalISO: toISODateString(originalDate),
    originalDay: clampedDay,
    effectiveDate,
    effectiveISO: toISODateString(effectiveDate),
    effectiveDayNum: effectiveDate.getDate(),
    effectiveFormattedShort: `${effWeekdayShort}, ${effDay}/${effMonth}`,
    effectiveFormattedFull: `${effDay}/${effMonth}/${effectiveDate.getFullYear()}`,
    shifted,
    shiftReason: originalReason
  };
}

function generateId() {
  return 'id_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
}

function getTodayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createInitialTemplateData() {
  return {
    activeMonthKey: '2026-12',
    sheetsUrl: DEFAULT_SHEET_URL,
    webhookUrl: DEFAULT_WEBHOOK_URL,
    customHolidays: [],
    months: {
      '2026-12': {
        key: '2026-12',
        label: 'Dezembro 2026',
        closed: false,
        closedAt: null,
        bills: [
          { id: generateId(), name: 'Condomínio (no aluguel)', category: 'Moradia', dueDay: 1, rule: 'composto_aluguel', fullAmount: 0, discountType: 'none', discountValue: 0, discountCondition: 'unconditional', paidAmount: 0, paidDate: '', isPaid: false, notes: 'Incluso no boleto do aluguel' },
          { id: generateId(), name: 'IPTU (no aluguel)', category: 'Moradia', dueDay: 1, rule: 'composto_aluguel', fullAmount: 0, discountType: 'none', discountValue: 0, discountCondition: 'unconditional', paidAmount: 0, paidDate: '', isPaid: false, notes: 'Incluso no boleto do aluguel' },
          { id: generateId(), name: 'Escola de Lara', category: 'Educação / Família', dueDay: 5, rule: 'mensal', fullAmount: 0, discountType: 'percent', discountValue: 35, discountCondition: 'until_due', paidAmount: 0, paidDate: '', isPaid: false, notes: '35% de desconto se pagar até o vencimento' },
          { id: generateId(), name: 'Condomínio da mãe (50%)', category: 'Família', dueDay: 5, rule: 'split50', fullAmount: 0, discountType: 'none', discountValue: 0, discountCondition: 'unconditional', paidAmount: 0, paidDate: '', isPaid: false, notes: 'Pagar metade (50%) do valor total' },
          { id: generateId(), name: 'Cartão Mercado Pago', category: 'Cartões de Crédito', dueDay: 7, rule: 'mensal', fullAmount: 0, discountType: 'none', discountValue: 0, discountCondition: 'unconditional', paidAmount: 0, paidDate: '', isPaid: false, notes: '' },
          { id: generateId(), name: 'Coelba', category: 'Moradia / Utilidades', dueDay: 11, rule: 'mensal', fullAmount: 0, discountType: 'none', discountValue: 0, discountCondition: 'unconditional', paidAmount: 0, paidDate: '', isPaid: false, notes: 'Energia elétrica' },
          { id: generateId(), name: 'Cartão Visa', category: 'Cartões de Crédito', dueDay: 11, rule: 'mensal', fullAmount: 0, discountType: 'none', discountValue: 0, discountCondition: 'unconditional', paidAmount: 0, paidDate: '', isPaid: false, notes: '' },
          { id: generateId(), name: 'Cartão Master', category: 'Cartões de Crédito', dueDay: 11, rule: 'mensal', fullAmount: 0, discountType: 'none', discountValue: 0, discountCondition: 'unconditional', paidAmount: 0, paidDate: '', isPaid: false, notes: '' },
          { id: generateId(), name: 'MEI (DAS)', category: 'Impostos', dueDay: 20, rule: 'mensal', fullAmount: 0, discountType: 'none', discountValue: 0, discountCondition: 'unconditional', paidAmount: 0, paidDate: '', isPaid: false, notes: 'Guia mensal MEI' },
          { id: generateId(), name: 'IR', category: 'Impostos', dueDay: 30, rule: 'mensal', fullAmount: 0, discountType: 'none', discountValue: 0, discountCondition: 'unconditional', paidAmount: 0, paidDate: '', isPaid: false, notes: 'Imposto de Renda' },
          { id: generateId(), name: 'Cartão Amazon', category: 'Cartões de Crédito', dueDay: null, rule: 'mensal', fullAmount: 0, discountType: 'none', discountValue: 0, discountCondition: 'unconditional', paidAmount: 0, paidDate: '', isPaid: false, notes: 'Definir dia de vencimento' },
          { id: generateId(), name: 'Claro (Internet)', category: 'Telefonia & Internet', dueDay: null, rule: 'mensal', fullAmount: 0, discountType: 'none', discountValue: 0, discountCondition: 'unconditional', paidAmount: 0, paidDate: '', isPaid: false, notes: 'Definir dia de vencimento' },
          { id: generateId(), name: 'Gás de cozinha', category: 'Moradia / Utilidades', dueDay: null, rule: 'eventual', fullAmount: 0, discountType: 'none', discountValue: 0, discountCondition: 'unconditional', paidAmount: 0, paidDate: '', isPaid: false, notes: 'Não ocorre todo mês' }
        ],
        streamings: [
          { id: generateId(), name: 'Spotify', card: 'Master', amount: 0, totalMonths: 0, currentInstallment: 1, active: true },
          { id: generateId(), name: 'Amazon Prime', card: 'Amazon', amount: 0, totalMonths: 0, currentInstallment: 1, active: true },
          { id: generateId(), name: 'Mely Plus (Mercado Livre + Disney+)', card: 'Mercado Pago', amount: 0, totalMonths: 0, currentInstallment: 1, active: true },
          { id: generateId(), name: 'Paramount+', card: 'Visa', amount: 0, totalMonths: 0, currentInstallment: 1, active: true },
          { id: generateId(), name: 'SporTV', card: 'Visa', amount: 0, totalMonths: 0, currentInstallment: 1, active: true },
          { id: generateId(), name: 'Premiere', card: 'Visa', amount: 0, totalMonths: 0, currentInstallment: 1, active: true }
        ]
      }
    }
  };
}

let appState = loadState();
let billsViewMode = localStorage.getItem('organizador_contas_view_mode') || (window.innerWidth < 768 ? 'cards' : 'table');

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('organizador_contas_app_v1');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.months && Object.keys(parsed.months).length > 0) {
        if (!Array.isArray(parsed.customHolidays)) parsed.customHolidays = [];
        Object.values(parsed.months).forEach(m => {
          m.bills = (m.bills || []).map(b => ({
            discountType: 'none',
            discountValue: 0,
            discountCondition: 'unconditional',
            paidDate: '',
            ...b,
            fullAmount: Number(b.fullAmount || b.expected || 0)
          }));
          m.streamings = (m.streamings || []).map(s => ({
            totalMonths: 0,
            currentInstallment: 1,
            ...s
          }));
        });
        return parsed;
      }
    }
  } catch (e) {
    console.error('Erro ao carregar dados:', e);
  }
  return createInitialTemplateData();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch (e) {
    console.error('Erro ao salvar dados:', e);
  }
}

function getCurrentMonth() {
  return appState.months[appState.activeMonthKey];
}

function initSidebarState() {
  const sidebar = document.getElementById('app-sidebar');
  const icon = document.getElementById('sidebar-collapse-icon');
  const isCollapsed = localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === 'true';
  if (sidebar && isCollapsed && window.innerWidth >= 992) {
    sidebar.classList.add('collapsed');
    if (icon) icon.className = 'bi bi-layout-sidebar';
  }
}

function toggleSidebarCollapse() {
  const sidebar = document.getElementById('app-sidebar');
  const icon = document.getElementById('sidebar-collapse-icon');
  if (!sidebar) return;
  const collapsed = sidebar.classList.toggle('collapsed');
  localStorage.setItem(SIDEBAR_COLLAPSE_KEY, String(collapsed));
  if (icon) {
    icon.className = collapsed ? 'bi bi-layout-sidebar' : 'bi bi-layout-sidebar-inset';
  }
}

function openMobileSidebar() {
  const sidebar = document.getElementById('app-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (sidebar) sidebar.classList.add('mobile-open');
  if (backdrop) backdrop.classList.remove('d-none');
}

function closeMobileSidebar() {
  const sidebar = document.getElementById('app-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (sidebar) sidebar.classList.remove('mobile-open');
  if (backdrop) backdrop.classList.add('d-none');
}

function formatBRL(value) {
  const num = Number(value) || 0;
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDateBR(isoStr) {
  if (!isoStr || !isoStr.includes('-')) return '';
  const [y, m, d] = isoStr.split('-');
  return `${d}/${m}/${y}`;
}

function parseDecimalInput(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (!raw) return 0;
  let str = String(raw).trim().replace(/[R$\s]/g, '');
  if (str.includes(',') && str.includes('.')) {
    str = str.replace(/\./g, '').replace(',', '.');
  } else if (str.includes(',')) {
    str = str.replace(',', '.');
  }
  const num = parseFloat(str);
  return Number.isFinite(num) ? num : 0;
}

function parseDateInputToISO(raw) {
  if (!raw) return '';
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const brMatch = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  return '';
}

function calculateBillFinancials(bill, monthKey) {
  const rawFull = Math.max(0, parseDecimalInput(bill.fullAmount));
  const baseAmount = bill.rule === 'split50' ? rawFull / 2 : rawFull;
  const dueInfo = resolveEffectiveDueDate(bill.dueDay, monthKey);

  const dType = bill.discountType || 'none';
  const dVal = Math.max(0, parseDecimalInput(bill.discountValue));
  const dCond = bill.discountCondition || 'unconditional';

  if (dType === 'none' || dVal <= 0 || baseAmount <= 0) {
    return {
      rawFull,
      baseAmount,
      potentialDiscount: 0,
      appliedDiscount: 0,
      finalAmount: baseAmount,
      discountStatus: 'none',
      dueInfo
    };
  }

  const potentialDiscount = dType === 'percent'
    ? Math.min(baseAmount, baseAmount * (dVal / 100))
    : Math.min(baseAmount, dVal);

  const effectiveLimitISO = dueInfo ? dueInfo.effectiveISO : '';

  if (dCond === 'unconditional' || !effectiveLimitISO) {
    return {
      rawFull,
      baseAmount,
      potentialDiscount,
      appliedDiscount: potentialDiscount,
      finalAmount: Math.max(0, baseAmount - potentialDiscount),
      discountStatus: 'applied_unconditional',
      dueInfo
    };
  }

  if (bill.isPaid) {
    const normalizedPaidISO = parseDateInputToISO(bill.paidDate);
    const paidOnTime = !normalizedPaidISO || normalizedPaidISO <= effectiveLimitISO;
    return {
      rawFull,
      baseAmount,
      potentialDiscount,
      appliedDiscount: paidOnTime ? potentialDiscount : 0,
      finalAmount: paidOnTime ? Math.max(0, baseAmount - potentialDiscount) : baseAmount,
      discountStatus: paidOnTime ? 'applied_on_time' : 'lost_paid_late',
      dueInfo
    };
  }

  const todayISO = getTodayISO();
  const stillOnTime = todayISO <= effectiveLimitISO;
  return {
    rawFull,
    baseAmount,
    potentialDiscount,
    appliedDiscount: stillOnTime ? potentialDiscount : 0,
    finalAmount: stillOnTime ? Math.max(0, baseAmount - potentialDiscount) : baseAmount,
    discountStatus: stillOnTime ? 'eligible_until_due' : 'expired_unpaid',
    dueInfo
  };
}

function getBillStatusInfo(bill, monthKey) {
  if (bill.rule === 'composto_aluguel') {
    return {
      code: 'rent',
      priority: 3,
      label: 'No Aluguel',
      badgeClass: 'bg-primary-subtle text-primary-emphasis border border-primary-subtle',
      icon: 'bi-house-check'
    };
  }
  if (bill.isPaid) {
    return {
      code: 'paid',
      priority: 2,
      label: 'Pago',
      badgeClass: 'bg-success-subtle text-success-emphasis border border-success-subtle',
      icon: 'bi-check-circle-fill'
    };
  }
  const dueInfo = resolveEffectiveDueDate(bill.dueDay, monthKey);
  if (dueInfo && getTodayISO() > dueInfo.effectiveISO) {
    return {
      code: 'overdue',
      priority: 0,
      label: 'Atrasado',
      badgeClass: 'bg-danger text-white border border-danger',
      icon: 'bi-exclamation-triangle-fill'
    };
  }
  return {
    code: 'pending',
    priority: 1,
    label: 'Pendente',
    badgeClass: 'text-white border',
    customStyle: 'background-color: #ea580c; border-color: #c2410c !important;',
    icon: 'bi-exclamation-circle'
  };
}

function getRuleBadge(rule) {
  if (rule === 'split50') {
    return `<span class="badge bg-info-subtle text-info-emphasis border border-info-subtle" style="font-size: 0.65rem;">Rateio 50%</span>`;
  }
  if (rule === 'composto_aluguel') {
    return `<span class="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle" style="font-size: 0.65rem;">Composto no Aluguel</span>`;
  }
  if (rule === 'eventual') {
    return `<span class="badge bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle" style="font-size: 0.65rem;">Eventual</span>`;
  }
  return '';
}

function updateSheetsStatusDot() {
  const dot = document.getElementById('sheets-sync-dot');
  if (!dot) return;
  if (appState.webhookUrl && appState.webhookUrl.trim()) {
    dot.classList.remove('bg-warning');
    dot.classList.add('bg-success');
  } else {
    dot.classList.remove('bg-success');
    dot.classList.add('bg-warning');
  }
}

function renderApp() {
  const month = getCurrentMonth();
  if (!month) return;

  const keys = Object.keys(appState.months).sort();
  const optionsHtml = keys.map(k => {
    const m = appState.months[k];
    return `<option value="${k}" ${k === appState.activeMonthKey ? 'selected' : ''}>${m.label}${m.closed ? ' (Fechado)' : ''}</option>`;
  }).join('');

  const monthSel = document.getElementById('month-selector');
  const sidebarMonthSel = document.getElementById('sidebar-month-selector');
  if (monthSel) monthSel.innerHTML = optionsHtml;
  if (sidebarMonthSel) sidebarMonthSel.innerHTML = optionsHtml;

  const statusBadge = document.getElementById('header-month-status-badge');
  const sidebarCloseIcon = document.getElementById('sidebar-close-icon');
  const sidebarCloseText = document.getElementById('sidebar-close-text');
  const closedBanner = document.getElementById('closed-month-banner');
  const addBillBtn = document.getElementById('btn-add-bill');
  const addStreamBtn = document.getElementById('btn-add-streaming');

  if (month.closed) {
    statusBadge.className = 'badge rounded-pill bg-warning-subtle text-warning-emphasis border border-warning-subtle';
    statusBadge.textContent = 'Fechado';
    if (sidebarCloseIcon) sidebarCloseIcon.className = 'bi bi-unlock fs-6 flex-shrink-0';
    if (sidebarCloseText) sidebarCloseText.textContent = 'Reabrir Mês';
    closedBanner.classList.remove('d-none');
    addBillBtn.disabled = true;
    addStreamBtn.disabled = true;
  } else {
    statusBadge.className = 'badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle';
    statusBadge.textContent = 'Aberto';
    if (sidebarCloseIcon) sidebarCloseIcon.className = 'bi bi-lock fs-6 flex-shrink-0';
    if (sidebarCloseText) sidebarCloseText.textContent = 'Fechar Mês';
    closedBanner.classList.add('d-none');
    addBillBtn.disabled = false;
    addStreamBtn.disabled = false;
  }

  const catSel = document.getElementById('filter-category');
  const currentCat = catSel.value;
  const categories = [...new Set(month.bills.map(b => b.category).filter(Boolean))].sort();
  catSel.innerHTML = `<option value="all">Categoria: Todas</option>` +
    categories.map(c => `<option value="${c}" ${c === currentCat ? 'selected' : ''}>${c}</option>`).join('');

  updateSheetsStatusDot();
  renderBillsTable(month);
  renderStreamingSection(month);
  updateKPIs(month);
}

function toggleBillsViewMode() {
  billsViewMode = billsViewMode === 'cards' ? 'table' : 'cards';
  localStorage.setItem('organizador_contas_view_mode', billsViewMode);
  applyBillsViewModeVisibility();
}

function applyBillsViewModeVisibility() {
  const cardsEl = document.getElementById('bills-cards-container');
  const tableEl = document.getElementById('bills-table-container');
  const iconEl = document.getElementById('view-mode-icon');
  const labelEl = document.getElementById('view-mode-label');
  if (!cardsEl || !tableEl) return;

  const useCards = billsViewMode === 'cards';
  if (useCards) {
    cardsEl.classList.remove('d-none');
    tableEl.classList.add('d-none');
    if (iconEl) iconEl.className = 'bi bi-table';
    if (labelEl) labelEl.textContent = 'Ver Tabela';
  } else {
    cardsEl.classList.add('d-none');
    tableEl.classList.remove('d-none');
    if (iconEl) iconEl.className = 'bi bi-grid-1x2';
    if (labelEl) labelEl.textContent = 'Ver Cards';
  }
}

function toggleSortColumn(field) {
  if (sortState.field === field) {
    sortState.direction = sortState.direction === 'asc' ? 'desc' : 'asc';
  } else {
    sortState.field = field;
    sortState.direction = 'asc';
  }
  const sortSel = document.getElementById('sort-select');
  if (sortSel) {
    const key = `${sortState.field}:${sortState.direction}`;
    if ([...sortSel.options].some(o => o.value === key)) {
      sortSel.value = key;
    }
  }
  renderApp();
}

function handleSortSelectChange(val) {
  const [field, direction] = val.split(':');
  sortState = { field: field || 'manual', direction: direction || 'asc' };
  renderApp();
}

function updateSortIndicators() {
  const fields = ['dueDay', 'name', 'category', 'fullAmount', 'finalAmount', 'paidAmount', 'status'];
  fields.forEach(f => {
    const el = document.getElementById(`sort-ind-${f}`);
    if (!el) return;
    if (sortState.field === f) {
      el.innerHTML = sortState.direction === 'asc'
        ? '<i class="bi bi-caret-up-fill text-emerald"></i>'
        : '<i class="bi bi-caret-down-fill text-emerald"></i>';
    } else {
      el.innerHTML = '<i class="bi bi-arrow-down-up opacity-25"></i>';
    }
  });
}

function getSortedBills(bills, monthKey) {
  if (sortState.field === 'manual') {
    return [...bills];
  }
  const dir = sortState.direction === 'asc' ? 1 : -1;
  return [...bills].sort((a, b) => {
    if (sortState.field === 'dueDay') {
      const dueA = resolveEffectiveDueDate(a.dueDay, monthKey);
      const dueB = resolveEffectiveDueDate(b.dueDay, monthKey);
      const tsA = dueA ? dueA.effectiveDate.getTime() : Number.MAX_SAFE_INTEGER;
      const tsB = dueB ? dueB.effectiveDate.getTime() : Number.MAX_SAFE_INTEGER;
      if (tsA !== tsB) return (tsA - tsB) * dir;
      return a.name.localeCompare(b.name);
    }
    if (sortState.field === 'name') {
      return a.name.localeCompare(b.name, 'pt-BR') * dir;
    }
    if (sortState.field === 'category') {
      return (a.category || '').localeCompare(b.category || '', 'pt-BR') * dir;
    }
    if (sortState.field === 'fullAmount') {
      const finA = calculateBillFinancials(a, monthKey);
      const finB = calculateBillFinancials(b, monthKey);
      return (finA.baseAmount - finB.baseAmount) * dir;
    }
    if (sortState.field === 'finalAmount') {
      const finA = calculateBillFinancials(a, monthKey);
      const finB = calculateBillFinancials(b, monthKey);
      return (finA.finalAmount - finB.finalAmount) * dir;
    }
    if (sortState.field === 'paidAmount') {
      return ((Number(a.paidAmount) || 0) - (Number(b.paidAmount) || 0)) * dir;
    }
    if (sortState.field === 'status') {
      const stA = getBillStatusInfo(a, monthKey).priority;
      const stB = getBillStatusInfo(b, monthKey).priority;
      return (stA - stB) * dir;
    }
    return 0;
  });
}

function handleBillDragStart(event, billId) {
  const month = getCurrentMonth();
  if (!month || month.closed) {
    event.preventDefault();
    return;
  }
  draggedBillId = billId;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', billId);
  const row = event.currentTarget.closest('tr, .mobile-bill-card');
  if (row) row.classList.add('dragging-item');
}

function handleBillDragOver(event) {
  if (!draggedBillId) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  const target = event.currentTarget;
  if (target && target.dataset.billId !== draggedBillId) {
    target.classList.add('drag-over-target');
  }
}

function handleBillDragLeave(event) {
  event.currentTarget.classList.remove('drag-over-target');
}

function handleBillDrop(event, targetBillId) {
  event.preventDefault();
  event.currentTarget.classList.remove('drag-over-target');
  const month = getCurrentMonth();
  if (!month || month.closed || !draggedBillId || draggedBillId === targetBillId) return;

  const fromIdx = month.bills.findIndex(b => b.id === draggedBillId);
  const toIdx = month.bills.findIndex(b => b.id === targetBillId);
  if (fromIdx === -1 || toIdx === -1) return;

  const [movedItem] = month.bills.splice(fromIdx, 1);
  month.bills.splice(toIdx, 0, movedItem);

  sortState = { field: 'manual', direction: 'asc' };
  const sortSel = document.getElementById('sort-select');
  if (sortSel) sortSel.value = 'manual:asc';

  saveState();
  renderApp();
}

function handleBillDragEnd() {
  draggedBillId = null;
  document.querySelectorAll('.dragging-item, .drag-over-target').forEach(el => {
    el.classList.remove('dragging-item', 'drag-over-target');
  });
}

function renderBillsTable(month) {
  const tbody = document.getElementById('bills-table-body');
  const cardsContainer = document.getElementById('bills-cards-container');
  const search = document.getElementById('filter-search').value.trim().toLowerCase();
  const statusFilter = document.getElementById('filter-status').value;
  const categoryFilter = document.getElementById('filter-category').value;

  const orderedBills = getSortedBills(month.bills, month.key);
  updateSortIndicators();

  const filtered = orderedBills.filter(b => {
    if (search && !b.name.toLowerCase().includes(search) && !(b.notes || '').toLowerCase().includes(search)) return false;
    if (statusFilter === 'paid' && !b.isPaid) return false;
    if (statusFilter === 'pending' && b.isPaid) return false;
    if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
    return true;
  });

  applyBillsViewModeVisibility();

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="11" class="py-5 text-center text-muted">
          <i class="bi bi-folder2-open fs-3 d-block mb-1"></i>
          Nenhuma conta encontrada com os filtros atuais.
        </td>
      </tr>
    `;
    if (cardsContainer) {
      cardsContainer.innerHTML = `
        <div class="py-5 text-center text-muted small">
          <i class="bi bi-folder2-open fs-3 d-block mb-1"></i>
          Nenhuma conta encontrada com os filtros atuais.
        </div>
      `;
    }
    return;
  }

  if (cardsContainer) {
    cardsContainer.innerHTML = `<div class="d-flex flex-column gap-3">` + filtered.map(bill => {
      const status = getBillStatusInfo(bill, month.key);
      const fin = calculateBillFinancials(bill, month.key);
      const dueInfo = fin.dueInfo;

      let cardStateClass = '';
      if (status.code === 'paid') cardStateClass = 'is-paid';
      else if (status.code === 'overdue') cardStateClass = 'is-overdue';
      else if (status.code === 'rent') cardStateClass = 'is-rent-included';

      const titleClass = bill.isPaid ? 'text-decoration-line-through text-muted' : 'fw-bold text-dark';
      const finalAmountColorClass = bill.isPaid
        ? 'text-success'
        : (status.code === 'overdue' ? 'text-danger' : 'text-warning-emphasis');

      const dueSummary = dueInfo
        ? (dueInfo.shifted
            ? `<span class="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle"><i class="bi bi-arrow-right-short"></i>Venc. ${dueInfo.effectiveFormattedShort}</span> <small class="text-muted">(orig. dia ${String(dueInfo.originalDay).padStart(2, '0')} &bull; ${dueInfo.shiftReason})</small>`
            : `<span class="badge bg-light text-dark border">Venc. Dia ${String(dueInfo.originalDay).padStart(2, '0')}</span>`)
        : `<span class="badge bg-light text-secondary border">${bill.rule === 'eventual' ? 'Eventual' : 'Venc. a definir'}</span>`;

      const discountLine = fin.appliedDiscount > 0
        ? `<div class="d-flex justify-content-between small text-success fw-semibold"><span>Desconto aplicado</span><span>- ${formatBRL(fin.appliedDiscount)}</span></div>`
        : (bill.discountType !== 'none' && Number(bill.discountValue) > 0 && fin.discountStatus === 'lost_paid_late'
            ? `<div class="d-flex justify-content-between small text-danger"><span>Desconto expirado</span><span>${formatBRL(fin.potentialDiscount)}</span></div>`
            : '');

      return `
        <div class="mobile-bill-card p-3 shadow-2xs ${cardStateClass}"
          data-bill-id="${bill.id}"
          ondragover="handleBillDragOver(event)"
          ondragleave="handleBillDragLeave(event)"
          ondrop="handleBillDrop(event, '${bill.id}')">
          <div class="d-flex align-items-start justify-content-between gap-2 mb-2">
            <div class="d-flex align-items-start gap-2">
              <span class="drag-handle pt-1" draggable="${!month.closed}"
                ondragstart="handleBillDragStart(event, '${bill.id}')"
                ondragend="handleBillDragEnd()"
                title="Segure e arraste para reordenar">
                <i class="bi bi-grip-vertical fs-5"></i>
              </span>
              <input class="form-check-input bill-check mt-1 flex-shrink-0" type="checkbox"
                ${bill.isPaid ? 'checked' : ''}
                ${month.closed ? 'disabled' : ''}
                onchange="toggleBillPaid('${bill.id}', this.checked)"
                aria-label="Marcar ${bill.name} como paga" />
              <div>
                <div class="d-flex flex-wrap align-items-center gap-1">
                  <span class="${titleClass} fs-6">${bill.name}</span>
                  ${getRuleBadge(bill.rule)}
                </div>
                <div class="text-muted" style="font-size: 0.72rem;">${bill.category}</div>
              </div>
            </div>
            <span class="badge rounded-pill ${status.badgeClass} fw-semibold px-2 py-1 flex-shrink-0" style="font-size: 0.7rem; ${status.customStyle || ''}">
              <i class="bi ${status.icon} me-1"></i>${status.label}
            </span>
          </div>

          <div class="mb-2">${dueSummary}</div>

          <div class="bg-light rounded-3 p-2 mb-2 d-flex flex-column gap-1">
            <div class="d-flex justify-content-between small text-muted">
              <span>${bill.rule === 'split50' ? 'Valor cheio / Cota 50%' : 'Valor cheio'}</span>
              <span>${formatBRL(fin.baseAmount)}</span>
            </div>
            ${discountLine}
            <div class="d-flex justify-content-between align-items-center pt-1 border-top">
              <span class="small fw-semibold text-dark">Valor final a pagar</span>
              <span class="fw-bold fs-6 ${finalAmountColorClass}">${formatBRL(fin.finalAmount)}</span>
            </div>
            ${bill.isPaid ? `
              <div class="d-flex justify-content-between small text-success fw-semibold">
                <span>Valor pago${bill.paidDate ? ' (' + formatDateBR(bill.paidDate) + ')' : ''}</span>
                <span>${formatBRL(bill.paidAmount || fin.finalAmount)}</span>
              </div>
            ` : ''}
          </div>

          ${bill.notes ? `<div class="text-muted small mb-2" style="font-size: 0.75rem;"><i class="bi bi-info-circle me-1"></i>${bill.notes}</div>` : ''}

          <div class="d-flex gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary flex-fill fw-semibold touch-btn d-inline-flex align-items-center justify-content-center gap-1"
              onclick="openBillModal('${bill.id}')" ${month.closed ? 'disabled' : ''}>
              <i class="bi bi-pencil-square"></i>
              <span>Editar / Desconto</span>
            </button>
            <button type="button" class="btn btn-sm btn-outline-danger touch-btn d-inline-flex align-items-center justify-content-center px-3"
              onclick="confirmDeleteBill('${bill.id}')" ${month.closed ? 'disabled' : ''} title="Excluir conta">
              <i class="bi bi-trash3"></i>
            </button>
          </div>
        </div>
      `;
    }).join('') + `</div>`;
  }

  tbody.innerHTML = filtered.map(bill => {
    const status = getBillStatusInfo(bill, month.key);
    const fin = calculateBillFinancials(bill, month.key);
    const dueInfo = fin.dueInfo;

    let rowClass = 'row-pending-accent';
    if (bill.isPaid) rowClass = 'table-success bg-opacity-25 row-paid-accent';
    else if (status.code === 'overdue') rowClass = 'row-overdue-accent';
    else if (status.code === 'rent') rowClass = '';

    const nameClass = bill.isPaid ? 'text-decoration-line-through text-muted' : 'fw-bold text-dark';
    const finalCellColor = bill.isPaid
      ? 'text-success'
      : (status.code === 'overdue' ? 'text-danger' : (status.code === 'pending' ? 'text-warning-emphasis' : 'text-dark'));

    let dueBadge = '';
    if (dueInfo) {
      if (dueInfo.shifted) {
        dueBadge = `
          <div class="d-flex flex-column align-items-start gap-1">
            <span class="badge bg-light text-secondary border text-decoration-line-through fw-normal" style="font-size: 0.68rem;">
              Dia ${String(dueInfo.originalDay).padStart(2, '0')}
            </span>
            <span class="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle fw-bold px-2 py-1" title="Prorrogado para próximo dia útil (${dueInfo.shiftReason})">
              <i class="bi bi-arrow-right-short"></i>${dueInfo.effectiveFormattedShort}
            </span>
            <span class="text-muted" style="font-size: 0.66rem; line-height: 1.15;">${dueInfo.shiftReason}</span>
          </div>
        `;
      } else {
        dueBadge = `<span class="badge bg-light text-dark border fw-bold px-2 py-1">Dia ${String(dueInfo.originalDay).padStart(2, '0')}</span>`;
      }
    } else {
      dueBadge = `<span class="badge bg-light text-secondary border fw-normal">${bill.rule === 'eventual' ? 'Eventual' : 'A definir'}</span>`;
    }

    let discountCellHTML = '<span class="text-muted small">—</span>';
    if (bill.discountType !== 'none' && Number(bill.discountValue) > 0) {
      const discLabel = bill.discountType === 'percent'
        ? `${Number(bill.discountValue)}%`
        : formatBRL(bill.discountValue);

      const deadlineLabel = dueInfo
        ? (dueInfo.shifted ? dueInfo.effectiveFormattedShort : `dia ${String(dueInfo.originalDay).padStart(2, '0')}`)
        : 'venc.';

      if (fin.discountStatus === 'applied_unconditional') {
        discountCellHTML = `
          <div class="text-success fw-bold small">- ${formatBRL(fin.appliedDiscount)}</div>
          <span class="badge bg-success-subtle text-success-emphasis border border-success-subtle" style="font-size: 0.65rem;">
            ${discLabel} fixo
          </span>
        `;
      } else if (fin.discountStatus === 'eligible_until_due') {
        discountCellHTML = `
          <div class="text-success fw-bold small">- ${formatBRL(fin.appliedDiscount)}</div>
          <span class="badge bg-info-subtle text-info-emphasis border border-info-subtle" style="font-size: 0.65rem;">
            ${discLabel} até ${deadlineLabel}
          </span>
        `;
      } else if (fin.discountStatus === 'applied_on_time') {
        discountCellHTML = `
          <div class="text-success fw-bold small">- ${formatBRL(fin.appliedDiscount)}</div>
          <span class="badge bg-success-subtle text-success-emphasis border border-success-subtle" style="font-size: 0.65rem;">
            <i class="bi bi-check2"></i> ${discLabel} pontual
          </span>
        `;
      } else {
        discountCellHTML = `
          <div class="text-decoration-line-through text-muted small">- ${formatBRL(fin.potentialDiscount)}</div>
          <span class="badge bg-danger text-white" style="font-size: 0.65rem;">
            Perdido (após venc.)
          </span>
        `;
      }
    }

    const splitSubtitle = bill.rule === 'split50'
      ? `<div class="text-primary fw-medium" style="font-size: 0.72rem;">Cota 50% de ${formatBRL(fin.rawFull)} = ${formatBRL(fin.baseAmount)}</div>`
      : '';

    const paidDateBadge = bill.isPaid && bill.paidDate
      ? `<div class="text-success" style="font-size: 0.68rem;">Pago em ${formatDateBR(bill.paidDate)}</div>`
      : '';

    return `
      <tr class="${rowClass}"
        data-bill-id="${bill.id}"
        ondragover="handleBillDragOver(event)"
        ondragleave="handleBillDragLeave(event)"
        ondrop="handleBillDrop(event, '${bill.id}')">
        <td class="text-center ps-2">
          <span class="drag-handle d-inline-flex align-items-center justify-content-center p-1"
            draggable="${!month.closed}"
            ondragstart="handleBillDragStart(event, '${bill.id}')"
            ondragend="handleBillDragEnd()"
            title="Segure e arraste para reordenar">
            <i class="bi bi-grip-vertical"></i>
          </span>
        </td>
        <td class="text-center">
          <input class="form-check-input bill-check" type="checkbox"
            ${bill.isPaid ? 'checked' : ''}
            ${month.closed ? 'disabled' : ''}
            onchange="toggleBillPaid('${bill.id}', this.checked)"
            title="Marcar como pago" />
        </td>
        <td>${dueBadge}</td>
        <td>
          <div class="d-flex flex-wrap align-items-center gap-1">
            <span class="${nameClass}">${bill.name}</span>
            ${getRuleBadge(bill.rule)}
          </div>
          ${splitSubtitle}
          ${bill.notes ? `<div class="text-muted" style="font-size: 0.74rem;">${bill.notes}</div>` : ''}
        </td>
        <td class="d-none d-lg-table-cell">
          <span class="badge bg-light text-secondary border fw-medium">${bill.category}</span>
        </td>
        <td class="text-end">
          <input type="number" step="0.01" min="0"
            class="form-control form-control-sm inline-amount-input ms-auto"
            value="${Number(bill.fullAmount || 0).toFixed(2)}"
            ${month.closed ? 'disabled' : ''}
            onchange="inlineUpdateBillFullAmount('${bill.id}', this.value)"
            title="Valor cheio / integral" />
        </td>
        <td class="text-end">${discountCellHTML}</td>
        <td class="text-end fw-bold ${finalCellColor}">
          ${formatBRL(fin.finalAmount)}
        </td>
        <td class="text-end d-none d-md-table-cell">
          <input type="number" step="0.01" min="0"
            class="form-control form-control-sm inline-amount-input ms-auto ${bill.isPaid ? 'text-success' : 'text-muted'}"
            value="${Number(bill.paidAmount || 0).toFixed(2)}"
            ${month.closed ? 'disabled' : ''}
            onchange="inlineUpdateBillPaidAmount('${bill.id}', this.value)"
            title="Valor efetivamente pago" />
          ${paidDateBadge}
        </td>
        <td class="text-center">
          <span class="badge rounded-pill ${status.badgeClass} fw-semibold px-2 py-1" style="${status.customStyle || ''}">
            <i class="bi ${status.icon} me-1"></i>${status.label}
          </span>
        </td>
        <td class="text-end pe-3">
          <div class="btn-group btn-group-sm" role="group">
            <button type="button" class="btn btn-outline-secondary border-0" onclick="openBillModal('${bill.id}')" ${month.closed ? 'disabled' : ''} title="Editar conta e desconto">
              <i class="bi bi-pencil-square"></i>
            </button>
            <button type="button" class="btn btn-outline-danger border-0" onclick="confirmDeleteBill('${bill.id}')" ${month.closed ? 'disabled' : ''} title="Excluir conta">
              <i class="bi bi-trash3"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function getStreamingInstallmentLabel(st) {
  const total = parseInt(st.totalMonths, 10) || 0;
  if (total <= 0) return 'Recorrente mensal';
  const curr = Math.min(total, Math.max(1, parseInt(st.currentInstallment, 10) || 1));
  return `Parcela ${curr}/${total} (${total} meses)`;
}

function renderStreamingSection(month) {
  const grid = document.getElementById('streaming-grid');
  if (month.streamings.length === 0) {
    grid.innerHTML = `<div class="col-12 py-4 text-center text-muted small">Nenhum plano de streaming cadastrado neste mês.</div>`;
    return;
  }

  grid.innerHTML = month.streamings.map(st => {
    const opacityClass = st.active ? '' : 'opacity-50';
    const titleClass = st.active ? 'fw-bold text-dark' : 'text-decoration-line-through text-muted';
    const totalMonths = parseInt(st.totalMonths, 10) || 0;
    const currInst = Math.min(totalMonths || 1, Math.max(1, parseInt(st.currentInstallment, 10) || 1));
    const installmentBadge = totalMonths > 0
      ? `<span class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle mt-1" style="font-size: 0.68rem;">
          <i class="bi bi-calendar2-range me-1"></i>${currInst}/${totalMonths} meses
        </span>`
      : `<span class="badge bg-light text-secondary border mt-1" style="font-size: 0.68rem;">Mensal</span>`;

    return `
      <div class="col-12 col-md-6 col-lg-4">
        <div class="streaming-item-card p-3 h-100 d-flex align-items-center justify-content-between gap-2 ${opacityClass}">
          <div class="d-flex align-items-start gap-2 text-truncate">
            <input class="form-check-input bill-check mt-1" type="checkbox"
              ${st.active ? 'checked' : ''}
              ${month.closed ? 'disabled' : ''}
              onchange="toggleStreamingActive('${st.id}', this.checked)" />
            <div class="text-truncate">
              <div class="${titleClass} small text-truncate" title="${st.name}">${st.name}</div>
              <div class="d-flex flex-wrap gap-1">
                <span class="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle mt-1" style="font-size: 0.68rem;">
                  <i class="bi bi-credit-card me-1"></i>${st.card || 'Cartão'}
                </span>
                ${installmentBadge}
              </div>
            </div>
          </div>

          <div class="d-flex align-items-center gap-1 flex-shrink-0">
            <div class="text-end">
              <small class="d-block text-muted" style="font-size: 0.65rem;">R$/mês</small>
              <input type="number" step="0.01" min="0"
                class="form-control form-control-sm text-end fw-bold"
                style="width: 86px;"
                value="${Number(st.amount || 0).toFixed(2)}"
                ${month.closed ? 'disabled' : ''}
                onchange="inlineUpdateStreamingAmount('${st.id}', this.value)" />
            </div>
            <div class="btn-group-vertical btn-group-sm">
              <button type="button" class="btn btn-link text-secondary p-1" onclick="openStreamingModal('${st.id}')" ${month.closed ? 'disabled' : ''} title="Editar">
                <i class="bi bi-pencil small"></i>
              </button>
              <button type="button" class="btn btn-link text-danger p-1" onclick="confirmDeleteStreaming('${st.id}')" ${month.closed ? 'disabled' : ''} title="Excluir">
                <i class="bi bi-trash small"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function updateKPIs(month) {
  const countableBills = month.bills.filter(b => b.rule !== 'composto_aluguel');

  let totalCheio = 0;
  let totalDescontoAplicado = 0;
  let totalFinalAPagar = 0;
  let totalPago = 0;
  let faltaPagar = 0;
  let totalCartoes = 0;
  let overdueCount = 0;

  countableBills.forEach(b => {
    const fin = calculateBillFinancials(b, month.key);
    const stInfo = getBillStatusInfo(b, month.key);
    totalCheio += fin.baseAmount;
    totalDescontoAplicado += fin.appliedDiscount;
    totalFinalAPagar += fin.finalAmount;

    if (b.isPaid) {
      totalPago += (Number(b.paidAmount) || fin.finalAmount);
    } else {
      faltaPagar += fin.finalAmount;
      if (stInfo.code === 'overdue') overdueCount++;
    }

    if (b.category.toLowerCase().includes('cart')) {
      totalCartoes += fin.finalAmount;
    }
  });

  const activeBills = countableBills.filter(b => !(b.rule === 'eventual' && Number(b.fullAmount) === 0));
  const paidCount = activeBills.filter(b => b.isPaid).length;
  const pendingCount = activeBills.filter(b => !b.isPaid).length;
  const progressPct = activeBills.length > 0 ? Math.round((paidCount / activeBills.length) * 100) : 0;

  const activeStreamings = month.streamings.filter(s => s.active);
  const totalStreamingMensal = activeStreamings.reduce((acc, s) => acc + (Number(s.amount) || 0), 0);
  const totalStreamingAnual = totalStreamingMensal * 12;

  const streamingSharePct = totalCartoes > 0
    ? ((totalStreamingMensal / totalCartoes) * 100).toFixed(1)
    : '0.0';

  document.getElementById('kpi-total-previsto').textContent = formatBRL(totalFinalAPagar);
  document.getElementById('kpi-descontos-economizados').innerHTML =
    `<i class="bi bi-tag-fill me-1"></i>Economia em descontos: ${formatBRL(totalDescontoAplicado)}`;
  document.getElementById('kpi-total-pago').textContent = formatBRL(totalPago);
  document.getElementById('kpi-pagas-count').textContent = `${paidCount} de ${activeBills.length} contas liquidadas`;
  document.getElementById('kpi-falta-pagar').textContent = formatBRL(faltaPagar);

  const faltaCard = document.getElementById('kpi-falta-card');
  const faltaLabel = document.getElementById('kpi-falta-label');
  const faltaIcon = document.getElementById('kpi-falta-icon');
  const faltaVal = document.getElementById('kpi-falta-pagar');
  const pendCountEl = document.getElementById('kpi-pendentes-count');

  if (faltaPagar <= 0) {
    faltaCard.className = 'card card-kpi h-100 shadow-xs';
    faltaLabel.className = 'text-uppercase fw-bold text-success';
    faltaIcon.className = 'kpi-icon bg-success-subtle text-success';
    faltaIcon.innerHTML = '<i class="bi bi-check2-all"></i>';
    faltaVal.className = 'kpi-value mb-1 text-success';
    pendCountEl.style.color = '#15803d';
    pendCountEl.textContent = 'Tudo quitado neste mês';
  } else if (overdueCount > 0) {
    faltaCard.className = 'card card-kpi h-100 shadow-xs border-danger';
    faltaLabel.className = 'text-uppercase fw-bold text-danger';
    faltaIcon.className = 'kpi-icon bg-danger text-white';
    faltaIcon.innerHTML = '<i class="bi bi-exclamation-triangle-fill"></i>';
    faltaVal.className = 'kpi-value mb-1 text-danger';
    pendCountEl.style.color = '#dc2626';
    pendCountEl.textContent = `${pendingCount} pendente(s) (${overdueCount} atrasada(s))`;
  } else {
    faltaCard.className = 'card card-kpi h-100 shadow-xs border-warning';
    faltaLabel.className = 'text-uppercase fw-bold';
    faltaLabel.style.color = '#c2410c';
    faltaIcon.className = 'kpi-icon text-white';
    faltaIcon.style.backgroundColor = '#ea580c';
    faltaIcon.innerHTML = '<i class="bi bi-hourglass-split"></i>';
    faltaVal.className = 'kpi-value mb-1';
    faltaVal.style.color = '#c2410c';
    pendCountEl.style.color = '#ea580c';
    pendCountEl.textContent = `${pendingCount} conta(s) pendente(s)`;
  }

  document.getElementById('kpi-progresso-pct').textContent = `${progressPct}%`;
  document.getElementById('kpi-progresso-bar').style.width = `${progressPct}%`;
  document.getElementById('kpi-streaming-mini').textContent = `${formatBRL(totalStreamingMensal)}/mês`;

  document.getElementById('table-foot-cheio').textContent = formatBRL(totalCheio);
  document.getElementById('table-foot-desconto').textContent = `- ${formatBRL(totalDescontoAplicado)}`;
  document.getElementById('table-foot-final').textContent = formatBRL(totalFinalAPagar);
  document.getElementById('table-foot-pago').textContent = formatBRL(totalPago);

  document.getElementById('streaming-total-mensal').textContent = formatBRL(totalStreamingMensal);
  document.getElementById('streaming-total-anual').textContent = formatBRL(totalStreamingAnual);
  document.getElementById('streaming-card-share-text').textContent =
    `Representa ${streamingSharePct}% do total previsto nos cartões de crédito (${formatBRL(totalCartoes)}).`;

  const byCard = {};
  activeStreamings.forEach(s => {
    const c = s.card || 'Outros';
    byCard[c] = (byCard[c] || 0) + (Number(s.amount) || 0);
  });
  document.getElementById('streaming-by-card-breakdown').innerHTML = Object.entries(byCard).map(([card, val]) =>
    `<span class="badge bg-light text-dark border fw-semibold">${card}: ${formatBRL(val)}</span>`
  ).join('');
}

function toggleBillPaid(billId, isChecked) {
  const month = getCurrentMonth();
  if (month.closed) return;
  const bill = month.bills.find(b => b.id === billId);
  if (!bill) return;

  bill.isPaid = isChecked;
  if (isChecked) {
    const todayISO = getTodayISO();
    const dueInfo = resolveEffectiveDueDate(bill.dueDay, month.key);
    if (!bill.paidDate) {
      if (dueInfo && dueInfo.effectiveISO && todayISO <= dueInfo.effectiveISO) {
        bill.paidDate = todayISO;
      } else if (dueInfo && dueInfo.effectiveISO && bill.discountType !== 'none' && bill.discountCondition === 'until_due') {
        bill.paidDate = dueInfo.effectiveISO;
      } else {
        bill.paidDate = todayISO;
      }
    }
    const fin = calculateBillFinancials(bill, month.key);
    bill.paidAmount = Number(fin.finalAmount.toFixed(2));
  } else {
    bill.paidAmount = 0;
    bill.paidDate = '';
  }

  saveState();
  renderApp();
  showToast(isChecked ? `"${bill.name}" marcada como paga (${formatBRL(bill.paidAmount)}).` : `"${bill.name}" marcada como pendente.`);
}

function inlineUpdateBillFullAmount(billId, rawValue) {
  const month = getCurrentMonth();
  if (month.closed) return;
  const bill = month.bills.find(b => b.id === billId);
  if (!bill) return;

  bill.fullAmount = Math.max(0, parseDecimalInput(rawValue));
  if (bill.isPaid) {
    const fin = calculateBillFinancials(bill, month.key);
    bill.paidAmount = Number(fin.finalAmount.toFixed(2));
  }

  saveState();
  renderApp();
}

function inlineUpdateBillPaidAmount(billId, rawValue) {
  const month = getCurrentMonth();
  if (month.closed) return;
  const bill = month.bills.find(b => b.id === billId);
  if (!bill) return;

  const val = Math.max(0, parseDecimalInput(rawValue));
  bill.paidAmount = val;
  if (val > 0 && !bill.isPaid) {
    bill.isPaid = true;
    if (!bill.paidDate) bill.paidDate = getTodayISO();
  }

  saveState();
  renderApp();
}

function toggleStreamingActive(streamingId, isActive) {
  const month = getCurrentMonth();
  if (month.closed) return;
  const st = month.streamings.find(s => s.id === streamingId);
  if (!st) return;
  st.active = isActive;
  saveState();
  renderApp();
}

function inlineUpdateStreamingAmount(streamingId, rawValue) {
  const month = getCurrentMonth();
  if (month.closed) return;
  const st = month.streamings.find(s => s.id === streamingId);
  if (!st) return;
  st.amount = Math.max(0, parseFloat(rawValue) || 0);
  saveState();
  renderApp();
}

function openBillModal(billId = null) {
  const month = getCurrentMonth();
  if (month.closed) return;

  const form = document.getElementById('form-bill');
  form.reset();
  document.getElementById('bill-id').value = '';

  if (billId) {
    const bill = month.bills.find(b => b.id === billId);
    if (!bill) return;
    document.getElementById('modal-bill-title').textContent = 'Editar Conta';
    document.getElementById('bill-id').value = bill.id;
    document.getElementById('bill-name').value = bill.name;
    document.getElementById('bill-category').value = bill.category;
    document.getElementById('bill-due-day').value = bill.dueDay || '';
    document.getElementById('bill-rule').value = bill.rule || 'mensal';
    document.getElementById('bill-full-amount').value = bill.fullAmount || '';
    document.getElementById('bill-discount-type').value = bill.discountType || 'none';
    document.getElementById('bill-discount-value').value = bill.discountValue || '';
    document.getElementById('bill-discount-condition').value = bill.discountCondition || 'unconditional';
    document.getElementById('bill-is-paid').checked = !!bill.isPaid;
    document.getElementById('bill-paid-date').value = bill.paidDate || '';
    document.getElementById('bill-paid-amount').value = bill.paidAmount || '';
    document.getElementById('bill-notes').value = bill.notes || '';
  } else {
    document.getElementById('modal-bill-title').textContent = 'Adicionar Nova Conta';
    document.getElementById('bill-rule').value = 'mensal';
    document.getElementById('bill-discount-type').value = 'none';
    document.getElementById('bill-discount-condition').value = 'unconditional';
  }

  updateBillModalPreview();
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-bill')).show();
}

function handleModalPaidToggle() {
  const month = getCurrentMonth();
  const isPaid = document.getElementById('bill-is-paid').checked;
  const dateInput = document.getElementById('bill-paid-date');
  if (isPaid && !dateInput.value) {
    const dueDay = parseInt(document.getElementById('bill-due-day').value, 10) || null;
    const dType = document.getElementById('bill-discount-type').value;
    const dCond = document.getElementById('bill-discount-condition').value;
    const dueInfo = resolveEffectiveDueDate(dueDay, month.key);
    const todayISO = getTodayISO();

    if (dueInfo && dueInfo.effectiveISO && todayISO <= dueInfo.effectiveISO) {
      dateInput.value = todayISO;
    } else if (dueInfo && dueInfo.effectiveISO && dType !== 'none' && dCond === 'until_due') {
      dateInput.value = dueInfo.effectiveISO;
    } else {
      dateInput.value = todayISO;
    }
  } else if (!isPaid) {
    dateInput.value = '';
    document.getElementById('bill-paid-amount').value = '';
  }
  updateBillModalPreview();
}

function updateBillModalPreview() {
  const month = getCurrentMonth();
  const dType = document.getElementById('bill-discount-type').value;
  const valCol = document.getElementById('discount-value-col');
  const condCol = document.getElementById('discount-condition-col');
  const prefix = document.getElementById('bill-discount-prefix');
  const valLabel = document.getElementById('bill-discount-value-label');
  const rule = document.getElementById('bill-rule').value;

  document.getElementById('bill-full-amount-label').textContent =
    rule === 'split50' ? 'Valor Total do Boleto (100%)' : 'Valor Cheio / Integral (R$)';

  if (dType === 'none') {
    valCol.classList.add('opacity-50');
    condCol.classList.add('opacity-50');
    document.getElementById('bill-discount-value').disabled = true;
    document.getElementById('bill-discount-condition').disabled = true;
  } else {
    valCol.classList.remove('opacity-50');
    condCol.classList.remove('opacity-50');
    document.getElementById('bill-discount-value').disabled = false;
    document.getElementById('bill-discount-condition').disabled = false;
    prefix.textContent = dType === 'percent' ? '%' : 'R$';
    valLabel.textContent = dType === 'percent' ? 'Percentual (%)' : 'Desconto (R$)';
  }

  const tempBill = {
    dueDay: parseInt(document.getElementById('bill-due-day').value, 10) || null,
    rule: rule,
    fullAmount: parseDecimalInput(document.getElementById('bill-full-amount').value),
    discountType: dType,
    discountValue: parseDecimalInput(document.getElementById('bill-discount-value').value),
    discountCondition: document.getElementById('bill-discount-condition').value,
    isPaid: document.getElementById('bill-is-paid').checked,
    paidDate: document.getElementById('bill-paid-date').value
  };

  const fin = calculateBillFinancials(tempBill, month.key);
  document.getElementById('preview-base-val').textContent = formatBRL(fin.baseAmount);
  document.getElementById('preview-discount-val').textContent = `- ${formatBRL(fin.appliedDiscount)}`;
  document.getElementById('preview-final-val').textContent = formatBRL(fin.finalAmount);

  const rolloverAlert = document.getElementById('modal-due-rollover-alert');
  if (fin.dueInfo && fin.dueInfo.shifted) {
    rolloverAlert.classList.remove('d-none');
    rolloverAlert.innerHTML = `<i class="bi bi-calendar-event me-1"></i><strong>Prorrogação automática:</strong> Dia ${String(fin.dueInfo.originalDay).padStart(2, '0')} cai em <strong>${fin.dueInfo.shiftReason}</strong>. Vencimento efetivo considerado: <strong>${fin.dueInfo.effectiveFormattedFull}</strong>.`;
  } else {
    rolloverAlert.classList.add('d-none');
  }

  const pill = document.getElementById('modal-discount-status-pill');
  if (fin.discountStatus === 'none') {
    pill.className = 'badge bg-secondary-subtle text-secondary-emphasis';
    pill.textContent = 'Sem desconto';
  } else if (fin.discountStatus === 'applied_unconditional') {
    pill.className = 'badge bg-success-subtle text-success-emphasis';
    pill.textContent = 'Desconto sempre aplicado';
  } else if (fin.discountStatus === 'eligible_until_due') {
    pill.className = 'badge bg-info-subtle text-info-emphasis';
    const limitTxt = fin.dueInfo ? fin.dueInfo.effectiveFormattedShort : `dia ${String(tempBill.dueDay).padStart(2, '0')}`;
    pill.textContent = `Válido até ${limitTxt}`;
  } else if (fin.discountStatus === 'applied_on_time') {
    pill.className = 'badge bg-success text-white';
    pill.textContent = 'Pago no prazo (desconto garantido)';
  } else {
    pill.className = 'badge bg-danger text-white';
    pill.textContent = 'Fora do prazo (cobrado valor cheio)';
  }

  if (tempBill.isPaid) {
    document.getElementById('bill-paid-amount').value = fin.finalAmount.toFixed(2);
  }
}

function saveBillForm(event) {
  event.preventDefault();
  const month = getCurrentMonth();
  if (month.closed) return;

  const id = document.getElementById('bill-id').value;
  const name = document.getElementById('bill-name').value.trim();
  const category = document.getElementById('bill-category').value.trim();
  const dueRaw = document.getElementById('bill-due-day').value;
  const dueDay = dueRaw ? Math.min(31, Math.max(1, parseInt(dueRaw, 10))) : null;
  const rule = document.getElementById('bill-rule').value;
  const fullAmount = Math.max(0, parseDecimalInput(document.getElementById('bill-full-amount').value));
  const discountType = document.getElementById('bill-discount-type').value;
  const discountValue = Math.max(0, parseDecimalInput(document.getElementById('bill-discount-value').value));
  const discountCondition = document.getElementById('bill-discount-condition').value;
  const isPaid = document.getElementById('bill-is-paid').checked;
  const rawPaidDate = document.getElementById('bill-paid-date').value;
  const paidDate = isPaid ? (parseDateInputToISO(rawPaidDate) || getTodayISO()) : '';
  const notes = document.getElementById('bill-notes').value.trim();

  const tempObj = { dueDay, rule, fullAmount, discountType, discountValue, discountCondition, isPaid, paidDate };
  const fin = calculateBillFinancials(tempObj, month.key);

  let paidAmount = Math.max(0, parseDecimalInput(document.getElementById('bill-paid-amount').value));
  if (isPaid && paidAmount === 0) paidAmount = Number(fin.finalAmount.toFixed(2));
  if (!isPaid) paidAmount = 0;

  const record = {
    id: id || generateId(),
    name, category, dueDay, rule, fullAmount,
    discountType, discountValue, discountCondition,
    paidAmount, paidDate, isPaid, notes
  };

  if (id) {
    const idx = month.bills.findIndex(b => b.id === id);
    if (idx !== -1) month.bills[idx] = record;
    showToast(`Conta "${name}" atualizada.`);
  } else {
    month.bills.push(record);
    showToast(`Conta "${name}" adicionada ao mês.`);
  }

  saveState();
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-bill')).hide();
  renderApp();
}

function confirmDeleteBill(billId) {
  const month = getCurrentMonth();
  if (month.closed) return;
  const bill = month.bills.find(b => b.id === billId);
  if (!bill) return;

  openConfirmDialog('Excluir Conta', `Deseja remover "${bill.name}" de ${month.label}?`, () => {
    month.bills = month.bills.filter(b => b.id !== billId);
    saveState();
    renderApp();
    showToast(`Conta "${bill.name}" excluída.`);
  });
}

function openStreamingModal(streamingId = null) {
  const month = getCurrentMonth();
  if (month.closed) return;

  const form = document.getElementById('form-streaming');
  form.reset();
  document.getElementById('streaming-id').value = '';

  if (streamingId) {
    const st = month.streamings.find(s => s.id === streamingId);
    if (!st) return;
    document.getElementById('modal-streaming-title').textContent = 'Editar Assinatura';
    document.getElementById('streaming-id').value = st.id;
    document.getElementById('streaming-name').value = st.name;
    document.getElementById('streaming-card').value = st.card;
    document.getElementById('streaming-amount').value = st.amount || '';
    document.getElementById('streaming-total-months').value = st.totalMonths || '';
    document.getElementById('streaming-current-installment').value = st.currentInstallment || '';
    document.getElementById('streaming-active').checked = !!st.active;
  } else {
    document.getElementById('modal-streaming-title').textContent = 'Novo Plano de Streaming';
    document.getElementById('streaming-total-months').value = '';
    document.getElementById('streaming-current-installment').value = '';
    document.getElementById('streaming-active').checked = true;
  }

  bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-streaming')).show();
}

function saveStreamingForm(event) {
  event.preventDefault();
  const month = getCurrentMonth();
  if (month.closed) return;

  const id = document.getElementById('streaming-id').value;
  const name = document.getElementById('streaming-name').value.trim();
  const card = document.getElementById('streaming-card').value.trim() || 'Cartão';
  const amount = parseFloat(document.getElementById('streaming-amount').value) || 0;
  const totalMonths = Math.max(0, parseInt(document.getElementById('streaming-total-months').value, 10) || 0);
  const rawCurrent = parseInt(document.getElementById('streaming-current-installment').value, 10) || 1;
  const currentInstallment = totalMonths > 0 ? Math.min(totalMonths, Math.max(1, rawCurrent)) : 1;
  const active = document.getElementById('streaming-active').checked;

  if (id) {
    const idx = month.streamings.findIndex(s => s.id === id);
    if (idx !== -1) {
      month.streamings[idx] = {
        ...month.streamings[idx],
        name, card, amount, totalMonths, currentInstallment, active
      };
    }
    showToast(`Assinatura "${name}" atualizada.`);
  } else {
    month.streamings.push({
      id: generateId(),
      name, card, amount, totalMonths, currentInstallment, active
    });
    showToast(`Assinatura "${name}" adicionada.`);
  }

  saveState();
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-streaming')).hide();
  renderApp();
}

function confirmDeleteStreaming(streamingId) {
  const month = getCurrentMonth();
  if (month.closed) return;
  const st = month.streamings.find(s => s.id === streamingId);
  if (!st) return;

  openConfirmDialog('Excluir Streaming', `Deseja remover "${st.name}" dos planos de streaming?`, () => {
    month.streamings = month.streamings.filter(s => s.id !== streamingId);
    saveState();
    renderApp();
    showToast(`Assinatura "${st.name}" removida.`);
  });
}

function handleMonthChange(monthKey) {
  if (appState.months[monthKey]) {
    appState.activeMonthKey = monthKey;
    saveState();
    renderApp();
  }
}

function navigateMonth(direction) {
  const keys = Object.keys(appState.months).sort();
  const idx = keys.indexOf(appState.activeMonthKey);
  const nextIdx = idx + direction;
  if (nextIdx >= 0 && nextIdx < keys.length) {
    handleMonthChange(keys[nextIdx]);
  }
}

function toggleCloseMonth() {
  const month = getCurrentMonth();
  if (!month) return;

  if (!month.closed) {
    openConfirmDialog(
      `Fechar ${month.label}?`,
      'Ao fechar o mês, os lançamentos ficam protegidos como histórico e serão sincronizados com a planilha (se configurada).',
      () => {
        month.closed = true;
        month.closedAt = new Date().toISOString();
        saveState();
        renderApp();
        showToast(`${month.label} foi fechado.`);
        if (appState.webhookUrl) syncCurrentMonthToSheets(true);
      }
    );
  } else {
    month.closed = false;
    month.closedAt = null;
    saveState();
    renderApp();
    showToast(`${month.label} reaberto para edição.`);
  }
}

function openNewMonthModal() {
  const keys = Object.keys(appState.months).sort();
  const lastKey = keys[keys.length - 1];
  const [yStr, mStr] = lastKey.split('-');
  let nextM = parseInt(mStr, 10) + 1;
  let nextY = parseInt(yStr, 10);
  if (nextM > 12) {
    nextM = 1;
    nextY += 1;
  }
  document.getElementById('new-month-name').value = String(nextM).padStart(2, '0');
  document.getElementById('new-month-year').value = nextY;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-new-month')).show();
}

function createNewMonth(event) {
  event.preventDefault();
  const mVal = document.getElementById('new-month-name').value;
  const yVal = document.getElementById('new-month-year').value;
  const keepValues = document.getElementById('new-month-keep-values').checked;
  const closePrevious = document.getElementById('new-month-close-previous').checked;

  const newKey = `${yVal}-${mVal}`;
  const newLabel = `${MONTH_NAMES_PT[mVal]} ${yVal}`;

  if (appState.months[newKey]) {
    appState.activeMonthKey = newKey;
    saveState();
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-new-month')).hide();
    renderApp();
    showToast(`O mês ${newLabel} já existia e foi aberto.`);
    return;
  }

  const currentMonth = getCurrentMonth();
  if (closePrevious && currentMonth && !currentMonth.closed) {
    currentMonth.closed = true;
    currentMonth.closedAt = new Date().toISOString();
  }

  const clonedBills = currentMonth.bills.map(b => ({
    ...b,
    id: generateId(),
    isPaid: false,
    paidAmount: 0,
    paidDate: '',
    fullAmount: keepValues ? (b.fullAmount || 0) : 0
  }));

  const clonedStreamings = currentMonth.streamings.map(s => {
    const total = parseInt(s.totalMonths, 10) || 0;
    const curr = parseInt(s.currentInstallment, 10) || 1;
    if (total > 0) {
      const nextInst = curr + 1;
      const stillRunning = s.active && nextInst <= total;
      return {
        ...s,
        id: generateId(),
        currentInstallment: Math.min(total, nextInst),
        active: stillRunning
      };
    }
    return {
      ...s,
      id: generateId()
    };
  });

  appState.months[newKey] = {
    key: newKey,
    label: newLabel,
    closed: false,
    closedAt: null,
    bills: clonedBills,
    streamings: clonedStreamings
  };

  appState.activeMonthKey = newKey;
  saveState();
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-new-month')).hide();
  renderApp();
  showToast(`Planilha de ${newLabel} criada.`);

  if (appState.webhookUrl) syncCurrentMonthToSheets(true);
}

function openHolidaysModal() {
  renderHolidaysModalContent();
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-holidays')).show();
}

function renderHolidaysModalContent() {
  const month = getCurrentMonth();
  const year = month ? Number(month.key.split('-')[0]) : new Date().getFullYear();

  const customListEl = document.getElementById('custom-holidays-list');
  const customHolidays = Array.isArray(appState.customHolidays) ? appState.customHolidays : [];

  if (customHolidays.length === 0) {
    customListEl.innerHTML = `<div class="text-muted fst-italic">Nenhum feriado personalizado cadastrado.</div>`;
  } else {
    const sortedCustom = [...customHolidays].sort((a, b) => a.date.localeCompare(b.date));
    customListEl.innerHTML = `<div class="d-flex flex-wrap gap-2">` + sortedCustom.map(item => `
      <span class="badge bg-light text-dark border d-inline-flex align-items-center gap-2 py-1 px-2">
        <span><strong>${formatDateBR(item.date)}</strong> - ${item.name}</span>
        <button type="button" class="btn-close" style="font-size: 0.6rem;" onclick="removeCustomHoliday('${item.id}')" aria-label="Remover"></button>
      </span>
    `).join('') + `</div>`;
  }

  document.getElementById('built-in-holidays-title').textContent = `Feriados Automáticos Considerados em ${year}`;
  const holidaysMap = getHolidaysMapForYear(year);
  const sortedDates = Object.keys(holidaysMap).filter(d => d.startsWith(`${year}-`)).sort();

  document.getElementById('built-in-holidays-tbody').innerHTML = sortedDates.map(iso => {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d, 12, 0, 0);
    const weekdayName = WEEKDAY_FULL_PT[dt.getDay()];
    return `
      <tr>
        <td class="ps-3 fw-semibold">${formatDateBR(iso)}</td>
        <td class="text-muted">${weekdayName}</td>
        <td>${holidaysMap[iso]}</td>
      </tr>
    `;
  }).join('');
}

function addCustomHoliday(event) {
  event.preventDefault();
  const dateVal = document.getElementById('custom-holiday-date').value;
  const nameVal = document.getElementById('custom-holiday-name').value.trim();
  if (!dateVal || !nameVal) return;

  if (!Array.isArray(appState.customHolidays)) appState.customHolidays = [];
  appState.customHolidays.push({ id: generateId(), date: dateVal, name: nameVal });
  saveState();

  document.getElementById('custom-holiday-date').value = '';
  document.getElementById('custom-holiday-name').value = '';
  renderHolidaysModalContent();
  renderApp();
  showToast(`Feriado "${nameVal}" adicionado.`);
}

function removeCustomHoliday(id) {
  if (!Array.isArray(appState.customHolidays)) return;
  appState.customHolidays = appState.customHolidays.filter(h => h.id !== id);
  saveState();
  renderHolidaysModalContent();
  renderApp();
  showToast('Feriado personalizado removido.');
}

function resetToDefaultTemplate() {
  openConfirmDialog(
    'Restaurar Modelo Inicial?',
    'Isso apagará alterações locais e voltará para a estrutura inicial de Dezembro 2026.',
    () => {
      localStorage.removeItem(STORAGE_KEY);
      appState = createInitialTemplateData();
      saveState();
      renderApp();
      showToast('Modelo inicial restaurado.');
    }
  );
}

function openSheetsModal() {
  document.getElementById('sheets-spreadsheet-url').value = appState.sheetsUrl || '';
  document.getElementById('sheets-open-link').href = appState.sheetsUrl || 'https://docs.google.com/spreadsheets';
  document.getElementById('sheets-webhook-url').value = appState.webhookUrl || '';
  document.getElementById('sheets-connection-feedback').classList.add('d-none');
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-sheets')).show();
}

function saveSpreadsheetUrl() {
  const url = document.getElementById('sheets-spreadsheet-url').value.trim();
  appState.sheetsUrl = url;
  document.getElementById('sheets-open-link').href = url || 'https://docs.google.com/spreadsheets';
  saveState();
  showToast('Link da planilha salvo localmente!');
}

function saveWebhookUrl() {
  const url = document.getElementById('sheets-webhook-url').value.trim();
  appState.webhookUrl = url;
  saveState();
  updateSheetsStatusDot();
  showToast('URL do Google Apps Script salva.');
}

function setHeaderSyncState(state, label) {
  const btn = document.getElementById('btn-header-sync');
  const icon = document.getElementById('header-sync-icon');
  const text = document.getElementById('header-sync-text');
  const sideIcon = document.getElementById('sidebar-sync-icon');
  const sideText = document.getElementById('sidebar-sync-text');
  if (!btn || !icon || !text) return;

  btn.className = 'btn btn-sm fw-semibold d-inline-flex align-items-center justify-content-center gap-1';
  if (state === 'loading') {
    btn.classList.add('btn-warning');
    icon.className = 'bi bi-arrow-repeat';
    text.textContent = label || 'Sincronizando...';
    if (sideIcon) sideIcon.className = 'bi bi-arrow-repeat fs-6 flex-shrink-0';
    if (sideText) sideText.textContent = 'Sincronizando...';
  } else if (state === 'success') {
    btn.classList.add('btn-success');
    icon.className = 'bi bi-check-circle-fill';
    text.textContent = label || 'Sincronizado!';
    if (sideIcon) sideIcon.className = 'bi bi-check-circle-fill fs-6 flex-shrink-0';
    if (sideText) sideText.textContent = 'Sincronizado';
  } else if (state === 'error') {
    btn.classList.add('btn-danger');
    icon.className = 'bi bi-exclamation-triangle-fill';
    text.textContent = label || 'Erro';
    if (sideIcon) sideIcon.className = 'bi bi-exclamation-triangle-fill fs-6 flex-shrink-0';
    if (sideText) sideText.textContent = 'Erro ao enviar';
  } else {
    btn.classList.add('btn-success');
    icon.className = 'bi bi-cloud-arrow-up';
    text.textContent = label || 'Sincronizar';
    if (sideIcon) sideIcon.className = 'bi bi-cloud-arrow-up fs-6 flex-shrink-0';
    if (sideText) sideText.textContent = 'Sincronizar Sheets';
  }
}

function showSheetsModalFeedback(type, htmlMessage) {
  const fb = document.getElementById('sheets-connection-feedback');
  if (!fb) return;
  fb.className = 'alert mb-3 py-2 px-3';
  if (type === 'success') fb.classList.add('alert-success');
  else if (type === 'error') fb.classList.add('alert-danger');
  else fb.classList.add('alert-warning');
  fb.innerHTML = htmlMessage;
}

async function testSheetsConnection() {
  const scriptUrl = (document.getElementById('sheets-webhook-url')?.value || appState.webhookUrl || '').trim();
  if (!scriptUrl) {
    showSheetsModalFeedback('error', 'Cole primeiro a URL do seu Google Apps Script (<code>/exec</code>) no campo acima.');
    return;
  }
  appState.webhookUrl = scriptUrl;
  saveState();
  updateSheetsStatusDot();

  showSheetsModalFeedback('loading', 'Testando conexão GET com o Google Apps Script...');

  try {
    const res = await fetch(`${scriptUrl}?action=list`, { method: 'GET', redirect: 'follow' });
    const data = await res.json();
    if (data && data.status === 'ok') {
      const abas = Array.isArray(data.sheets) ? data.sheets.join(', ') : 'Nenhuma';
      showSheetsModalFeedback('success', `<strong>Conectado!</strong> Planilha: <strong>${data.spreadsheetName || 'Google Sheets'}</strong> | Abas: ${abas}`);
      showToast('Conexão validada com sucesso.');
    } else {
      showSheetsModalFeedback('error', `Resposta inesperada: ${JSON.stringify(data)}`);
    }
  } catch (err) {
    showSheetsModalFeedback('error', `<strong>Falha ao conectar:</strong> ${err.message}`);
  }
}

async function syncCurrentMonthToSheets(silent = false) {
  const scriptUrl = (appState.webhookUrl || '').trim();
  if (!scriptUrl) {
    if (!silent) {
      showToast('Cole a URL do seu Apps Script em "Config. Sheets" primeiro.');
      openSheetsModal();
    }
    return;
  }

  const month = getCurrentMonth();
  const payload = {
    month: month.label,
    monthKey: month.key,
    monthLabel: month.label,
    closed: Boolean(month.closed),
    bills: month.bills.map(b => {
      const fin = calculateBillFinancials(b, month.key);
      const dueLabel = fin.dueInfo
        ? (fin.dueInfo.shifted ? `${fin.dueInfo.effectiveFormattedFull} (orig. dia ${fin.dueInfo.originalDay})` : fin.dueInfo.effectiveFormattedFull)
        : '';
      return {
        id: b.id,
        paid: Boolean(b.isPaid),
        isPaid: Boolean(b.isPaid),
        paidDate: b.paidDate || '',
        dueDay: dueLabel || b.dueDay || '',
        effectiveDueDate: fin.dueInfo ? fin.dueInfo.effectiveISO : '',
        name: b.name,
        category: b.category,
        rule: b.rule || 'mensal',
        fullAmount: fin.baseAmount,
        discountAmount: fin.appliedDiscount,
        effectiveAmount: fin.finalAmount,
        paidAmount: Number(b.paidAmount || 0),
        notes: b.notes || ''
      };
    }),
    streamings: month.streamings.map(s => ({
      id: s.id,
      active: Boolean(s.active),
      name: s.name,
      card: s.card || 'Cartão',
      totalMonths: parseInt(s.totalMonths, 10) || 0,
      currentInstallment: parseInt(s.currentInstallment, 10) || 1,
      installmentLabel: getStreamingInstallmentLabel(s),
      amount: Number(s.amount || 0)
    }))
  };

  setHeaderSyncState('loading', 'Sincronizando...');
  if (!silent) showSheetsModalFeedback('loading', `Enviando <strong>${month.label}</strong> para o Google Sheets...`);

  try {
    const response = await fetch(scriptUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (result && result.status === 'ok') {
      setHeaderSyncState('success', 'Sincronizado');
      showToast(`Aba "${month.label}" atualizada no Google Sheets.`);
      showSheetsModalFeedback('success', `Aba <strong>"${month.label}"</strong> atualizada com sucesso.`);
      setTimeout(() => setHeaderSyncState('idle', 'Sincronizar'), 3500);
    } else {
      throw new Error(result?.message || 'Erro no script');
    }
  } catch (err) {
    try {
      await fetch(scriptUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      setHeaderSyncState('success', 'Enviado');
      showToast(`Dados enviados para "${month.label}".`);
      setTimeout(() => setHeaderSyncState('idle', 'Sincronizar'), 3500);
    } catch (fallbackErr) {
      setHeaderSyncState('error', 'Falha');
      showToast('Falha ao enviar dados para o Google Sheets.');
      setTimeout(() => setHeaderSyncState('idle', 'Sincronizar'), 4000);
    }
  }
}

function copyAppsScriptCode() {
  copyTextFallback(document.getElementById('apps-script-code').textContent);
  showToast('Código do Apps Script copiado.');
}

function copySheetTSV() {
  const month = getCurrentMonth();
  const lines = [['Vencimento Efetivo', 'Conta', 'Categoria', 'Valor Cheio (R$)', 'Desconto (R$)', 'Valor Final (R$)', 'Valor Pago (R$)', 'Status', 'Data Pgto'].join('\t')];
  month.bills.forEach(b => {
    const fin = calculateBillFinancials(b, month.key);
    const dueTxt = fin.dueInfo
      ? (fin.dueInfo.shifted ? `${fin.dueInfo.effectiveFormattedFull} (orig. dia ${fin.dueInfo.originalDay})` : fin.dueInfo.effectiveFormattedFull)
      : '-';
    lines.push([
      dueTxt, b.name, b.category,
      fin.baseAmount.toFixed(2).replace('.', ','),
      fin.appliedDiscount.toFixed(2).replace('.', ','),
      fin.finalAmount.toFixed(2).replace('.', ','),
      Number(b.paidAmount || 0).toFixed(2).replace('.', ','),
      b.isPaid ? 'Pago' : 'Pendente',
      b.paidDate ? formatDateBR(b.paidDate) : '-'
    ].join('\t'));
  });
  copyTextFallback(lines.join('\n'));
  showToast('Tabela copiada! Cole no Google Sheets com Ctrl+V.');
}

function copyTextFallback(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(textarea);
}

function exportToExcel(allMonths = false) {
  if (typeof XLSX === 'undefined') {
    showToast('Biblioteca Excel carregando, tente novamente.');
    return;
  }
  const wb = XLSX.utils.book_new();
  const targetKeys = allMonths ? Object.keys(appState.months).sort() : [appState.activeMonthKey];

  targetKeys.forEach(key => {
    const m = appState.months[key];
    const rows = [
      ['ORGANIZADOR DE CONTAS A PAGAR - ' + m.label.toUpperCase() + (m.closed ? ' (FECHADO)' : '')],
      [],
      ['Vencimento Efetivo', 'Conta', 'Categoria', 'Valor Cheio (R$)', 'Desconto (R$)', 'A Pagar Final (R$)', 'Valor Pago (R$)', 'Status', 'Data Pgto', 'Observações']
    ];

    const orderedBills = getSortedBills(m.bills, m.key);
    orderedBills.forEach(b => {
      const fin = calculateBillFinancials(b, m.key);
      const dueTxt = fin.dueInfo
        ? (fin.dueInfo.shifted ? `${fin.dueInfo.effectiveFormattedFull} (orig. dia ${fin.dueInfo.originalDay})` : fin.dueInfo.effectiveFormattedFull)
        : (b.rule === 'eventual' ? 'Eventual' : 'A definir');
      rows.push([
        dueTxt,
        b.name, b.category,
        fin.baseAmount, fin.appliedDiscount, fin.finalAmount,
        Number(b.paidAmount || 0),
        b.isPaid ? 'Pago' : 'Pendente',
        b.paidDate ? formatDateBR(b.paidDate) : '-',
        b.notes || ''
      ]);
    });

    const countable = orderedBills.filter(b => b.rule !== 'composto_aluguel');
    const totFinal = countable.reduce((s, b) => s + calculateBillFinancials(b, m.key).finalAmount, 0);
    const totPago = countable.reduce((s, b) => s + (b.isPaid ? (Number(b.paidAmount) || calculateBillFinancials(b, m.key).finalAmount) : 0), 0);

    rows.push([]);
    rows.push(['', 'TOTAL CONSOLIDADO', '', '', '', totFinal, totPago, '', '', '']);
    rows.push([]);
    rows.push(['PLANOS DE STREAMING (NO CARTÃO)']);
    rows.push(['Serviço', 'Cartão', 'Duração / Parcelas', 'Valor Mensal (R$)', 'Projeção Anual (R$)', 'Status']);

    m.streamings.forEach(st => {
      const val = Number(st.amount) || 0;
      rows.push([st.name, st.card, getStreamingInstallmentLabel(st), val, val * 12, st.active ? 'Ativo' : 'Inativo']);
    });

    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, m.label.substring(0, 31));
  });

  const fileName = allMonths ? 'Contas_Historico_Completo.xlsx' : `Contas_${getCurrentMonth().label.replace(/\s+/g, '_')}.xlsx`;
  XLSX.writeFile(wb, fileName);
  showToast(`Arquivo "${fileName}" baixado.`);
}

function exportToPDF() {
  if (!window.jspdf) return;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF('l');
  const m = getCurrentMonth();

  doc.setFillColor(0, 91, 102);
  doc.rect(0, 0, 297, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`Organizador de Contas a Pagar — ${m.label}`, 14, 15);

  const orderedBills = getSortedBills(m.bills, m.key);
  const billRows = orderedBills.map(b => {
    const fin = calculateBillFinancials(b, m.key);
    const dueTxt = fin.dueInfo
      ? (fin.dueInfo.shifted ? `${fin.dueInfo.effectiveFormattedShort} (orig. ${String(fin.dueInfo.originalDay).padStart(2, '0')})` : `Dia ${String(fin.dueInfo.originalDay).padStart(2, '0')}`)
      : 'Eventual';
    return [
      dueTxt,
      b.name,
      b.category,
      formatBRL(fin.baseAmount),
      fin.appliedDiscount > 0 ? `- ${formatBRL(fin.appliedDiscount)}` : '-',
      formatBRL(fin.finalAmount),
      formatBRL(b.paidAmount),
      b.isPaid ? 'PAGO' : 'PENDENTE'
    ];
  });

  doc.autoTable({
    startY: 30,
    head: [['Venc.', 'Conta', 'Categoria', 'Cheio', 'Desconto', 'A Pagar', 'Pago', 'Status']],
    body: billRows,
    theme: 'striped',
    headStyles: { fillColor: [0, 91, 102], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 }
  });

  const finalY = doc.lastAutoTable.finalY + 8;
  const totStream = m.streamings.filter(s => s.active).reduce((acc, s) => acc + (Number(s.amount) || 0), 0);
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  doc.text(`Planos de Streaming no Cartão — Mensal: ${formatBRL(totStream)} | Anual (12x): ${formatBRL(totStream * 12)}`, 14, finalY);

  const streamRows = m.streamings.map(s => [
    s.name, s.card, getStreamingInstallmentLabel(s), formatBRL(s.amount), formatBRL((Number(s.amount) || 0) * 12), s.active ? 'Ativo' : 'Inativo'
  ]);

  doc.autoTable({
    startY: finalY + 3,
    head: [['Serviço', 'Cartão', 'Parcelas/Meses', 'Mensal', 'Anual (12x)', 'Status']],
    body: streamRows,
    theme: 'grid',
    headStyles: { fillColor: [30, 27, 75], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 }
  });

  const fileName = `Contas_${m.label.replace(/\s+/g, '_')}.pdf`;
  doc.save(fileName);
  showToast(`PDF "${fileName}" gerado.`);
}

function exportToTXT() {
  const m = getCurrentMonth();
  const lines = [
    '==========================================================================',
    `ORGANIZADOR DE CONTAS A PAGAR - ${m.label.toUpperCase()}`,
    '==========================================================================',
    ''
  ];

  const orderedBills = getSortedBills(m.bills, m.key);
  orderedBills.forEach(b => {
    const fin = calculateBillFinancials(b, m.key);
    const check = b.isPaid ? '[PAGO]' : '[    ]';
    const venc = fin.dueInfo
      ? (fin.dueInfo.shifted ? `${fin.dueInfo.effectiveFormattedShort} (orig. dia ${String(fin.dueInfo.originalDay).padStart(2, '0')})` : `Dia ${String(fin.dueInfo.originalDay).padStart(2, '0')}`)
      : 'Eventual';
    const descTxt = fin.appliedDiscount > 0 ? ` | Desc: -${formatBRL(fin.appliedDiscount)}` : '';
    lines.push(`${check} ${venc} | ${b.name} | Cheio: ${formatBRL(fin.baseAmount)}${descTxt} | Final: ${formatBRL(fin.finalAmount)}`);
  });

  lines.push('');
  lines.push('--- PLANOS DE STREAMING (NO CARTÃO) ---');
  m.streamings.forEach(s => {
    lines.push(`${s.active ? '[ATIVO]' : '[INAT.]'} ${s.name} (${s.card} - ${getStreamingInstallmentLabel(s)}): ${formatBRL(s.amount)}/mês`);
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const fileName = `Contas_${m.label.replace(/\s+/g, '_')}.txt`;
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`Arquivo "${fileName}" baixado.`);
}

function openConfirmDialog(title, message, onConfirm) {
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-message').textContent = message;
  const modalEl = document.getElementById('modal-confirm');
  const modalInstance = bootstrap.Modal.getOrCreateInstance(modalEl);
  const yesBtn = document.getElementById('confirm-yes-btn');
  yesBtn.onclick = () => {
    modalInstance.hide();
    onConfirm();
  };
  modalInstance.show();
}

function showToast(message) {
  const container = document.getElementById('toast-container');
  const toastEl = document.createElement('div');
  toastEl.className = 'toast align-items-center text-bg-dark border-0 shadow';
  toastEl.setAttribute('role', 'alert');
  toastEl.setAttribute('aria-live', 'assertive');
  toastEl.setAttribute('aria-atomic', 'true');
  toastEl.innerHTML = `
    <div class="d-flex">
      <div class="toast-body small fw-medium">${message}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Fechar"></button>
    </div>
  `;
  container.appendChild(toastEl);
  const bsToast = new bootstrap.Toast(toastEl, { delay: 3200 });
  bsToast.show();
  toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
}

window.addEventListener('DOMContentLoaded', () => {
  initSidebarState();
  renderApp();
});