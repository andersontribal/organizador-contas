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
function renderApp() {
  const month = getCurrentMonth();
  if (!month) return;

  if (normalizeMonthBillsDueDays(month)) {
    saveState();
  }

  renderMonthSelector();
  updateHeaderControls(month);
function toggleSidebarCollapse() {
  sidebarCollapsed = !sidebarCollapsed;
  const sidebar = document.getElementById('app-sidebar');
  const icon = document.getElementById('sidebar-collapse-icon');
  if (sidebar) sidebar.classList.toggle('collapsed', sidebarCollapsed);
  if (icon) {
    icon.className = sidebarCollapsed ? 'bi bi-layout-sidebar-reverse' : 'bi bi-layout-sidebar';
  }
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
// ... existing code ...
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
// ... existing code ...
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
// ... existing code ...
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
// ... existing code ...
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
// ... existing code ...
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
}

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
// ... existing code ...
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
        showToast(`${month.label} foi fechado como histórico.`, 'info');
        if (appState.webhookUrl) syncCurrentMonthToSheets(true);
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
// ... existing code ...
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
// ... existing code ...
  appState.activeMonthKey = newKey;
  saveState();
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-new-month')).hide();
  renderApp();
  showToast(`Planilha de ${newLabel} criada com sucesso.`, 'success');

  if (appState.webhookUrl) syncCurrentMonthToSheets(true);
}
// ... existing code ...
  document.getElementById('custom-holiday-date').value = '';
  document.getElementById('custom-holiday-name').value = '';
  renderHolidaysModalContent();
  renderApp();
  showToast(`Feriado "${nameVal}" adicionado.`, 'success');
}

function removeCustomHoliday(id) {
  if (!Array.isArray(appState.customHolidays)) return;
  appState.customHolidays = appState.customHolidays.filter(h => h.id !== id);
  saveState();
  renderHolidaysModalContent();
  renderApp();
  showToast('Feriado personalizado removido.', 'info');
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
  showToast('Link da planilha salvo localmente.', 'success');
}

function saveWebhookUrl() {
  const url = document.getElementById('sheets-webhook-url').value.trim();
  appState.webhookUrl = url;
  saveState();
  updateSheetsStatusDot();
  showToast('URL do Google Apps Script salva.', 'success');
}
// ... existing code ...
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
      showToast('Conexão validada com sucesso.', 'success');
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
      showToast('Configure a URL do Apps Script em "Config. Sheets" antes de sincronizar.', 'warning');
      openSheetsModal();
    }
    return;
  }
// ... existing code ...
    const result = await response.json();
    if (result && result.status === 'ok') {
      setHeaderSyncState('success', 'Sincronizado');
      showToast(`Aba "${month.label}" atualizada no Google Sheets.`, 'success');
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
      showToast(`Dados enviados para "${month.label}".`, 'success');
      setTimeout(() => setHeaderSyncState('idle', 'Sincronizar'), 3500);
    } catch (fallbackErr) {
      setHeaderSyncState('error', 'Falha');
      showToast('Falha ao enviar dados para o Google Sheets.', 'danger');
      setTimeout(() => setHeaderSyncState('idle', 'Sincronizar'), 4000);
    }
  }
}

function copyAppsScriptCode() {
  copyTextFallback(document.getElementById('apps-script-code').textContent);
  showToast('Código do Apps Script copiado.', 'info');
}

function copySheetTSV() {
// ... existing code ...
  copyTextFallback(lines.join('\n'));
  showToast('Tabela copiada! Cole no Google Sheets com Ctrl+V.', 'info');
}
// ... existing code ...
function exportToExcel(allMonths = false) {
  if (typeof XLSX === 'undefined') {
    showToast('Biblioteca Excel carregando, tente novamente.', 'warning');
    return;
  }
// ... existing code ...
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
// ... existing code ...
  const fileName = `Contas_${m.label.replace(/\s+/g, '_')}.pdf`;
  doc.save(fileName);
  showToast(`PDF "${fileName}" gerado.`, 'success');
}

function exportToTXT() {
// ... existing code ...
  URL.revokeObjectURL(url);
  showToast(`Arquivo "${fileName}" baixado.`, 'success');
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
// ... existing code ...