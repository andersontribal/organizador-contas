// =========================================================================
// 1. CONSTANTES, FERIADOS & ESTADO GLOBAL
// =========================================================================
const STORAGE_KEY = 'organizador_contas_bs5_v3';
const LEGACY_STORAGE_KEYS = [
  'organizador_contas_bs5_v2',
  'organizador_contas_bs5_v1',
  'organizador_contas_app_v1',
  'organizador_contas_v1'
];
const LEGACY_SHEETS_URL_KEY = 'organizador_contas_sheets_webhook_v1';

const MONTH_NAMES_PT = {
  '01': 'Janeiro', '02': 'Fevereiro', '03': 'Março', '04': 'Abril',
  '05': 'Maio', '06': 'Junho', '07': 'Julho', '08': 'Agosto',
  '09': 'Setembro', '10': 'Outubro', '11': 'Novembro', '12': 'Dezembro'
};

const WEEKDAYS_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

let appState = null;
let billsViewMode = window.innerWidth < 768 ? 'cards' : 'table';
let activeMainView = 'lancamentos';
let sidebarCollapsed = false;
let currentSort = { field: 'manual', dir: 'asc' };
let draggedBillId = null;
let chartMonthlyInstance = null;
let chartCategoryInstance = null;
let cloudSyncTimer = null;
let secretStatusTapCount = 0;
let secretStatusTapTimer = null;

function generateId() {
  return 'id_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
}

// =========================================================================
// 2. CÁLCULO DE FERIADOS & PRÓXIMO DIA ÚTIL
// =========================================================================
function getEasterDate(year) {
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
  return new Date(year, month - 1, day);
}

function addDaysToDate(dateObj, days) {
  const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

function toLocalISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getBuiltInHolidaysForYear(year) {
  const easter = getEasterDate(year);
  const carnivalMon = addDaysToDate(easter, -48);
  const carnivalTue = addDaysToDate(easter, -47);
  const goodFriday = addDaysToDate(easter, -2);
  const corpusChristi = addDaysToDate(easter, 60);

  return [
    { date: `${year}-01-01`, name: 'Confraternização Universal' },
    { date: toLocalISO(carnivalMon), name: 'Segunda-feira de Carnaval' },
    { date: toLocalISO(carnivalTue), name: 'Terça-feira de Carnaval' },
    { date: toLocalISO(goodFriday), name: 'Sexta-feira Santa' },
    { date: toLocalISO(easter), name: 'Domingo de Páscoa' },
    { date: `${year}-04-21`, name: 'Tiradentes' },
    { date: `${year}-05-01`, name: 'Dia do Trabalhador' },
    { date: toLocalISO(corpusChristi), name: 'Corpus Christi' },
    { date: `${year}-06-24`, name: 'São João (Feriado Estadual/Local)' },
    { date: `${year}-07-02`, name: 'Independência da Bahia' },
    { date: `${year}-09-07`, name: 'Independência do Brasil' },
    { date: `${year}-10-12`, name: 'Nossa Senhora Aparecida' },
    { date: `${year}-11-02`, name: 'Finados' },
    { date: `${year}-11-15`, name: 'Proclamação da República' },
    { date: `${year}-11-20`, name: 'Dia da Consciência Negra' },
    { date: `${year}-12-08`, name: 'Nossa Senhora da Conceição da Praia (Salvador)' },
    { date: `${year}-12-25`, name: 'Natal' }
  ];
}

function getHolidayReason(isoDate) {
  const year = parseInt(isoDate.slice(0, 4), 10);
  const builtIn = getBuiltInHolidaysForYear(year);
  const foundBuiltIn = builtIn.find(h => h.date === isoDate);
  if (foundBuiltIn) return foundBuiltIn.name;

  const customList = (appState && Array.isArray(appState.customHolidays)) ? appState.customHolidays : [];
  const foundCustom = customList.find(h => h.date === isoDate);
  if (foundCustom) return foundCustom.name;

  return null;
}

function getEffectiveDueInfo(monthKey, rawDueDay) {
  if (!rawDueDay) return null;
  const [yStr, mStr] = monthKey.split('-');
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  const daysInMonth = new Date(year, month, 0).getDate();
  const clampedDay = Math.min(Math.max(1, parseInt(rawDueDay, 10)), daysInMonth);

  const originalDate = new Date(year, month - 1, clampedDay);
  const originalISO = toLocalISO(originalDate);

  let cursor = new Date(originalDate);
  const reasons = [];

  for (let guard = 0; guard < 15; guard++) {
    const dow = cursor.getDay();
    const curISO = toLocalISO(cursor);
    const holidayName = getHolidayReason(curISO);

    if (dow === 0) {
      reasons.push('Domingo');
      cursor = addDaysToDate(cursor, 1);
    } else if (dow === 6) {
      reasons.push('Sábado');
      cursor = addDaysToDate(cursor, 1);
    } else if (holidayName) {
      reasons.push(`Feriado (${holidayName})`);
      cursor = addDaysToDate(cursor, 1);
    } else {
      break;
    }
  }

  const effectiveISO = toLocalISO(cursor);
  const rolled = effectiveISO !== originalISO;
  const uniqueReasons = [...new Set(reasons)];

  return {
    originalDay: clampedDay,
    originalISO,
    effectiveISO,
    effectiveDay: cursor.getDate(),
    effectiveMonth: cursor.getMonth() + 1,
    effectiveYear: cursor.getFullYear(),
    effectiveDateBR: formatDateBR(effectiveISO),
    weekdayShort: WEEKDAYS_SHORT_PT[cursor.getDay()],
    rolled,
    reasonText: uniqueReasons.join(' e ')
  };
}

function resolveAdjustedDueDayForMonth(monthKey, rawDueDay) {
  if (!rawDueDay) return { dueDay: null, adjusted: false, info: null };
  const info = getEffectiveDueInfo(monthKey, rawDueDay);
  if (!info) return { dueDay: null, adjusted: false, info: null };
  const [yStr, mStr] = monthKey.split('-');
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  const adjustedDueDay = (info.effectiveYear === year && info.effectiveMonth === month)
    ? info.effectiveDay
    : info.originalDay;
  return {
    dueDay: adjustedDueDay,
    adjusted: info.rolled && adjustedDueDay !== info.originalDay,
    info
  };
}

function normalizeMonthBillsDueDays(month) {
  if (!month || !Array.isArray(month.bills)) return false;
  let changed = false;
  month.bills.forEach(bill => {
    if (!bill.dueDay) return;
    const res = resolveAdjustedDueDayForMonth(month.key, bill.dueDay);
    if (res.adjusted && res.dueDay !== bill.dueDay) {
      bill.dueDay = res.dueDay;
      changed = true;
    }
  });
  return changed;
}

// =========================================================================
// 3. DADOS INICIAIS & MIGRAÇÃO AUTOMÁTICA DO LOCALSTORAGE
// =========================================================================
function createInitialTemplateData() {
  return {
    activeMonthKey: '2026-12',
    sheetsUrl: '',
    webhookUrl: '',
    customHolidays: [],
    months: {
      '2026-12': {
        key: '2026-12',
        label: 'Dezembro 2026',
        closed: false,
        closedAt: null,
        bills: [
          {
            id: generateId(), name: 'Aluguel (Casa)', category: 'Moradia', isConsumption: false,
            dueDay: 11, rule: 'mensal', fullAmount: 1995.88,
            discountType: 'none', discountValue: 0, discountCondition: 'unconditional',
            paidAmount: 0, paidDate: '', isPaid: false,
            notes: 'Inclui Condomínio (R$ 430,00) + IPTU (R$ 138,83)'
          },
          {
            id: generateId(), name: 'Condomínio (Casa)', category: 'Moradia', isConsumption: false,
            dueDay: 11, rule: 'composto_aluguel', fullAmount: 430.00,
            discountType: 'none', discountValue: 0, discountCondition: 'unconditional',
            paidAmount: 0, paidDate: '', isPaid: false,
            notes: 'Composto no boleto do Aluguel'
          },
          {
            id: generateId(), name: 'IPTU (Casa)', category: 'Impostos', isConsumption: false,
            dueDay: 11, rule: 'composto_aluguel', fullAmount: 138.83,
            discountType: 'none', discountValue: 0, discountCondition: 'unconditional',
            paidAmount: 0, paidDate: '', isPaid: false,
            notes: 'Composto no boleto do Aluguel'
          },
          {
            id: generateId(), name: 'Coelba (Energia)', category: 'Consumo (Energia / Água / Gás)', isConsumption: true,
            dueDay: 13, rule: 'mensal', fullAmount: 0,
            discountType: 'none', discountValue: 0, discountCondition: 'unconditional',
            paidAmount: 0, paidDate: '', isPaid: false,
            notes: 'Fatura variável mensal'
          },
          {
            id: generateId(), name: 'Escola de Lara', category: 'Educação / Família', isConsumption: false,
            dueDay: 5, rule: 'mensal', fullAmount: 1200.00,
            discountType: 'percent', discountValue: 35, discountCondition: 'until_due',
            paidAmount: 0, paidDate: '', isPaid: false,
            notes: '35% de desconto pagando até o vencimento'
          },
          {
            id: generateId(), name: 'Condomínio Mãe (50%)', category: 'Família', isConsumption: false,
            dueDay: 10, rule: 'split50', fullAmount: 0,
            discountType: 'none', discountValue: 0, discountCondition: 'unconditional',
            paidAmount: 0, paidDate: '', isPaid: false,
            notes: 'Informe o valor cheio do boleto; app calcula 50%'
          },
          {
            id: generateId(), name: 'Claro', category: 'Telefonia & Internet', isConsumption: true,
            dueDay: 20, rule: 'mensal', fullAmount: 0,
            discountType: 'none', discountValue: 0, discountCondition: 'unconditional',
            paidAmount: 0, paidDate: '', isPaid: false,
            notes: ''
          },
          {
            id: generateId(), name: 'Cartão Visa', category: 'Cartões de Crédito', isConsumption: false,
            dueDay: 15, rule: 'mensal', fullAmount: 0,
            discountType: 'none', discountValue: 0, discountCondition: 'unconditional',
            paidAmount: 0, paidDate: '', isPaid: false,
            notes: 'Fatura consolidada'
          },
          {
            id: generateId(), name: 'Cartão Master', category: 'Cartões de Crédito', isConsumption: false,
            dueDay: 20, rule: 'mensal', fullAmount: 0,
            discountType: 'none', discountValue: 0, discountCondition: 'unconditional',
            paidAmount: 0, paidDate: '', isPaid: false,
            notes: 'Fatura consolidada'
          },
          {
            id: generateId(), name: 'Cartão Amazon', category: 'Cartões de Crédito', isConsumption: false,
            dueDay: 18, rule: 'mensal', fullAmount: 0,
            discountType: 'none', discountValue: 0, discountCondition: 'unconditional',
            paidAmount: 0, paidDate: '', isPaid: false,
            notes: ''
          },
          {
            id: generateId(), name: 'Cartão Mercado Pago', category: 'Cartões de Crédito', isConsumption: false,
            dueDay: 25, rule: 'mensal', fullAmount: 0,
            discountType: 'none', discountValue: 0, discountCondition: 'unconditional',
            paidAmount: 0, paidDate: '', isPaid: false,
            notes: ''
          },
          {
            id: generateId(), name: 'Gás', category: 'Consumo (Energia / Água / Gás)', isConsumption: true,
            dueDay: null, rule: 'eventual', fullAmount: 0,
            discountType: 'none', discountValue: 0, discountCondition: 'unconditional',
            paidAmount: 0, paidDate: '', isPaid: false,
            notes: 'Compra eventual'
          }
        ],
        streamings: [
          { id: generateId(), name: 'Spotify', card: 'Visa', amount: 21.90, totalMonths: 0, currentInstallment: 1, active: true },
          { id: generateId(), name: 'Google One', card: 'Visa', amount: 9.99, totalMonths: 0, currentInstallment: 1, active: true },
          { id: generateId(), name: 'Premiere', card: 'Master', amount: 59.90, totalMonths: 12, currentInstallment: 1, active: true },
          { id: generateId(), name: 'Amazon Prime', card: 'Amazon', amount: 19.90, totalMonths: 0, currentInstallment: 1, active: true }
        ]
      }
    }
  };
}

function migrateLegacyState(parsed) {
  if (!parsed || typeof parsed !== 'object' || !parsed.months || typeof parsed.months !== 'object') {
    return null;
  }

  const migratedMonths = {};
  Object.keys(parsed.months).forEach(rawKey => {
    const m = parsed.months[rawKey];
    if (!m || typeof m !== 'object') return;

    // Normaliza chave caso fosse formato antigo "2026-11" (0-indexed) ou "2026-12"
    const key = m.key || rawKey;
    const rawBills = Array.isArray(m.bills) ? m.bills : (Array.isArray(m.accounts) ? m.accounts : []);

    const normalizedBills = rawBills.map(b => {
      const ruleMap = {
        regular: 'mensal',
        split50: 'split50',
        included_rent: 'composto_aluguel',
        occasional: 'eventual'
      };
      const rule = ruleMap[b.ruleType] || b.rule || 'mensal';
      let fullAmount = Number(b.fullAmount || 0);
      if (fullAmount === 0 && Number(b.expectedAmount || 0) > 0) {
        fullAmount = rule === 'split50' ? Number(b.expectedAmount) * 2 : Number(b.expectedAmount);
      }
      const isPaid = typeof b.isPaid === 'boolean' ? b.isPaid : Boolean(b.paid);
      const cat = b.category || 'Outros';
      const isConsumption = typeof b.isConsumption === 'boolean'
        ? b.isConsumption
        : (cat.toLowerCase().includes('consumo') || cat.toLowerCase().includes('energia') || cat.toLowerCase().includes('água') || cat.toLowerCase().includes('gás') || cat.toLowerCase().includes('telefonia'));

      return {
        id: b.id || generateId(),
        name: b.name || 'Conta',
        category: cat,
        isConsumption,
        dueDay: b.dueDay || null,
        rule,
        fullAmount,
        discountType: b.discountType || 'none',
        discountValue: Number(b.discountValue || 0),
        discountCondition: b.discountCondition || 'unconditional',
        paidAmount: Number(b.paidAmount || 0),
        paidDate: b.paidDate || '',
        isPaid,
        notes: b.notes || ''
      };
    });

    const rawStreamings = Array.isArray(m.streamings) ? m.streamings : [];
    const normalizedStreamings = rawStreamings.map(s => ({
      id: s.id || generateId(),
      name: s.name || 'Assinatura',
      card: s.card || 'Cartão',
      amount: Number(s.amount || 0),
      totalMonths: Number(s.totalMonths || 0),
      currentInstallment: Number(s.currentInstallment || 1),
      active: s.active !== undefined ? Boolean(s.active) : true
    }));

    migratedMonths[key] = {
      key,
      label: m.label || key,
      closed: Boolean(m.closed),
      closedAt: m.closedAt || null,
      bills: normalizedBills,
      streamings: normalizedStreamings
    };
  });

  const monthKeys = Object.keys(migratedMonths);
  if (monthKeys.length === 0) return null;

  const activeKey = migratedMonths[parsed.activeMonthKey] ? parsed.activeMonthKey : monthKeys[monthKeys.length - 1];

  return {
    activeMonthKey: activeKey,
    sheetsUrl: parsed.sheetsUrl || '',
    webhookUrl: parsed.webhookUrl || '',
    customHolidays: Array.isArray(parsed.customHolidays) ? parsed.customHolidays : [],
    months: migratedMonths
  };
}

function loadState() {
  try {
    // 1. Tenta carregar da chave atual
    const currentRaw = localStorage.getItem(STORAGE_KEY);
    if (currentRaw) {
      const parsed = JSON.parse(currentRaw);
      if (parsed && parsed.months && Object.keys(parsed.months).length > 0) {
        if (!Array.isArray(parsed.customHolidays)) parsed.customHolidays = [];
        return parsed;
      }
    }

    // 2. Procura e migra automaticamente dados salvos em chaves de versões anteriores
    for (const oldKey of LEGACY_STORAGE_KEYS) {
      const legacyRaw = localStorage.getItem(oldKey);
      if (legacyRaw) {
        const legacyParsed = JSON.parse(legacyRaw);
        const migrated = migrateLegacyState(legacyParsed);
        if (migrated) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
          return migrated;
        }
      }
    }

    // 3. Varredura genérica por qualquer backup anterior no localStorage
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('organizador_contas') && k !== STORAGE_KEY) {
        const raw = localStorage.getItem(k);
        if (raw) {
          const migrated = migrateLegacyState(JSON.parse(raw));
          if (migrated) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
            return migrated;
          }
        }
      }
    }
  } catch (err) {
    console.error('Erro ao ler ou migrar localStorage:', err);
  }

  return createInitialTemplateData();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch (err) {
    console.error('Erro ao salvar no localStorage:', err);
    showToast('Não foi possível salvar os dados localmente no navegador.', 'danger');
  }
  scheduleCloudBackup();
}

