const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const rangesEl = document.querySelector('#ranges');
const scheduleEl = document.querySelector('#schedule');
const fields = ['income', 'appraisal', 'unitValue', 'financing', 'fgts', 'cashDown', 'actCount', 'actValue', 'builderDiscount', 'programDiscount'];
const defaults = [
  { start: 2, end: 36, quantity: 35, value: 1870 },
  { start: 37, end: 59, quantity: 23, value: 0 }
];

function money(value) { return currency.format(value || 0); }
function number(id) { return Number(document.querySelector(`#${id}`).value) || 0; }

function createRangeRow(range = { start: 1, end: 1, quantity: 1, value: 0 }) {
  const row = document.createElement('div');
  row.className = 'range-row';
  row.innerHTML = `
    <label>Início<input class="start" type="number" min="0" step="1" value="${range.start}"></label>
    <label>Fim<input class="end" type="number" min="0" step="1" value="${range.end}"></label>
    <label>Quantidade<input class="quantity" type="number" min="0" step="1" value="${range.quantity}"></label>
    <label>Valor mensal<input class="value" type="number" min="0" step="0.01" value="${range.value}"></label>
    <label>Total<input class="total" type="text" readonly></label>
    <button class="remove" type="button">Remover</button>`;
  row.addEventListener('input', calculate);
  row.querySelector('.remove').addEventListener('click', () => { row.remove(); calculate(); });
  rangesEl.appendChild(row);
}

function buildInstallments() {
  const installments = [];
  const actCount = Math.max(0, Math.floor(number('actCount')));
  for (let i = 1; i <= actCount; i++) installments.push({ group: 'Ato parcelado', period: `${i}/${actCount}`, value: number('actValue') });

  document.querySelectorAll('.range-row').forEach((row, index) => {
    const start = Number(row.querySelector('.start').value) || 0;
    const end = Number(row.querySelector('.end').value) || start;
    const quantity = Math.max(0, Math.floor(Number(row.querySelector('.quantity').value) || 0));
    const value = Number(row.querySelector('.value').value) || 0;
    row.querySelector('.total').value = money(quantity * value);
    for (let i = 0; i < quantity; i++) {
      const month = start + i <= end ? start + i : end;
      installments.push({ group: `Mensais faixa ${index + 1}`, period: `Mês ${month}`, value });
    }
  });
  return installments;
}

function applyDiscountFromEnd(installments, discount) {
  const updated = installments.map(item => ({ ...item, updated: item.value }));
  let remaining = discount;
  for (let i = updated.length - 1; i >= 0 && remaining > 0; i--) {
    const rebate = Math.min(updated[i].updated, remaining);
    updated[i].updated -= rebate;
    remaining -= rebate;
  }
  return { updated, applied: discount - remaining, remainingDiscount: remaining };
}

function groupedRows(updated) {
  const groups = new Map();
  updated.forEach(item => {
    const key = `${item.group}|${item.value}|${item.updated}`;
    if (!groups.has(key)) groups.set(key, { ...item, quantity: 0, total: 0, periods: [] });
    const group = groups.get(key);
    group.quantity += 1;
    group.total += item.updated;
    group.periods.push(item.period);
  });
  return [...groups.values()];
}

function calculate() {
  const maxMonthly = number('income') * 0.3;
  const maxYearly = number('income') * 0.5;
  const maxKeys = number('income') * 2;
  const caixaClient = number('financing') + number('fgts') + number('cashDown') + (number('actCount') * number('actValue'));
  const discount = number('builderDiscount') + number('programDiscount');
  const installments = buildInstallments();
  const entryBefore = installments.reduce((sum, item) => sum + item.value, 0) + number('cashDown');
  const result = applyDiscountFromEnd(installments, discount);
  const entryAfter = result.updated.reduce((sum, item) => sum + item.updated, 0) + number('cashDown');
  const missing = number('unitValue') - number('financing') - number('fgts') - number('cashDown') - entryAfter;

  setText('maxMonthly', money(maxMonthly));
  setText('maxYearly', money(maxYearly));
  setText('maxKeys', money(maxKeys));
  setText('caixaClient', money(caixaClient));
  setText('entryBefore', money(entryBefore));
  setText('discountApplied', money(result.applied));
  setText('entryAfter', money(entryAfter));
  setText('missing', money(missing), missing > 0 ? 'negative' : 'positive');

  scheduleEl.innerHTML = groupedRows(result.updated).map(row => `
    <tr>
      <td>${row.group}</td>
      <td>${row.periods[0]} até ${row.periods[row.periods.length - 1]}</td>
      <td>${row.quantity}</td>
      <td>${money(row.value)}</td>
      <td>${money(row.updated)}</td>
      <td>${money(row.total)}</td>
    </tr>`).join('');
}

function setText(id, text, className = '') {
  const el = document.querySelector(`#${id}`);
  el.textContent = text;
  el.className = className;
}

fields.forEach(id => document.querySelector(`#${id}`).addEventListener('input', calculate));
document.querySelector('#addRange').addEventListener('click', () => { createRangeRow(); calculate(); });
defaults.forEach(createRangeRow);
calculate();