// =========================================================================
// 4. SINCRONIZAÇÃO AUTOMÁTICA & RESTAURAÇÃO COM GOOGLE SHEETS
// =========================================================================
function getActiveWebhookUrl() {
  if (window.LOCAL_APP_CONFIG && window.LOCAL_APP_CONFIG.webhookUrl) {
    return String(window.LOCAL_APP_CONFIG.webhookUrl).trim();
  }
  if (appState && appState.webhookUrl) {
    return String(appState.webhookUrl).trim();
  }
  try {
    return String(localStorage.getItem(LEGACY_SHEETS_URL_KEY) || '').trim();
  } catch (_) {
    return '';
  }
}

function getActiveApiToken() {
  if (window.LOCAL_APP_CONFIG && window.LOCAL_APP_CONFIG.apiToken) {
    return String(window.LOCAL_APP_CONFIG.apiToken).trim();
  }
  return (appState && appState.apiToken) ? String(appState.apiToken).trim() : '';
}

function scheduleCloudBackup() {
  const url = getActiveWebhookUrl();
  if (!url) return;

  if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(() => {
    syncCurrentMonthToSheets(true);
  }, 1500);
}

function buildSheetsPayload(month) {
  return {
    action: 'sync',
    token: getActiveApiToken(),
    month: month.label,
    monthKey: month.key,
    closed: Boolean(month.closed),
    fullStateBackup: appState,
    bills: (month.bills || []).map(b => {
      const fin = calculateBillFinancials(b, month.key);
      return {
        paid: Boolean(b.isPaid),
        dueDay: b.dueDay || '',
        paidDate: b.paidDate || '',
        name: b.name,
        category: b.category,
        rule: b.rule,
        fullAmount: fin.baseBeforeDiscount,
        discountAmount: fin.discountAmount,
        discountType: b.discountType,
        discountValue: b.discountValue,
        discountCondition: b.discountCondition,
        effectiveAmount: fin.finalAmount,
        paidAmount: b.isPaid ? Number(b.paidAmount || fin.finalAmount) : 0,
        notes: b.notes || ''
      };
    }),
    streamings: (month.streamings || []).map(s => ({
      active: Boolean(s.active),
      name: s.name,
      card: s.card,
      amount: Number(s.amount || 0),
      installmentLabel: Number(s.totalMonths || 0) > 0
        ? `${s.currentInstallment || 1}/${s.totalMonths}`
        : 'Recorrente'
    }))
  };
}

async function syncCurrentMonthToSheets(silent = false) {
  const url = getActiveWebhookUrl();
  if (!url) {
    if (!silent) showToast('Configure primeiro a URL do Google Apps Script.', 'warning');
    return;
  }

  const month = getCurrentMonth();
  if (!month) return;

  try {
    const payload = buildSheetsPayload(month);
    await fetch(url, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });

    if (!silent) {
      showToast(`Dados de ${month.label} enviados ao Google Sheets.`, 'success');
    }
  } catch (err) {
    console.error('Erro na sincronização com Google Sheets:', err);
    if (!silent) {
      showToast('Falha ao enviar dados para o Google Sheets.', 'danger');
    }
  }
}

async function restoreAllFromGoogleSheets(silent = false) {
  const url = getActiveWebhookUrl();
  if (!url) {
    if (!silent) showToast('Informe a URL do Web App antes de restaurar.', 'warning');
    return false;
  }

  try {
    const tokenParam = getActiveApiToken() ? `&token=${encodeURIComponent(getActiveApiToken())}` : '';
    const res = await fetch(`${url}?action=backup_read${tokenParam}`);
    const data = await res.json();

    if (data && data.status === 'ok' && data.state) {
      const migrated = migrateLegacyState(data.state);
      if (migrated) {
        migrated.webhookUrl = url;
        migrated.apiToken = getActiveApiToken();
        appState = migrated;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
        renderApp();
        if (!silent) showToast('Histórico restaurado do Google Sheets com sucesso.', 'success');
        return true;
      }
    }

    if (!silent) {
      showToast(data && data.message ? data.message : 'Nenhum backup encontrado na planilha.', 'warning');
    }
    return false;
  } catch (err) {
    console.error('Erro ao restaurar do Google Sheets:', err);
    if (!silent) {
      showToast('Não foi possível ler o backup do Google Sheets.', 'danger');
    }
    return false;
  }
}

function openPrivateSheetsModal() {
  const urlInput = document.getElementById('sheets-webhook-url');
  const sheetLinkInput = document.getElementById('sheets-spreadsheet-url');
  const openBtn = document.getElementById('sheets-open-link');
  if (urlInput) urlInput.value = getActiveWebhookUrl();
  if (sheetLinkInput) sheetLinkInput.value = appState.sheetsUrl || '';
  if (openBtn && appState.sheetsUrl) openBtn.href = appState.sheetsUrl;
  const modalEl = document.getElementById('modal-sheets');
  if (modalEl) bootstrap.Modal.getOrCreateInstance(modalEl).show();
}

function saveSpreadsheetUrl() {
  const val = (document.getElementById('sheets-spreadsheet-url')?.value || '').trim();
  appState.sheetsUrl = val;
  const openBtn = document.getElementById('sheets-open-link');
  if (openBtn && val) openBtn.href = val;
  saveState();
  showToast('Link da planilha salvo localmente.', 'success');
}

function saveWebhookUrl() {
  const val = (document.getElementById('sheets-webhook-url')?.value || '').trim();
  appState.webhookUrl = val;
  try {
    if (val) localStorage.setItem(LEGACY_SHEETS_URL_KEY, val);
    else localStorage.removeItem(LEGACY_SHEETS_URL_KEY);
  } catch (_) {}
  saveState();
  showToast('URL do Google Apps Script salva. Backup automático ativado.', 'success');
}

async function testSheetsConnection() {
  const url = (document.getElementById('sheets-webhook-url')?.value || '').trim() || getActiveWebhookUrl();
  const feedback = document.getElementById('sheets-connection-feedback');
  if (!url) {
    showToast('Cole a URL /exec do Apps Script antes de testar.', 'warning');
    return;
  }

  try {
    const res = await fetch(`${url}?action=list`);
    const data = await res.json();
    if (feedback) {
      feedback.className = 'alert alert-success mb-3';
      feedback.textContent = `Conectado à planilha "${data.spreadsheetName || 'Google Sheets'}". Abas encontradas: ${(data.sheets || []).join(', ') || 'nenhuma'}.`;
      feedback.classList.remove('d-none');
    }
  } catch (err) {
    if (feedback) {
      feedback.className = 'alert alert-danger mb-3';
      feedback.textContent = 'Não foi possível validar via GET. Verifique se a implantação está publicada para "Qualquer pessoa".';
      feedback.classList.remove('d-none');
    }
  }
}

function copyAppsScriptCode() {
  const pre = document.getElementById('apps-script-code');
  if (!pre) return;
  navigator.clipboard.writeText(pre.textContent).then(() => {
    showToast('Código Apps Script copiado.', 'success');
  });
}

function copySheetTSV() {
  const m = getCurrentMonth();
  const rows = buildMonthExportRows(m);
  const header = ['Pago', 'Vencimento', 'Data Pgto', 'Conta', 'Categoria', 'Valor Cheio', 'Desconto', 'Valor Final', 'Status'].join('\t');
  const body = rows.map(r => [r.Pago, r.Vencimento, r.DataPgto, r.Conta, r.Categoria, r.ValorCheio, r.Desconto, r.ValorFinal, r.Status].join('\t')).join('\n');
  navigator.clipboard.writeText(`${header}\n${body}`).then(() => {
    showToast('Tabela copiada para colar no Google Sheets.', 'success');
  });
}

function handleSecretStatusTap() {
  secretStatusTapCount++;
  if (secretStatusTapTimer) clearTimeout(secretStatusTapTimer);
  secretStatusTapTimer = setTimeout(() => {
    secretStatusTapCount = 0;
  }, 1500);

  if (secretStatusTapCount >= 5) {
    secretStatusTapCount = 0;
    openPrivateSheetsModal();
  }
}

// =========================================================================
// 4B. BACKUP MANUAL (JSON) PARA SEGURANÇA ADICIONAL
// =========================================================================
function exportBackupJSON() {
  try {
    const dataStr = JSON.stringify(appState, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Backup_Contas_${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON baixado com sucesso.', 'success');
  } catch (err) {
    showToast('Falha ao gerar backup JSON.', 'danger');
  }
}

function triggerImportBackupJSON() {
  let fileInput = document.getElementById('backup-json-file-input');
  if (!fileInput) {
    fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.id = 'backup-json-file-input';
    fileInput.accept = '.json,application/json';
    fileInput.className = 'd-none';
    fileInput.onchange = handleImportBackupFile;
    document.body.appendChild(fileInput);
  }
  fileInput.value = '';
  fileInput.click();
}

function handleImportBackupFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const parsed = JSON.parse(e.target.result);
      const migrated = migrateLegacyState(parsed);
      if (!migrated) {
        showToast('Arquivo de backup inválido ou sem meses registrados.', 'danger');
        return;
      }
      appState = migrated;
      saveState();
      renderApp();
      showToast('Backup restaurado com sucesso.', 'success');
    } catch (err) {
      showToast('Erro ao ler o arquivo JSON selecionado.', 'danger');
    }
  };
  reader.readAsText(file);
}

// =========================================================================
// 5. FORMATAÇÃO, PARSING & CÁLCULOS DE DESCONTO / PONTUALIDADE
// =========================================================================
function sanitizeDecimalInput(inputEl) {
  if (!inputEl) return;
  let val = String(inputEl.value || '');
  val = val.replace(/\./g, ',').replace(/[^\d,]/g, '');
  const firstComma = val.indexOf(',');
  if (firstComma !== -1) {
    const intPart = val.slice(0, firstComma);
    const decPart = val.slice(firstComma + 1).replace(/,/g, '').slice(0, 2);
    val = intPart + ',' + decPart;
  }
  if (inputEl.value !== val) {
    inputEl.value = val;
  }
}

function formatDecimalInputOnBlur(inputEl) {
  if (!inputEl || inputEl.disabled) return;
  const raw = String(inputEl.value || '').trim();
  if (!raw) return;
  const num = Math.max(0, parseDecimalInput(raw));
  inputEl.value = num.toFixed(2).replace('.', ',');
}

function sanitizeIntegerInput(inputEl, minVal = 0, maxVal = null) {
  if (!inputEl) return;
  let val = String(inputEl.value || '').replace(/\D/g, '');
  if (val !== '' && maxVal !== null) {
    const num = parseInt(val, 10);
    if (num > maxVal) val = String(maxVal);
  }
  if (inputEl.value !== val) {
    inputEl.value = val;
  }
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

function formatBRL(value) {
  const num = Number(value) || 0;
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function getTodayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseDateInputToISO(raw) {
  if (!raw) return '';
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const brMatch = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  return '';
}

function formatDateBR(isoDate) {
  const clean = parseDateInputToISO(isoDate);
  if (!clean) return '';
  const [y, m, d] = clean.split('-');
  return `${d}/${m}/${y}`;
}

function calculateBillFinancials(bill, monthKey) {
  const full = Math.max(0, parseDecimalInput(bill.fullAmount));
  const baseBeforeDiscount = bill.rule === 'split50' ? full * 0.5 : full;
  const dueInfo = getEffectiveDueInfo(monthKey, bill.dueDay);

  let discountEligible = false;
  let discountReason = '';

  const dType = bill.discountType || 'none';
  const dVal = Math.max(0, parseDecimalInput(bill.discountValue));
  const dCond = bill.discountCondition || 'unconditional';

  if (dType !== 'none' && dVal > 0 && baseBeforeDiscount > 0) {
    if (dCond === 'unconditional') {
      discountEligible = true;
      discountReason = 'Desconto aplicado (sem requisito)';
    } else if (dCond === 'until_due') {
      if (!dueInfo) {
        discountEligible = true;
        discountReason = 'Desconto até o vencimento';
      } else {
        const dueISO = dueInfo.effectiveISO;
        const todayISO = getTodayISO();
        const paidISO = parseDateInputToISO(bill.paidDate);

        if (bill.isPaid) {
          const effectivePayDate = paidISO || todayISO;
          if (effectivePayDate <= dueISO) {
            discountEligible = true;
            discountReason = `Desconto garantido (pago em ${formatDateBR(effectivePayDate)})`;
          } else {
            discountEligible = false;
            discountReason = `Desconto perdido (pago após ${dueInfo.effectiveDateBR})`;
          }
        } else {
          if (todayISO <= dueISO) {
            discountEligible = true;
            discountReason = dueInfo.rolled
              ? `Válido até ${dueInfo.effectiveDateBR} (próx. dia útil)`
              : `Válido até ${dueInfo.effectiveDateBR}`;
          } else {
            discountEligible = false;
            discountReason = `Prazo expirado (${dueInfo.effectiveDateBR})`;
          }
        }
      }
    }
  }

  let discountAmount = 0;
  if (discountEligible) {
    if (dType === 'percent') {
      discountAmount = baseBeforeDiscount * (Math.min(100, dVal) / 100);
    } else if (dType === 'fixed') {
      discountAmount = Math.min(baseBeforeDiscount, dVal);
    }
  }

  discountAmount = Math.round(discountAmount * 100) / 100;
  const finalAmount = Math.max(0, Math.round((baseBeforeDiscount - discountAmount) * 100) / 100);

  return {
    fullAmount: full,
    baseBeforeDiscount,
    discountEligible,
    discountAmount,
    discountReason,
    finalAmount,
    dueInfo
  };
}

function getBillStatus(bill, monthKey) {
  if (bill.isPaid) {
    return { code: 'paid', label: 'Pago', badgeClass: 'bg-success-subtle text-success-emphasis border border-success-subtle' };
  }
  if (bill.rule === 'composto_aluguel') {
    return { code: 'included', label: 'No Aluguel', badgeClass: 'bg-info-subtle text-info-emphasis border border-info-subtle' };
  }
  if (!bill.dueDay) {
    return { code: 'no_status', label: 'Sem status', badgeClass: 'bg-light text-secondary border' };
  }

  const dueInfo = getEffectiveDueInfo(monthKey, bill.dueDay);
  const todayISO = getTodayISO();

  if (dueInfo && todayISO > dueInfo.effectiveISO) {
    return { code: 'overdue', label: 'Atrasado', badgeClass: 'bg-danger text-white fw-bold' };
  }
  if (dueInfo && todayISO === dueInfo.effectiveISO) {
    return { code: 'due_today', label: 'Vence Hoje', badgeClass: 'bg-warning text-dark fw-bold' };
  }
  return { code: 'pending', label: 'Pendente', badgeClass: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle' };
}

function isBillConsumption(bill) {
  if (typeof bill.isConsumption === 'boolean') return bill.isConsumption;
  const cat = String(bill.category || '').toLowerCase();
  return (
    cat.includes('consumo') ||
    cat.includes('energia') ||
    cat.includes('água') ||
    cat.includes('gás') ||
    cat.includes('telefonia') ||
    cat.includes('internet')
  );
}

// =========================================================================
// 6. NAVEGAÇÃO ENTRE VISÕES, SIDEBAR & RENDERIZAÇÃO PRINCIPAL
// =========================================================================
function getCurrentMonth() {
  return appState.months[appState.activeMonthKey] || Object.values(appState.months)[0];
}

function toggleSidebarCollapse() {
  sidebarCollapsed = !sidebarCollapsed;
  const sidebar = document.getElementById('app-sidebar');
  const icon = document.getElementById('sidebar-collapse-icon');
  if (sidebar) sidebar.classList.toggle('collapsed', sidebarCollapsed);
  if (icon) {
    icon.className = sidebarCollapsed ? 'bi bi-layout-sidebar-reverse' : 'bi bi-layout-sidebar';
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

function switchActiveView(viewName) {
  activeMainView = viewName === 'dashboards' ? 'dashboards' : 'lancamentos';
  const viewLanc = document.getElementById('view-lancamentos');
  const viewDash = document.getElementById('view-dashboards');
  const btnSideLanc = document.getElementById('sidebar-btn-lancamentos');
  const btnSideDash = document.getElementById('sidebar-btn-dashboards');
  const headerDashIcon = document.getElementById('header-dash-icon');
  const headerDashText = document.getElementById('header-dash-text');

  if (activeMainView === 'dashboards') {
    if (viewLanc) viewLanc.classList.add('d-none');
    if (viewDash) viewDash.classList.remove('d-none');
    if (btnSideLanc) btnSideLanc.classList.remove('active-accent');
    if (btnSideDash) btnSideDash.classList.add('active-accent');
    if (headerDashIcon) headerDashIcon.className = 'bi bi-list-check';
    if (headerDashText) headerDashText.textContent = 'Lançamentos';
    renderDashboardView();
  } else {
    if (viewDash) viewDash.classList.add('d-none');
    if (viewLanc) viewLanc.classList.remove('d-none');
    if (btnSideDash) btnSideDash.classList.remove('active-accent');
    if (btnSideLanc) btnSideLanc.classList.add('active-accent');
    if (headerDashIcon) headerDashIcon.className = 'bi bi-bar-chart-line';
    if (headerDashText) headerDashText.textContent = 'Dashboards';
  }
}

function toggleDashboardView() {
  switchActiveView(activeMainView === 'dashboards' ? 'lancamentos' : 'dashboards');
}

function toggleBillsViewMode() {
  billsViewMode = billsViewMode === 'cards' ? 'table' : 'cards';
  renderApp();
}

function updateViewModeButton() {
  const icon = document.getElementById('view-mode-icon');
  const label = document.getElementById('view-mode-label');
  if (!icon || !label) return;
  if (billsViewMode === 'cards') {
    icon.className = 'bi bi-table';
    label.textContent = 'Tabela';
  } else {
    icon.className = 'bi bi-grid-1x2';
    label.textContent = 'Cards';
  }
}

function renderApp() {
  const month = getCurrentMonth();
  if (!month) return;

  if (normalizeMonthBillsDueDays(month)) {
    saveState();
  }

  renderMonthSelector();
  updateHeaderControls(month);
  updateViewModeButton();
  populateCategoryFilter(month);
  renderKPIs(month);
  renderBillsSection(month);
  renderStreamingsGrid(month);

  if (activeMainView === 'dashboards') {
    renderDashboardView();
  }
}

function renderMonthSelector() {
  const selector = document.getElementById('month-selector');
  if (!selector) return;
  const keys = Object.keys(appState.months).sort();
  selector.innerHTML = keys.map(k => {
    const m = appState.months[k];
    const selected = k === appState.activeMonthKey ? 'selected' : '';
    const suffix = m.closed ? ' [Fechado]' : '';
    return `<option value="${k}" ${selected}>${m.label}${suffix}</option>`;
  }).join('');
}

function updateHeaderControls(month) {
  const badge = document.getElementById('header-month-status-badge');
  const closeIcon = document.getElementById('sidebar-close-icon');
  const closeText = document.getElementById('sidebar-close-text');
  const banner = document.getElementById('closed-month-banner');
  const addBillBtn = document.getElementById('btn-add-bill');
  const addStrBtn = document.getElementById('btn-add-streaming');

  if (month.closed) {
    if (badge) {
      badge.className = 'badge rounded-pill bg-secondary text-white';
      badge.textContent = 'Fechado';
    }
    if (closeIcon) closeIcon.className = 'bi bi-unlock fs-6 flex-shrink-0';
    if (closeText) closeText.textContent = 'Reabrir Mês';
    if (banner) banner.classList.remove('d-none');
    if (addBillBtn) addBillBtn.disabled = true;
    if (addStrBtn) addStrBtn.disabled = true;
  } else {
    if (badge) {
      badge.className = 'badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle';
      badge.textContent = 'Aberto';
    }
    if (closeIcon) closeIcon.className = 'bi bi-lock fs-6 flex-shrink-0';
    if (closeText) closeText.textContent = 'Fechar Mês';
    if (banner) banner.classList.add('d-none');
    if (addBillBtn) addBillBtn.disabled = false;
    if (addStrBtn) addStrBtn.disabled = false;
  }
}

function populateCategoryFilter(month) {
  const select = document.getElementById('filter-category');
  if (!select) return;
  const currentVal = select.value;
  const cats = [...new Set(month.bills.map(b => b.category))].sort();
  select.innerHTML = `<option value="all">Categoria: Todas</option>` +
    cats.map(c => `<option value="${c}" ${c === currentVal ? 'selected' : ''}>${c}</option>`).join('');
}

function renderKPIs(month) {
  let totalFinal = 0;
  let totalDiscountSaved = 0;
  let totalPaid = 0;
  let payableCount = 0;
  let paidCount = 0;
  let pendingCount = 0;
  let overdueCount = 0;

  month.bills.forEach(bill => {
    if (bill.rule === 'composto_aluguel') return;
    const fin = calculateBillFinancials(bill, month.key);
    const st = getBillStatus(bill, month.key);
    payableCount++;
    totalFinal += fin.finalAmount;
    totalDiscountSaved += fin.discountAmount;

    if (bill.isPaid) {
      paidCount++;
      totalPaid += Number(bill.paidAmount || fin.finalAmount);
    } else {
      pendingCount++;
      if (st.code === 'overdue') overdueCount++;
    }
  });

  const faltaPagar = Math.max(0, totalFinal - totalPaid);
  const progressPct = totalFinal > 0 ? Math.min(100, Math.round((totalPaid / totalFinal) * 100)) : 0;

  const activeStreamings = month.streamings.filter(s => s.active);
  const streamingMonthly = activeStreamings.reduce((acc, s) => acc + Number(s.amount || 0), 0);

  document.getElementById('kpi-total-previsto').textContent = formatBRL(totalFinal);
  document.getElementById('kpi-descontos-economizados').innerHTML =
    `<i class="bi bi-tag-fill me-1"></i>Desc.: ${formatBRL(totalDiscountSaved)}`;

  document.getElementById('kpi-total-pago').textContent = formatBRL(totalPaid);
  document.getElementById('kpi-pagas-count').textContent = `${paidCount} de ${payableCount} liquidadas`;

  const faltaEl = document.getElementById('kpi-falta-pagar');
  const faltaCard = document.getElementById('kpi-falta-card');
  const faltaLabel = document.getElementById('kpi-falta-label');
  const faltaIcon = document.getElementById('kpi-falta-icon');
  const pendCountEl = document.getElementById('kpi-pendentes-count');

  faltaEl.textContent = formatBRL(faltaPagar);

  if (faltaPagar > 0 || pendingCount > 0) {
    if (overdueCount > 0) {
      faltaCard.className = 'card card-kpi h-100 shadow-xs border-danger';
      faltaLabel.className = 'text-uppercase fw-bold text-danger';
      faltaIcon.className = 'kpi-icon bg-danger text-white';
      faltaEl.className = 'kpi-value mb-1 text-danger';
      pendCountEl.style.color = '#dc2626';
      pendCountEl.textContent = `${pendingCount} pendente(s) • ${overdueCount} atrasada(s)`;
    } else {
      faltaCard.className = 'card card-kpi h-100 shadow-xs border-warning';
      faltaLabel.className = 'text-uppercase fw-bold';
      faltaLabel.style.color = '#c2410c';
      faltaIcon.className = 'kpi-icon bg-warning-subtle text-warning-emphasis';
      faltaEl.className = 'kpi-value mb-1';
      faltaEl.style.color = '#ea580c';
      pendCountEl.style.color = '#c2410c';
      pendCountEl.textContent = `${pendingCount} pendente(s) no prazo`;
    }
  } else {
    faltaCard.className = 'card card-kpi h-100 shadow-xs border-success';
    faltaLabel.className = 'text-uppercase fw-bold text-success';
    faltaIcon.className = 'kpi-icon bg-success-subtle text-success';
    faltaEl.className = 'kpi-value mb-1 text-success';
    pendCountEl.style.color = '#16a34a';
    pendCountEl.textContent = 'Tudo liquidado';
  }

  document.getElementById('kpi-progresso-pct').textContent = `${progressPct}%`;
  const bar = document.getElementById('kpi-progresso-bar');
  bar.style.width = `${progressPct}%`;
  bar.setAttribute('aria-valuenow', progressPct);

  document.getElementById('kpi-streaming-mini').textContent = `${formatBRL(streamingMonthly)}/mês`;
}

// =========================================================================
// 7. ORDENAÇÃO, DRAG & DROP E RENDERIZAÇÃO DA TABELA / CARDS
// =========================================================================
function toggleSortColumn(field) {
  if (currentSort.field === field) {
    if (currentSort.dir === 'asc') {
      currentSort.dir = 'desc';
    } else {
      currentSort = { field: 'manual', dir: 'asc' };
    }
  } else {
    currentSort = { field, dir: 'asc' };
  }
  const sortSelect = document.getElementById('sort-select');
  if (sortSelect) {
    sortSelect.value = `${currentSort.field}:${currentSort.dir}`;
  }
  renderApp();
}

function handleSortSelectChange(val) {
  const [field, dir] = String(val || 'manual:asc').split(':');
  currentSort = { field: field || 'manual', dir: dir || 'asc' };
  renderApp();
}

function updateSortIndicators() {
  const fields = ['dueDay', 'name', 'category', 'fullAmount', 'finalAmount', 'paidAmount', 'status'];
  fields.forEach(f => {
    const el = document.getElementById(`sort-ind-${f}`);
    if (!el) return;
    if (currentSort.field === f) {
      el.innerHTML = currentSort.dir === 'asc'
        ? '<i class="bi bi-caret-up-fill text-emerald ms-1"></i>'
        : '<i class="bi bi-caret-down-fill text-emerald ms-1"></i>';
    } else {
      el.innerHTML = '<i class="bi bi-arrow-down-up text-muted opacity-50 ms-1" style="font-size:0.65rem;"></i>';
    }
  });
}

function getSortedFilteredBills(month) {
  const search = (document.getElementById('filter-search')?.value || '').trim().toLowerCase();
  const statusFilter = document.getElementById('filter-status')?.value || 'all';
  const catFilter = document.getElementById('filter-category')?.value || 'all';

  let filtered = month.bills.filter(bill => {
    if (search && !bill.name.toLowerCase().includes(search) && !(bill.notes || '').toLowerCase().includes(search)) {
      return false;
    }
    if (statusFilter === 'paid' && !bill.isPaid) return false;
    if (statusFilter === 'pending' && bill.isPaid) return false;
    if (catFilter !== 'all' && bill.category !== catFilter) return false;
    return true;
  });

  if (currentSort.field === 'manual') {
    return filtered;
  }

  const mult = currentSort.dir === 'asc' ? 1 : -1;
  const statusRank = { overdue: 1, due_today: 2, pending: 3, no_status: 4, included: 5, paid: 6 };

  return [...filtered].sort((a, b) => {
    const finA = calculateBillFinancials(a, month.key);
    const finB = calculateBillFinancials(b, month.key);

    switch (currentSort.field) {
      case 'dueDay': {
        const dA = finA.dueInfo ? finA.dueInfo.effectiveDay : 99;
        const dB = finB.dueInfo ? finB.dueInfo.effectiveDay : 99;
        return (dA - dB) * mult;
      }
      case 'name':
        return a.name.localeCompare(b.name, 'pt-BR') * mult;
      case 'category':
        return a.category.localeCompare(b.category, 'pt-BR') * mult;
      case 'fullAmount':
        return (finA.fullAmount - finB.fullAmount) * mult;
      case 'finalAmount':
        return (finA.finalAmount - finB.finalAmount) * mult;
      case 'paidAmount':
        return (Number(a.paidAmount || 0) - Number(b.paidAmount || 0)) * mult;
      case 'status': {
        const stA = statusRank[getBillStatus(a, month.key).code] || 9;
        const stB = statusRank[getBillStatus(b, month.key).code] || 9;
        return (stA - stB) * mult;
      }
      default:
        return 0;
    }
  });
}

function handleBillDragStart(event, billId) {
  const month = getCurrentMonth();
  if (month.closed) {
    event.preventDefault();
    return;
  }
  draggedBillId = billId;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', billId);
  const el = event.currentTarget;
  if (el) el.classList.add('dragging-row');
}

function handleBillDragOver(event) {
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  const el = event.currentTarget;
  if (el && !el.classList.contains('dragging-row')) {
    el.classList.add('drag-over-row');
  }
}

function handleBillDragLeave(event) {
  const el = event.currentTarget;
  if (el) el.classList.remove('drag-over-row');
}

function handleBillDrop(event, targetBillId) {
  event.preventDefault();
  const el = event.currentTarget;
  if (el) el.classList.remove('drag-over-row');

  const sourceId = draggedBillId || event.dataTransfer.getData('text/plain');
  draggedBillId = null;

  if (!sourceId || sourceId === targetBillId) return;

  const month = getCurrentMonth();
  if (month.closed) return;

  const fromIdx = month.bills.findIndex(b => b.id === sourceId);
  const toIdx = month.bills.findIndex(b => b.id === targetBillId);
  if (fromIdx === -1 || toIdx === -1) return;

  const [movedItem] = month.bills.splice(fromIdx, 1);
  month.bills.splice(toIdx, 0, movedItem);

  currentSort = { field: 'manual', dir: 'asc' };
  const sortSelect = document.getElementById('sort-select');
  if (sortSelect) sortSelect.value = 'manual:asc';

  saveState();
  renderApp();
  showToast('Ordem das contas atualizada.', 'info');
}

function handleBillDragEnd(event) {
  draggedBillId = null;
  document.querySelectorAll('.dragging-row, .drag-over-row').forEach(node => {
    node.classList.remove('dragging-row', 'drag-over-row');
  });
}

function getCategoryIconHTML(category) {
  const cat = String(category || '').toLowerCase();
  if (cat.includes('consumo') || cat.includes('energia') || cat.includes('água')) {
    return '<i class="bi bi-lightning-charge text-warning me-1"></i>';
  }
  if (cat.includes('cartão') || cat.includes('cartões')) {
    return '<i class="bi bi-credit-card text-primary me-1"></i>';
  }
  if (cat.includes('moradia') || cat.includes('aluguel')) {
    return '<i class="bi bi-house-door text-emerald me-1"></i>';
  }
  if (cat.includes('educação') || cat.includes('escola')) {
    return '<i class="bi bi-mortarboard text-info me-1"></i>';
  }
  if (cat.includes('família')) {
    return '<i class="bi bi-people text-secondary me-1"></i>';
  }
  if (cat.includes('telefonia') || cat.includes('internet')) {
    return '<i class="bi bi-wifi text-primary me-1"></i>';
  }
  if (cat.includes('imposto')) {
    return '<i class="fa-solid fa-file-invoice-dollar text-secondary me-1"></i>';
  }
  if (cat.includes('saúde')) {
    return '<i class="bi bi-heart-pulse text-danger me-1"></i>';
  }
  if (cat.includes('transporte')) {
    return '<i class="bi bi-car-front text-secondary me-1"></i>';
  }
  return '<i class="bi bi-tag text-muted me-1"></i>';
}

function renderBillsSection(month) {
  const tableContainer = document.getElementById('bills-table-container');
  const cardsContainer = document.getElementById('bills-cards-container');
  const tbody = document.getElementById('bills-table-body');

  if (billsViewMode === 'cards') {
    tableContainer.classList.add('d-none');
    cardsContainer.classList.remove('d-none');
  } else {
    cardsContainer.classList.add('d-none');
    tableContainer.classList.remove('d-none');
  }

  updateSortIndicators();

  const filtered = getSortedFilteredBills(month);

  if (filtered.length === 0) {
    const emptyMsg = `<div class="text-center text-muted py-4 small">Nenhuma conta encontrada para os filtros selecionados.</div>`;
    tbody.innerHTML = `<tr><td colspan="11">${emptyMsg}</td></tr>`;
    cardsContainer.innerHTML = emptyMsg;
    updateTableFooters(0, 0, 0, 0);
    return;
  }

  let sumCheio = 0;
  let sumDesconto = 0;
  let sumFinal = 0;
  let sumPago = 0;

  filtered.forEach(bill => {
    const fin = calculateBillFinancials(bill, month.key);
    if (bill.rule !== 'composto_aluguel') {
      sumCheio += fin.baseBeforeDiscount;
      sumDesconto += fin.discountAmount;
      sumFinal += fin.finalAmount;
      if (bill.isPaid) sumPago += Number(bill.paidAmount || fin.finalAmount);
    }
  });

  if (billsViewMode === 'cards') {
    cardsContainer.innerHTML = `<div class="row g-2 g-md-3">` + filtered.map(bill => {
      const fin = calculateBillFinancials(bill, month.key);
      const status = getBillStatus(bill, month.key);

      let cardStateClass = 'card-pending';
      if (bill.isPaid) cardStateClass = 'card-paid';
      else if (bill.rule === 'composto_aluguel') cardStateClass = 'card-included';
      else if (status.code === 'overdue') cardStateClass = 'card-overdue';

      let dueLabel = 'Sem venc.';
      if (fin.dueInfo) {
        dueLabel = `Dia ${String(fin.dueInfo.effectiveDay).padStart(2, '0')} (${fin.dueInfo.weekdayShort})`;
      }

      const discountTag = fin.discountAmount > 0
        ? `<span class="badge bg-success-subtle text-success-emphasis border border-success-subtle">-${formatBRL(fin.discountAmount)}</span>`
        : '';

      const consumptionTag = isBillConsumption(bill)
        ? `<span class="badge bg-emerald-soft text-emerald border">Consumo</span>`
        : '';

      const finalColor = bill.isPaid
        ? 'text-success'
        : (status.code === 'overdue' ? 'text-danger' : 'text-dark');

      return `
        <div class="col-12 col-md-6 col-xl-4">
          <div class="bill-mobile-card ${cardStateClass} p-3 h-100 d-flex flex-column justify-content-between"
               draggable="${!month.closed}"
               ondragstart="handleBillDragStart(event, '${bill.id}')"
               ondragover="handleBillDragOver(event)"
               ondragleave="handleBillDragLeave(event)"
               ondrop="handleBillDrop(event, '${bill.id}')"
               ondragend="handleBillDragEnd(event)">
            <div>
              <div class="d-flex align-items-start justify-content-between gap-2 mb-2">
                <div class="d-flex align-items-start gap-2">
                  <span class="drag-handle mt-1" title="Segure e arraste para reordenar"><i class="bi bi-grip-vertical"></i></span>
                  <input class="form-check-input mt-1" type="checkbox"
                    style="width: 1.2rem; height: 1.2rem; cursor: pointer;"
                    ${bill.isPaid ? 'checked' : ''}
                    ${month.closed ? 'disabled' : ''}
                    onchange="toggleBillPaid('${bill.id}', this.checked)"
                    aria-label="Marcar ${bill.name} como pago" />
                  <div>
                    <div class="fw-bold ${bill.isPaid ? 'text-decoration-line-through text-muted' : 'text-dark'}">${bill.name}</div>
                    <div class="small text-muted">${getCategoryIconHTML(bill.category)}${bill.category} &bull; ${dueLabel}</div>
                  </div>
                </div>
                <span class="badge rounded-pill ${status.badgeClass}">${status.label}</span>
              </div>

              <div class="d-flex flex-wrap gap-1 mb-2">
                ${consumptionTag}
                ${discountTag}
                ${bill.rule === 'split50' ? '<span class="badge bg-primary-subtle text-primary-emphasis border">Rateio 50%</span>' : ''}
                ${bill.rule === 'composto_aluguel' ? '<span class="badge bg-info-subtle text-info-emphasis border">No Aluguel</span>' : ''}
              </div>
            </div>

            <div class="pt-2 mt-2 border-top d-flex align-items-center justify-content-between gap-2">
              <div>
                <div class="text-muted" style="font-size: 0.7rem;">A Pagar</div>
                <div class="fw-bold ${finalColor}">${formatBRL(fin.finalAmount)}</div>
              </div>

              <div class="d-flex align-items-center gap-1">
                <input type="text" inputmode="decimal"
                  class="form-control form-control-sm text-end fw-semibold"
                  style="width: 92px;"
                  value="${Number(bill.fullAmount || 0).toFixed(2).replace('.', ',')}"
                  ${month.closed ? 'disabled' : ''}
                  oninput="sanitizeDecimalInput(this)"
                  onchange="inlineUpdateBillFullAmount('${bill.id}', this.value)"
                  title="Valor cheio (somente números)" />
                <button type="button" class="btn btn-sm btn-outline-secondary touch-btn"
                  ${month.closed ? 'disabled' : ''}
                  onclick="openBillModal('${bill.id}')" title="Editar">
                  <i class="bi bi-pencil"></i>
                </button>
                <button type="button" class="btn btn-sm btn-outline-danger touch-btn"
                  ${month.closed ? 'disabled' : ''}
                  onclick="confirmDeleteBill('${bill.id}')" title="Excluir">
                  <i class="bi bi-trash"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('') + `</div>`;
  } else {
    tbody.innerHTML = filtered.map(bill => {
      const fin = calculateBillFinancials(bill, month.key);
      const status = getBillStatus(bill, month.key);

      let rowClass = 'row-pending-highlight';
      if (bill.isPaid) rowClass = 'row-paid';
      else if (bill.rule === 'composto_aluguel') rowClass = 'row-included';
      else if (status.code === 'overdue') rowClass = 'row-overdue';

      let dueBadge = '<span class="text-muted small">Eventual</span>';
      if (fin.dueInfo) {
        dueBadge = `<span class="badge bg-light text-dark border fw-semibold">Dia ${String(fin.dueInfo.effectiveDay).padStart(2, '0')}</span>`;
      }

      let rulePill = '';
      if (bill.rule === 'composto_aluguel') {
        rulePill = `<span class="badge bg-info-subtle text-info-emphasis border border-info-subtle ms-1">No Aluguel</span>`;
      } else if (bill.rule === 'split50') {
        rulePill = `<span class="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle ms-1">Rateio 50%</span>`;
      } else if (bill.rule === 'eventual') {
        rulePill = `<span class="badge bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle ms-1">Eventual</span>`;
      }

      const consumptionPill = isBillConsumption(bill)
        ? `<span class="badge bg-emerald-soft text-emerald border ms-1">Consumo</span>`
        : '';

      let discountCellHTML = '<span class="text-muted small">—</span>';
      if (bill.discountType && bill.discountType !== 'none' && Number(bill.discountValue) > 0) {
        const label = bill.discountType === 'percent'
          ? `${Number(bill.discountValue)}%`
          : formatBRL(bill.discountValue);

        if (fin.discountEligible) {
          discountCellHTML = `
            <span class="badge bg-success-subtle text-success-emphasis border border-success-subtle">
              -${label} (${formatBRL(fin.discountAmount)})
            </span>
          `;
        } else {
          discountCellHTML = `
            <span class="badge bg-danger-subtle text-danger-emphasis border border-danger-subtle text-decoration-line-through">
              ${label}
            </span>
          `;
        }
      }

      const paidDateBadge = bill.isPaid && bill.paidDate
        ? `<div class="text-success" style="font-size: 0.7rem;">em ${formatDateBR(bill.paidDate)}</div>`
        : '';

      const finalCellColor = bill.isPaid
        ? 'text-success'
        : (status.code === 'overdue' ? 'text-danger' : 'text-dark');

      return `
        <tr class="${rowClass}"
            draggable="${!month.closed}"
            ondragstart="handleBillDragStart(event, '${bill.id}')"
            ondragover="handleBillDragOver(event)"
            ondragleave="handleBillDragLeave(event)"
            ondrop="handleBillDrop(event, '${bill.id}')"
            ondragend="handleBillDragEnd(event)">
          <td class="text-center ps-2">
            <span class="drag-handle" title="Segure e arraste para reordenar"><i class="bi bi-grip-vertical"></i></span>
          </td>
          <td class="text-center">
            <input class="form-check-input" type="checkbox"
              style="width: 1.15rem; height: 1.15rem; cursor: pointer;"
              ${bill.isPaid ? 'checked' : ''}
              ${month.closed ? 'disabled' : ''}
              onchange="toggleBillPaid('${bill.id}', this.checked)"
              aria-label="Marcar ${bill.name} como pago" />
          </td>
          <td>${dueBadge}</td>
          <td>
            <div class="fw-semibold ${bill.isPaid ? 'text-decoration-line-through text-muted' : 'text-dark'}">
              ${bill.name} ${consumptionPill} ${rulePill}
            </div>
            ${bill.notes ? `<div class="small text-muted text-truncate" style="max-width: 320px;">${bill.notes}</div>` : ''}
          </td>
          <td class="d-none d-lg-table-cell">
            <span class="badge bg-light text-secondary border fw-normal">
              ${getCategoryIconHTML(bill.category)}${bill.category}
            </span>
          </td>
          <td class="text-end">
            <input type="text" inputmode="decimal"
              class="form-control form-control-sm inline-amount-input ms-auto"
              value="${Number(bill.fullAmount || 0).toFixed(2).replace('.', ',')}"
              ${month.closed ? 'disabled' : ''}
              oninput="sanitizeDecimalInput(this)"
              onchange="inlineUpdateBillFullAmount('${bill.id}', this.value)"
              title="Valor cheio / integral (somente números)" />
          </td>
          <td class="text-end">${discountCellHTML}</td>
          <td class="text-end fw-bold ${finalCellColor}">
            ${formatBRL(fin.finalAmount)}
          </td>
          <td class="text-end d-none d-md-table-cell">
            <input type="text" inputmode="decimal"
              class="form-control form-control-sm inline-amount-input ms-auto ${bill.isPaid ? 'text-success' : 'text-muted'}"
              value="${Number(bill.paidAmount || 0).toFixed(2).replace('.', ',')}"
              ${month.closed ? 'disabled' : ''}
              oninput="sanitizeDecimalInput(this)"
              onchange="inlineUpdateBillPaidAmount('${bill.id}', this.value)"
              title="Valor efetivamente pago (somente números)" />
            ${paidDateBadge}
          </td>
          <td class="text-center">
            <span class="badge rounded-pill ${status.badgeClass}">${status.label}</span>
          </td>
          <td class="text-end pe-3 text-nowrap">
            <button type="button" class="btn btn-sm btn-outline-secondary touch-btn me-1"
              ${month.closed ? 'disabled' : ''}
              onclick="openBillModal('${bill.id}')" title="Editar conta e desconto">
              <i class="bi bi-pencil"></i>
            </button>
            <button type="button" class="btn btn-sm btn-outline-danger touch-btn"
              ${month.closed ? 'disabled' : ''}
              onclick="confirmDeleteBill('${bill.id}')" title="Excluir conta">
              <i class="bi bi-trash"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  updateTableFooters(sumCheio, sumDesconto, sumFinal, sumPago);
}

function updateTableFooters(sumCheio, sumDesconto, sumFinal, sumPago) {
  document.getElementById('table-foot-cheio').textContent = formatBRL(sumCheio);
  document.getElementById('table-foot-desconto').textContent = `- ${formatBRL(sumDesconto)}`;
  document.getElementById('table-foot-final').textContent = formatBRL(sumFinal);
  document.getElementById('table-foot-pago').textContent = formatBRL(sumPago);
}

// =========================================================================
// 8. RENDERIZAÇÃO DOS PLANOS DE STREAMING (COM PARCELAS/MESES)
// =========================================================================
function renderStreamingsGrid(month) {
  const grid = document.getElementById('streaming-grid');
  const activeStreamings = month.streamings.filter(s => s.active);
  const monthlyTotal = activeStreamings.reduce((acc, s) => acc + Number(s.amount || 0), 0);
  const yearlyTotal = monthlyTotal * 12;

  document.getElementById('streaming-total-mensal').textContent = formatBRL(monthlyTotal);
  document.getElementById('streaming-total-anual').textContent = formatBRL(yearlyTotal);

  const cardsTotal = month.bills
    .filter(b => b.category.toLowerCase().includes('cart'))
    .reduce((acc, b) => acc + calculateBillFinancials(b, month.key).finalAmount, 0);

  const sharePct = cardsTotal > 0 ? ((monthlyTotal / cardsTotal) * 100).toFixed(1) : '0.0';
  document.getElementById('streaming-card-share-text').textContent =
    `Representatividade nas faturas dos cartões lançadas: ${sharePct}%`;

  const byCard = {};
  activeStreamings.forEach(s => {
    const key = s.card || 'Outros';
    byCard[key] = (byCard[key] || 0) + Number(s.amount || 0);
  });

  const breakdownEl = document.getElementById('streaming-by-card-breakdown');
  breakdownEl.innerHTML = Object.entries(byCard).map(([card, val]) =>
    `<span class="badge bg-light text-dark border fw-normal">${card}: <strong>${formatBRL(val)}</strong></span>`
  ).join('');

  if (month.streamings.length === 0) {
    grid.innerHTML = `<div class="col-12 text-center text-muted py-3 small">Nenhum plano de streaming cadastrado neste mês.</div>`;
    return;
  }

  grid.innerHTML = month.streamings.map(st => {
    const totalM = Number(st.totalMonths || 0);
    const curInst = Number(st.currentInstallment || 1);
    const installmentBadge = totalM > 0
      ? `<span class="badge bg-info-subtle text-info-emphasis border border-info-subtle ms-1">Parcela ${curInst}/${totalM}</span>`
      : `<span class="badge bg-light text-secondary border ms-1">Recorrente</span>`;

    return `
    <div class="col-12 col-md-6 col-xl-4">
      <div class="border rounded-3 p-3 h-100 d-flex align-items-center justify-content-between gap-2 ${st.active ? 'bg-white' : 'bg-light opacity-75'}">
        <div class="d-flex align-items-center gap-2 overflow-hidden">
          <div class="form-check form-switch mb-0">
            <input class="form-check-input" type="checkbox" role="switch"
              ${st.active ? 'checked' : ''}
              ${month.closed ? 'disabled' : ''}
              onchange="toggleStreamingActive('${st.id}', this.checked)"
              aria-label="Ativar ou pausar ${st.name}">
          </div>
          <div class="text-truncate">
            <div class="fw-bold small text-truncate ${st.active ? 'text-dark' : 'text-muted text-decoration-line-through'}">${st.name}</div>
            <div class="d-flex flex-wrap align-items-center gap-1 mt-1">
              <span class="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle">${st.card}</span>
              ${installmentBadge}
            </div>
          </div>
        </div>

        <div class="d-flex align-items-center gap-1 flex-shrink-0">
          <div class="text-end">
            <small class="d-block text-muted" style="font-size: 0.65rem;">R$/mês</small>
            <input type="text" inputmode="decimal"
              class="form-control form-control-sm text-end fw-bold"
              style="width: 86px;"
              value="${Number(st.amount || 0).toFixed(2).replace('.', ',')}"
              ${month.closed ? 'disabled' : ''}
              oninput="sanitizeDecimalInput(this)"
              onchange="inlineUpdateStreamingAmount('${st.id}', this.value)" />
          </div>
          <button type="button" class="btn btn-sm btn-outline-secondary touch-btn"
            ${month.closed ? 'disabled' : ''}
            onclick="openStreamingModal('${st.id}')" title="Editar assinatura">
            <i class="bi bi-pencil"></i>
          </button>
          <button type="button" class="btn btn-sm btn-outline-danger touch-btn"
            ${month.closed ? 'disabled' : ''}
            onclick="confirmDeleteStreaming('${st.id}')" title="Excluir assinatura">
            <i class="bi bi-trash"></i>
          </button>
        </div>
      </div>
    </div>
  `;
  }).join('');
}

// =========================================================================
// 9. DASHBOARDS DE GASTOS MENSAIS & CONTAS DE CONSUMO
// =========================================================================
function getMonthTotalsSummary(month) {
  let totalSpent = 0;
  let consumptionTotal = 0;
  const categoryMap = {};
  const consumptionItems = {};

  (month.bills || []).forEach(bill => {
    if (bill.rule === 'composto_aluguel') return;
    const fin = calculateBillFinancials(bill, month.key);
    const val = bill.isPaid ? Number(bill.paidAmount || fin.finalAmount) : fin.finalAmount;

    totalSpent += val;
    const cat = bill.category || 'Outros';
    categoryMap[cat] = (categoryMap[cat] || 0) + val;

    if (isBillConsumption(bill)) {
      consumptionTotal += val;
      const normName = bill.name.trim();
      if (!consumptionItems[normName]) {
        consumptionItems[normName] = {
          name: normName,
          category: cat,
          amount: 0
        };
      }
      consumptionItems[normName].amount += val;
    }
  });

  return {
    totalSpent,
    consumptionTotal,
    categoryMap,
    consumptionItems
  };
}

function renderDashboardView() {
  const keys = Object.keys(appState.months).sort();
  const currentMonth = getCurrentMonth();
  if (!currentMonth) return;

  const compareSelect = document.getElementById('dash-compare-month');
  if (compareSelect) {
    const prevIdx = keys.indexOf(currentMonth.key) - 1;
    const defaultCompareKey = prevIdx >= 0 ? keys[prevIdx] : (keys.find(k => k !== currentMonth.key) || currentMonth.key);
    const chosenKey = (compareSelect.value && appState.months[compareSelect.value]) ? compareSelect.value : defaultCompareKey;

    compareSelect.innerHTML = keys.map(k => {
      const m = appState.months[k];
      const sel = k === chosenKey ? 'selected' : '';
      return `<option value="${k}" ${sel}>${m.label}</option>`;
    }).join('');
  }

  const compareKey = compareSelect ? compareSelect.value : currentMonth.key;
  const compareMonth = appState.months[compareKey] || currentMonth;

  const currSummary = getMonthTotalsSummary(currentMonth);
  const prevSummary = getMonthTotalsSummary(compareMonth);

  document.getElementById('dash-kpi-total-month').textContent = formatBRL(currSummary.totalSpent);
  const totalVarEl = document.getElementById('dash-kpi-total-var');
  if (compareMonth.key === currentMonth.key) {
    totalVarEl.textContent = 'Crie outro mês para comparar evolução';
  } else {
    const diffTotal = currSummary.totalSpent - prevSummary.totalSpent;
    const pctTotal = prevSummary.totalSpent > 0 ? ((diffTotal / prevSummary.totalSpent) * 100) : 0;
    const sign = diffTotal > 0 ? '+' : '';
    totalVarEl.textContent = `${sign}${pctTotal.toFixed(1)}% (${sign}${formatBRL(diffTotal)}) vs ${compareMonth.label}`;
  }

  document.getElementById('dash-kpi-consumption-total').textContent = formatBRL(currSummary.consumptionTotal);
  const sharePct = currSummary.totalSpent > 0 ? ((currSummary.consumptionTotal / currSummary.totalSpent) * 100).toFixed(1) : '0.0';
  document.getElementById('dash-kpi-consumption-share').textContent = `${sharePct}% do gasto total do mês`;

  const consPctEl = document.getElementById('dash-kpi-consumption-pct');
  const consDiffEl = document.getElementById('dash-kpi-consumption-diff');
  const consIconEl = document.getElementById('dash-kpi-var-icon');

  if (compareMonth.key === currentMonth.key) {
    consPctEl.textContent = '—';
    consPctEl.className = 'kpi-value mb-1 text-muted';
    consDiffEl.textContent = 'Selecione outro mês no filtro acima';
  } else {
    const diffCons = currSummary.consumptionTotal - prevSummary.consumptionTotal;
    const pctCons = prevSummary.consumptionTotal > 0
      ? ((diffCons / prevSummary.consumptionTotal) * 100)
      : (currSummary.consumptionTotal > 0 ? 100 : 0);
    const sign = diffCons > 0 ? '+' : '';

    consPctEl.textContent = `${sign}${pctCons.toFixed(1)}%`;
    if (diffCons > 0) {
      consPctEl.className = 'kpi-value mb-1 text-danger';
      consIconEl.className = 'kpi-icon bg-danger-subtle text-danger';
    } else if (diffCons < 0) {
      consPctEl.className = 'kpi-value mb-1 text-success';
      consIconEl.className = 'kpi-icon bg-success-subtle text-success';
    } else {
      consPctEl.className = 'kpi-value mb-1 text-dark';
      consIconEl.className = 'kpi-icon bg-light text-secondary';
    }
    consDiffEl.textContent = `${sign}${formatBRL(diffCons)} vs ${compareMonth.label}`;
  }

  const allConsNames = [...new Set([
    ...Object.keys(prevSummary.consumptionItems),
    ...Object.keys(currSummary.consumptionItems)
  ])];

  let topIncrease = null;
  const rowsData = allConsNames.map(name => {
    const prevObj = prevSummary.consumptionItems[name];
    const currObj = currSummary.consumptionItems[name];
    const prevVal = prevObj ? prevObj.amount : 0;
    const currVal = currObj ? currObj.amount : 0;
    const category = (currObj && currObj.category) || (prevObj && prevObj.category) || 'Consumo';
    const diffVal = currVal - prevVal;
    let pctVal = 0;
    let isNew = false;

    if (prevVal > 0) {
      pctVal = (diffVal / prevVal) * 100;
    } else if (currVal > 0) {
      pctVal = 100;
      isNew = true;
    }

    if (compareMonth.key !== currentMonth.key && diffVal > 0) {
      if (!topIncrease || pctVal > topIncrease.pctVal) {
        topIncrease = { name, diffVal, pctVal };
      }
    }

    return { name, category, prevVal, currVal, diffVal, pctVal, isNew };
  });

  const topNameEl = document.getElementById('dash-kpi-top-increase-name');
  const topValEl = document.getElementById('dash-kpi-top-increase-val');
  if (topIncrease) {
    topNameEl.textContent = topIncrease.name;
    topValEl.textContent = `+${topIncrease.pctVal.toFixed(1)}% (+${formatBRL(topIncrease.diffVal)})`;
    topValEl.className = 'small text-danger fw-semibold';
  } else {
    topNameEl.textContent = 'Estável / Sem alta';
    topValEl.textContent = 'Nenhum aumento de consumo registrado';
    topValEl.className = 'small text-muted';
  }

  document.getElementById('dash-cat-month-badge').textContent = currentMonth.label;
  document.getElementById('dash-comp-base-label').textContent = compareMonth.label;
  document.getElementById('dash-comp-curr-label').textContent = currentMonth.label;
  document.getElementById('dash-th-prev-month').textContent = compareMonth.label;
  document.getElementById('dash-th-curr-month').textContent = currentMonth.label;
  document.getElementById('dash-consumption-count-badge').textContent = `${rowsData.length} conta(s) de consumo`;

  const tbody = document.getElementById('dash-consumption-tbody');
  if (rowsData.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4 small">Nenhuma conta classificada como consumo neste período.</td></tr>`;
  } else {
    tbody.innerHTML = rowsData.map(r => {
      let badgeHTML = `<span class="badge bg-light text-secondary border">0,0%</span>`;
      let diffColor = 'text-muted';

      if (compareMonth.key === currentMonth.key) {
        badgeHTML = `<span class="badge bg-light text-secondary border">Base</span>`;
      } else if (r.isNew) {
        badgeHTML = `<span class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle">Novo (+100%)</span>`;
        diffColor = 'text-danger fw-semibold';
      } else if (r.diffVal > 0) {
        badgeHTML = `<span class="badge bg-danger text-white">+${r.pctVal.toFixed(1)}%</span>`;
        diffColor = 'text-danger fw-semibold';
      } else if (r.diffVal < 0) {
        badgeHTML = `<span class="badge bg-success-subtle text-success-emphasis border border-success-subtle">${r.pctVal.toFixed(1)}%</span>`;
        diffColor = 'text-success fw-semibold';
      }

      const diffSign = r.diffVal > 0 ? '+' : '';
      return `
        <tr>
          <td class="ps-3 fw-semibold text-dark">${r.name}</td>
          <td><span class="badge bg-light text-secondary border fw-normal">${getCategoryIconHTML(r.category)}${r.category}</span></td>
          <td class="text-end text-muted">${formatBRL(r.prevVal)}</td>
          <td class="text-end fw-bold text-dark">${formatBRL(r.currVal)}</td>
          <td class="text-end ${diffColor}">${diffSign}${formatBRL(r.diffVal)}</td>
          <td class="text-end pe-3">${badgeHTML}</td>
        </tr>
      `;
    }).join('');
  }

  const totDiff = currSummary.consumptionTotal - prevSummary.consumptionTotal;
  const totPct = prevSummary.consumptionTotal > 0
    ? ((totDiff / prevSummary.consumptionTotal) * 100)
    : (currSummary.consumptionTotal > 0 ? 100 : 0);
  const totSign = totDiff > 0 ? '+' : '';

  document.getElementById('dash-tfoot-prev').textContent = formatBRL(prevSummary.consumptionTotal);
  document.getElementById('dash-tfoot-curr').textContent = formatBRL(currSummary.consumptionTotal);
  document.getElementById('dash-tfoot-diff').textContent = `${totSign}${formatBRL(totDiff)}`;
  document.getElementById('dash-tfoot-pct').textContent = compareMonth.key === currentMonth.key
    ? '—'
    : `${totSign}${totPct.toFixed(1)}%`;

  renderDashboardCharts(keys, currSummary);
}

function renderDashboardCharts(monthKeys, currSummary) {
  if (typeof Chart === 'undefined') return;

  const labels = monthKeys.map(k => appState.months[k].label);
  const totalSeries = monthKeys.map(k => getMonthTotalsSummary(appState.months[k]).totalSpent);
  const consumptionSeries = monthKeys.map(k => getMonthTotalsSummary(appState.months[k]).consumptionTotal);

  const ctxEvol = document.getElementById('chart-monthly-evolution');
  if (ctxEvol) {
    if (chartMonthlyInstance) chartMonthlyInstance.destroy();
    chartMonthlyInstance = new Chart(ctxEvol, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Gasto Total (R$)',
            data: totalSeries,
            backgroundColor: '#005f6b',
            borderRadius: 6
          },
          {
            label: 'Contas de Consumo (R$)',
            data: consumptionSeries,
            backgroundColor: '#f59e0b',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top' }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: val => 'R$ ' + Number(val).toLocaleString('pt-BR')
            }
          }
        }
      }
    });
  }

  const catEntries = Object.entries(currSummary.categoryMap).filter(([, v]) => v > 0);
  const ctxCat = document.getElementById('chart-category-breakdown');
  if (ctxCat) {
    if (chartCategoryInstance) chartCategoryInstance.destroy();
    chartCategoryInstance = new Chart(ctxCat, {
      type: 'doughnut',
      data: {
        labels: catEntries.length ? catEntries.map(([k]) => k) : ['Sem valores lançados'],
        datasets: [{
          data: catEntries.length ? catEntries.map(([, v]) => v) : [1],
          backgroundColor: catEntries.length
            ? ['#005f6b', '#0d9488', '#f59e0b', '#3b82f6', '#ef4444', '#8b5cf6', '#10b981', '#64748b']
            : ['#e2e8f0'],
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } }
        }
      }
    });
  }
}

// =========================================================================
// 10. AÇÕES INLINE (PAGAMENTO, VALOR CHEIO, VALOR PAGO)
// =========================================================================
function toggleBillPaid(billId, isChecked) {
  const month = getCurrentMonth();
  if (month.closed) return;
  const bill = month.bills.find(b => b.id === billId);
  if (!bill) return;

  bill.isPaid = isChecked;
  if (isChecked) {
    const dueInfo = getEffectiveDueInfo(month.key, bill.dueDay);
    const todayISO = getTodayISO();
    if (!bill.paidDate) {
      bill.paidDate = (dueInfo && todayISO <= dueInfo.effectiveISO) ? dueInfo.effectiveISO : todayISO;
    }
    const fin = calculateBillFinancials(bill, month.key);
    bill.paidAmount = Number(fin.finalAmount.toFixed(2));
  } else {
    bill.paidDate = '';
    bill.paidAmount = 0;
  }

  saveState();
  renderApp();
  showToast(
    isChecked
      ? `Conta "${bill.name}" marcada como paga (${formatBRL(bill.paidAmount)}).`
      : `Conta "${bill.name}" reaberta como pendente.`,
    isChecked ? 'success' : 'warning'
  );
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
  showToast(`Valor de "${bill.name}" atualizado para ${formatBRL(bill.fullAmount)}.`, 'info');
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
  } else if (val === 0 && bill.isPaid) {
    bill.isPaid = false;
    bill.paidDate = '';
  }

  saveState();
  renderApp();
  showToast(
    val > 0
      ? `Pagamento de "${bill.name}" registrado: ${formatBRL(val)}.`
      : `Valor pago zerado; "${bill.name}" voltou para pendente.`,
    val > 0 ? 'success' : 'warning'
  );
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
  st.amount = Math.max(0, parseDecimalInput(rawValue));
  saveState();
  renderApp();
  showToast(`Valor de "${st.name}" atualizado para ${formatBRL(st.amount)}/mês.`, 'info');
}

// =========================================================================
// 11. MODAL DE CONTA & DESCONTOS (CRUD)
// =========================================================================
function handleBillCategoryInput() {
  const catVal = (document.getElementById('bill-category')?.value || '').toLowerCase();
  const consCheckbox = document.getElementById('bill-is-consumption');
  if (!consCheckbox) return;
  if (catVal.includes('consumo') || catVal.includes('energia') || catVal.includes('água') || catVal.includes('gás')) {
    consCheckbox.checked = true;
  }
}

function openBillModal(billId = null) {
  const month = getCurrentMonth();
  if (month.closed) {
    showToast('Este mês está fechado. Reabra o período para editar lançamentos.', 'warning');
    return;
  }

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
    document.getElementById('bill-is-consumption').checked = isBillConsumption(bill);
    document.getElementById('bill-due-day').value = bill.dueDay || '';
    document.getElementById('bill-rule').value = bill.rule || 'mensal';
    document.getElementById('bill-full-amount').value = bill.fullAmount ? Number(bill.fullAmount).toFixed(2).replace('.', ',') : '';
    document.getElementById('bill-discount-type').value = bill.discountType || 'none';
    document.getElementById('bill-discount-value').value = bill.discountValue ? String(bill.discountValue).replace('.', ',') : '';
    document.getElementById('bill-discount-condition').value = bill.discountCondition || 'unconditional';
    document.getElementById('bill-is-paid').checked = !!bill.isPaid;
    document.getElementById('bill-paid-date').value = bill.paidDate || '';
    document.getElementById('bill-paid-amount').value = bill.paidAmount ? Number(bill.paidAmount).toFixed(2).replace('.', ',') : '';
    document.getElementById('bill-notes').value = bill.notes || '';
  } else {
    document.getElementById('modal-bill-title').textContent = 'Adicionar Nova Conta';
    document.getElementById('bill-rule').value = 'mensal';
    document.getElementById('bill-is-consumption').checked = false;
    document.getElementById('bill-discount-type').value = 'none';
    document.getElementById('bill-discount-condition').value = 'unconditional';
  }

  updateBillModalPreview();
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-bill')).show();
}

function handleModalPaidToggle() {
  const isPaid = document.getElementById('bill-is-paid').checked;
  const paidDateEl = document.getElementById('bill-paid-date');
  const paidAmtEl = document.getElementById('bill-paid-amount');
  const month = getCurrentMonth();
  const dueRaw = document.getElementById('bill-due-day').value;

  if (isPaid) {
    if (!paidDateEl.value) {
      const dueInfo = getEffectiveDueInfo(month.key, dueRaw ? parseInt(dueRaw, 10) : null);
      const todayISO = getTodayISO();
      paidDateEl.value = (dueInfo && todayISO <= dueInfo.effectiveISO) ? dueInfo.effectiveISO : todayISO;
    }
    updateBillModalPreview();
    const finalText = document.getElementById('preview-final-val').textContent;
    const numericFinal = parseDecimalInput(finalText);
    paidAmtEl.value = numericFinal.toFixed(2).replace('.', ',');
  } else {
    paidDateEl.value = '';
    paidAmtEl.value = '0,00';
    updateBillModalPreview();
  }
}

function updateBillModalPreview() {
  const month = getCurrentMonth();
  const rule = document.getElementById('bill-rule').value;
  const fullAmount = parseDecimalInput(document.getElementById('bill-full-amount').value);
  const discountType = document.getElementById('bill-discount-type').value;
  const discountValue = parseDecimalInput(document.getElementById('bill-discount-value').value);
  const discountCondition = document.getElementById('bill-discount-condition').value;
  const dueRaw = document.getElementById('bill-due-day').value;
  const dueDay = dueRaw ? parseInt(dueRaw, 10) : null;
  const isPaid = document.getElementById('bill-is-paid').checked;
  const paidDate = document.getElementById('bill-paid-date').value;

  const rolloverAlert = document.getElementById('modal-due-rollover-alert');
  if (rolloverAlert) {
    const dueInfo = getEffectiveDueInfo(month.key, dueDay);
    if (dueInfo && dueInfo.rolled) {
      rolloverAlert.innerHTML = `<i class="bi bi-calendar-event me-1"></i>O dia <strong>${String(dueInfo.originalDay).padStart(2, '0')}</strong> cai em <strong>${dueInfo.reasonText}</strong>. Ao salvar, o vencimento será ajustado automaticamente para <strong>${dueInfo.weekdayShort}, ${dueInfo.effectiveDateBR}</strong> (próximo dia útil).`;
      rolloverAlert.classList.remove('d-none');
    } else {
      rolloverAlert.classList.add('d-none');
    }
  }

  document.getElementById('bill-full-amount-label').textContent =
    rule === 'split50' ? 'Valor Integral do Boleto (R$)' : 'Valor Cheio / Integral (R$)';

  const valCol = document.getElementById('discount-value-col');
  const condCol = document.getElementById('discount-condition-col');
  const prefix = document.getElementById('bill-discount-prefix');
  const valLabel = document.getElementById('bill-discount-value-label');

  if (discountType === 'none') {
    valCol.classList.add('opacity-50');
    condCol.classList.add('opacity-50');
    document.getElementById('bill-discount-value').disabled = true;
    document.getElementById('bill-discount-condition').disabled = true;
  } else {
    valCol.classList.remove('opacity-50');
    condCol.classList.remove('opacity-50');
    document.getElementById('bill-discount-value').disabled = false;
    document.getElementById('bill-discount-condition').disabled = false;
    prefix.textContent = discountType === 'percent' ? '%' : 'R$';
    valLabel.textContent = discountType === 'percent' ? 'Percentual (%)' : 'Valor Desconto (R$)';
  }

  const tempBill = {
    rule, fullAmount, discountType, discountValue, discountCondition, dueDay, isPaid, paidDate
  };
  const fin = calculateBillFinancials(tempBill, month.key);

  document.getElementById('preview-base-val').textContent = formatBRL(fin.baseBeforeDiscount);
  document.getElementById('preview-discount-val').textContent = `- ${formatBRL(fin.discountAmount)}`;
  document.getElementById('preview-final-val').textContent = formatBRL(fin.finalAmount);

  const pill = document.getElementById('modal-discount-status-pill');
  if (discountType === 'none' || discountValue <= 0) {
    pill.className = 'badge bg-secondary-subtle text-secondary-emphasis';
    pill.textContent = 'Sem desconto';
  } else if (fin.discountEligible) {
    pill.className = 'badge bg-success-subtle text-success-emphasis';
    pill.textContent = fin.discountReason;
  } else {
    pill.className = 'badge bg-danger-subtle text-danger-emphasis';
    pill.textContent = fin.discountReason;
  }

  if (tempBill.isPaid) {
    document.getElementById('bill-paid-amount').value = fin.finalAmount.toFixed(2).replace('.', ',');
  }
}

function saveBillForm(event) {
  event.preventDefault();
  const month = getCurrentMonth();
  if (month.closed) {
    showToast('Este mês está fechado e não permite alterações.', 'warning');
    return;
  }

  const id = document.getElementById('bill-id').value;
  const name = document.getElementById('bill-name').value.trim();
  const category = document.getElementById('bill-category').value.trim();
  if (!name || !category) {
    showToast('Preencha o nome e a categoria da conta antes de salvar.', 'warning');
    return;
  }
  const isConsumption = document.getElementById('bill-is-consumption').checked;
  const dueRaw = document.getElementById('bill-due-day').value;
  let dueDay = dueRaw ? Math.min(31, Math.max(1, parseInt(dueRaw, 10))) : null;
  let dueAdjustedMsg = '';
  if (dueDay) {
    const adjustedRes = resolveAdjustedDueDayForMonth(month.key, dueDay);
    if (adjustedRes.adjusted && adjustedRes.info) {
      dueDay = adjustedRes.dueDay;
      dueAdjustedMsg = ` (vencimento ajustado para dia ${String(dueDay).padStart(2, '0')} devido a ${adjustedRes.info.reasonText})`;
    }
  }
  const rule = document.getElementById('bill-rule').value;
  const fullAmount = Math.max(0, parseDecimalInput(document.getElementById('bill-full-amount').value));
  const discountType = document.getElementById('bill-discount-type').value;
  const discountValue = Math.max(0, parseDecimalInput(document.getElementById('bill-discount-value').value));
  if (discountType === 'percent' && discountValue > 100) {
    showToast('O desconto percentual não pode ultrapassar 100%.', 'warning');
    return;
  }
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
    name, category, isConsumption, dueDay, rule, fullAmount,
    discountType, discountValue, discountCondition,
    paidAmount, paidDate, isPaid, notes
  };

  if (id) {
    const idx = month.bills.findIndex(b => b.id === id);
    if (idx !== -1) month.bills[idx] = record;
    showToast(`Conta "${name}" atualizada com sucesso${dueAdjustedMsg}.`, 'success');
  } else {
    month.bills.push(record);
    showToast(`Conta "${name}" adicionada ao mês${dueAdjustedMsg}.`, 'success');
  }

  saveState();
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-bill')).hide();
  renderApp();
}

function confirmDeleteBill(billId) {
  const month = getCurrentMonth();
  if (month.closed) {
    showToast('Reabra o mês antes de excluir uma conta.', 'warning');
    return;
  }
  const bill = month.bills.find(b => b.id === billId);
  if (!bill) return;

  openConfirmDialog('Excluir Conta', `Tem certeza que deseja excluir "${bill.name}" deste mês?`, () => {
    month.bills = month.bills.filter(b => b.id !== billId);
    saveState();
    renderApp();
    showToast(`Conta "${bill.name}" excluída.`, 'info');
  });
}

// =========================================================================
// 12. MODAL DE STREAMING (CRUD COM PARCELAS)
// =========================================================================
function openStreamingModal(streamingId = null) {
  const month = getCurrentMonth();
  if (month.closed) {
    showToast('Este mês está fechado. Reabra o período para editar assinaturas.', 'warning');
    return;
  }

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
    document.getElementById('streaming-amount').value = st.amount ? Number(st.amount).toFixed(2).replace('.', ',') : '';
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
  if (month.closed) {
    showToast('Este mês está fechado e não permite alterações.', 'warning');
    return;
  }

  const id = document.getElementById('streaming-id').value;
  const name = document.getElementById('streaming-name').value.trim();
  const card = document.getElementById('streaming-card').value.trim() || 'Cartão';
  const amount = Math.max(0, parseDecimalInput(document.getElementById('streaming-amount').value));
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
    showToast(`Assinatura "${name}" atualizada.`, 'success');
  } else {
    month.streamings.push({
      id: generateId(),
      name, card, amount, totalMonths, currentInstallment, active
    });
    showToast(`Assinatura "${name}" adicionada.`, 'success');
  }

  saveState();
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-streaming')).hide();
  renderApp();
}

function confirmDeleteStreaming(streamingId) {
  const month = getCurrentMonth();
  if (month.closed) {
    showToast('Reabra o mês antes de excluir uma assinatura.', 'warning');
    return;
  }
  const st = month.streamings.find(s => s.id === streamingId);
  if (!st) return;

  openConfirmDialog('Excluir Streaming', `Deseja remover "${st.name}" dos planos de streaming?`, () => {
    month.streamings = month.streamings.filter(s => s.id !== streamingId);
    saveState();
    renderApp();
    showToast(`Assinatura "${st.name}" removida.`, 'info');
  });
}

// =========================================================================
// 13. GESTÃO DE MESES (NAVEGAR, FECHAR, ABRIR NOVO MÊS)
// =========================================================================
function handleMonthChange(newKey) {
  if (appState.months[newKey]) {
    appState.activeMonthKey = newKey;
    saveState();
    renderApp();
  }
}

function navigateMonth(direction) {
  const keys = Object.keys(appState.months).sort();
  const idx = keys.indexOf(appState.activeMonthKey);
  const target = keys[idx + direction];
  if (target) {
    appState.activeMonthKey = target;
    saveState();
    renderApp();
  }
}

function toggleCloseMonth() {
  const month = getCurrentMonth();
  if (!month) return;

  if (!month.closed) {
    openConfirmDialog(
      `Fechar ${month.label}?`,
      'Ao fechar o mês, os lançamentos ficam protegidos como histórico consolidado.',
      () => {
        month.closed = true;
        month.closedAt = new Date().toISOString();
        saveState();
        renderApp();
        showToast(`${month.label} foi fechado como histórico.`, 'info');
      }
    );
  } else {
    month.closed = false;
    month.closedAt = null;
    saveState();
    renderApp();
    showToast(`${month.label} reaberto para edição.`, 'success');
  }
}

function openNewMonthModal() {
  const [yStr, mStr] = appState.activeMonthKey.split('-');
  let y = parseInt(yStr, 10);
  let m = parseInt(mStr, 10) + 1;
  if (m > 12) {
    m = 1;
    y += 1;
  }
  document.getElementById('new-month-name').value = String(m).padStart(2, '0');
  document.getElementById('new-month-year').value = y;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-new-month')).show();
}

function createNewMonth(event) {
  event.preventDefault();
  const mVal = document.getElementById('new-month-name').value;
  const yVal = parseInt(document.getElementById('new-month-year').value, 10);
  if (!yVal || yVal < 2000 || yVal > 2099) {
    showToast('Informe um ano válido entre 2000 e 2099.', 'warning');
    return;
  }
  const keepValues = document.getElementById('new-month-keep-values').checked;
  const closePrevious = document.getElementById('new-month-close-previous').checked;

  const newKey = `${yVal}-${mVal}`;
  const newLabel = `${MONTH_NAMES_PT[mVal]} ${yVal}`;

  if (appState.months[newKey]) {
    appState.activeMonthKey = newKey;
    saveState();
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-new-month')).hide();
    renderApp();
    showToast(`O mês ${newLabel} já existia e foi aberto.`, 'info');
    return;
  }

  const currentMonth = getCurrentMonth();
  if (closePrevious && currentMonth) {
    currentMonth.closed = true;
    currentMonth.closedAt = new Date().toISOString();
  }

  const newBills = (currentMonth.bills || []).map(b => {
    const resolvedDue = resolveAdjustedDueDayForMonth(newKey, b.dueDay);
    return {
      ...b,
      id: generateId(),
      dueDay: resolvedDue.dueDay,
      fullAmount: keepValues ? b.fullAmount : 0,
      paidAmount: 0,
      paidDate: '',
      isPaid: false
    };
  });

  const newStreamings = (currentMonth.streamings || []).map(s => {
    const totalM = Number(s.totalMonths || 0);
    const curInst = Number(s.currentInstallment || 1);
    let nextInst = curInst;
    let nextActive = s.active;

    if (totalM > 0 && s.active) {
      if (curInst < totalM) {
        nextInst = curInst + 1;
      } else {
        nextActive = false;
      }
    }

    return {
      ...s,
      id: generateId(),
      currentInstallment: nextInst,
      active: nextActive
    };
  });

  appState.months[newKey] = {
    key: newKey,
    label: newLabel,
    closed: false,
    closedAt: null,
    bills: newBills,
    streamings: newStreamings
  };

  appState.activeMonthKey = newKey;
  saveState();
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-new-month')).hide();
  renderApp();
  showToast(`Planilha de ${newLabel} criada com sucesso.`, 'success');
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
      showToast('Modelo inicial restaurado.', 'info');
    }
  );
}

// =========================================================================
// 14. EXPORTAÇÕES (EXCEL .XLSX, PDF .PDF, TEXTO .TXT)
// =========================================================================
function buildMonthExportRows(month) {
  return month.bills.map(b => {
    const fin = calculateBillFinancials(b, month.key);
    const st = getBillStatus(b, month.key);
    const dueStr = fin.dueInfo
      ? `Dia ${String(fin.dueInfo.effectiveDay).padStart(2, '0')} (${fin.dueInfo.effectiveDateBR})`
      : 'Sem venc.';
    return {
      Pago: b.isPaid ? 'Sim' : 'Não',
      Vencimento: dueStr,
      DataPgto: b.paidDate ? formatDateBR(b.paidDate) : '-',
      Conta: b.name,
      Categoria: b.category,
      Consumo: isBillConsumption(b) ? 'Sim' : 'Não',
      ValorCheio: fin.baseBeforeDiscount,
      Desconto: fin.discountAmount,
      ValorFinal: fin.finalAmount,
      ValorPago: b.isPaid ? Number(b.paidAmount || fin.finalAmount) : 0,
      Status: st.label,
      Observacoes: b.notes || ''
    };
  });
}

function exportToExcel(allMonths = false) {
  if (typeof XLSX === 'undefined') {
    showToast('Biblioteca Excel carregando, tente novamente.', 'warning');
    return;
  }

  const wb = XLSX.utils.book_new();
  const keys = allMonths ? Object.keys(appState.months).sort() : [appState.activeMonthKey];

  keys.forEach(k => {
    const m = appState.months[k];
    const rows = buildMonthExportRows(m).map(r => ({
      'Pago?': r.Pago,
      'Vencimento Efetivo': r.Vencimento,
      'Data Pagamento': r.DataPgto,
      'Conta': r.Conta,
      'Categoria': r.Categoria,
      'Consumo': r.Consumo,
      'Valor Cheio (R$)': r.ValorCheio,
      'Desconto (R$)': r.Desconto,
      'Valor Final (R$)': r.ValorFinal,
      'Valor Pago (R$)': r.ValorPago,
      'Status': r.Status,
      'Observações': r.Observacoes
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const streamStart = rows.length + 3;
    XLSX.utils.sheet_add_aoa(ws, [
      ['PLANOS DE STREAMING & ASSINATURAS (NO CARTÃO)'],
      ['Serviço', 'Cartão', 'Parcelas/Meses', 'Valor Mensal (R$)', 'Projeção Anual (R$)', 'Status'],
      ...m.streamings.map(s => [
        s.name,
        s.card,
        Number(s.totalMonths || 0) > 0 ? `${s.currentInstallment || 1}/${s.totalMonths}` : 'Recorrente',
        Number(s.amount || 0),
        s.active ? Number(s.amount || 0) * 12 : 0,
        s.active ? 'Ativo' : 'Pausado'
      ])
    ], { origin: { r: streamStart, c: 0 } });

    XLSX.utils.book_append_sheet(wb, ws, m.label.slice(0, 31));
  });

  const fileName = allMonths ? 'Contas_Historico_Completo.xlsx' : `Contas_${getCurrentMonth().label.replace(/\s+/g, '_')}.xlsx`;
  XLSX.writeFile(wb, fileName);
  showToast(`Arquivo "${fileName}" baixado.`, 'success');
}

function exportToPDF() {
  if (!window.jspdf) {
    showToast('Biblioteca PDF carregando, tente novamente.', 'warning');
    return;
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape' });
  const m = getCurrentMonth();
  const rows = buildMonthExportRows(m);

  doc.setFontSize(15);
  doc.setTextColor(0, 59, 67);
  doc.text(`Organizador de Contas a Pagar - ${m.label}`, 14, 16);

  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Gerado em ${new Date().toLocaleString('pt-BR')} | Status: ${m.closed ? 'Mês Fechado' : 'Mês Aberto'}`, 14, 22);

  doc.autoTable({
    startY: 27,
    head: [['Pago', 'Venc.', 'Data Pgto', 'Conta', 'Categoria', 'Cheio', 'Desconto', 'Final', 'Status']],
    body: rows.map(r => [
      r.Pago,
      r.Vencimento,
      r.DataPgto,
      r.Conta,
      r.Categoria,
      formatBRL(r.ValorCheio),
      formatBRL(r.Desconto),
      formatBRL(r.ValorFinal),
      r.Status
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [0, 95, 107] }
  });

  const nextY = doc.lastAutoTable.finalY + 10;
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Planos de Streaming & Assinaturas (no Cartão)', 14, nextY);

  doc.autoTable({
    startY: nextY + 3,
    head: [['Serviço', 'Cartão', 'Parcelas/Meses', 'Valor Mensal', 'Projeção Anual', 'Status']],
    body: m.streamings.map(s => [
      s.name,
      s.card,
      Number(s.totalMonths || 0) > 0 ? `${s.currentInstallment || 1}/${s.totalMonths}` : 'Recorrente',
      formatBRL(s.amount),
      formatBRL(s.active ? s.amount * 12 : 0),
      s.active ? 'Ativo' : 'Pausado'
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [30, 41, 59] }
  });

  const fileName = `Contas_${m.label.replace(/\s+/g, '_')}.pdf`;
  doc.save(fileName);
  showToast(`PDF "${fileName}" gerado.`, 'success');
}

function exportToTXT() {
  const m = getCurrentMonth();
  const rows = buildMonthExportRows(m);
  const lines = [
    `==========================================================`,
    `ORGANIZADOR DE CONTAS A PAGAR - ${m.label.toUpperCase()}`,
    `Status: ${m.closed ? 'FECHADO' : 'ABERTO'}`,
    `==========================================================`,
    ''
  ];

  rows.forEach(r => {
    lines.push(`[${r.Pago === 'Sim' ? 'X' : ' '}] ${r.Vencimento} | ${r.Conta} (${r.Categoria})`);
    lines.push(`    Cheio: ${formatBRL(r.ValorCheio)} | Desconto: ${formatBRL(r.Desconto)} | Final: ${formatBRL(r.ValorFinal)} | Status: ${r.Status}`);
  });

  lines.push('', `----------------------------------------------------------`, `STREAMINGS & ASSINATURAS (NO CARTÃO)`);
  m.streamings.forEach(s => {
    const parc = Number(s.totalMonths || 0) > 0 ? ` [${s.currentInstallment || 1}/${s.totalMonths}]` : '';
    lines.push(`- ${s.name}${parc} (${s.card}): ${formatBRL(s.amount)}/mês [${s.active ? 'Ativo' : 'Pausado'}]`);
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const fileName = `Contas_${m.label.replace(/\s+/g, '_')}.txt`;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Arquivo "${fileName}" baixado.`, 'success');
}

// =========================================================================
// 15. UTILITÁRIOS DE UI (CONFIRM MODAL & TOAST)
// =========================================================================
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

function showToast(message, variant = 'dark') {
  const container = document.getElementById('toast-container');
  const variantMap = {
    success: 'text-bg-success',
    warning: 'text-bg-warning',
    danger: 'text-bg-danger',
    error: 'text-bg-danger',
    info: 'text-bg-dark',
    dark: 'text-bg-dark'
  };
  const bgClass = variantMap[variant] || 'text-bg-dark';
  const closeBtnClass = variant === 'warning' ? 'btn-close' : 'btn-close btn-close-white';

  const toastEl = document.createElement('div');
  toastEl.className = `toast align-items-center ${bgClass} border-0 shadow`;
  toastEl.setAttribute('role', 'alert');
  toastEl.setAttribute('aria-live', 'assertive');
  toastEl.setAttribute('aria-atomic', 'true');
  toastEl.innerHTML = `
    <div class="d-flex">
      <div class="toast-body small fw-semibold">${message}</div>
      <button type="button" class="${closeBtnClass} me-2 m-auto" data-bs-dismiss="toast" aria-label="Fechar"></button>
    </div>
  `;
  container.appendChild(toastEl);
  const bsToast = new bootstrap.Toast(toastEl, { delay: 3200 });
  bsToast.show();
  toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
}

// =========================================================================
// 16. INICIALIZAÇÃO
// =========================================================================
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's') {
    e.preventDefault();
    openPrivateSheetsModal();
  }
});

document.addEventListener('DOMContentLoaded', async () => {
  const hadLocalData = Boolean(localStorage.getItem(STORAGE_KEY));
  appState = loadState();

  const savedLegacyWebhook = localStorage.getItem(LEGACY_SHEETS_URL_KEY);
  if (savedLegacyWebhook && !appState.webhookUrl) {
    appState.webhookUrl = savedLegacyWebhook;
  }

  saveState();
  renderApp();

  // Se o navegador iniciou zerado mas há URL do Google Sheets configurada, restaura automaticamente
  if (!hadLocalData && getActiveWebhookUrl()) {
    await restoreAllFromGoogleSheets(true);
  }
});