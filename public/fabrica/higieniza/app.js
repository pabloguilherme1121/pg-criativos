const config = JSON.parse(document.getElementById('app-config').textContent);
const db=(()=>{const randomUUID=()=>crypto.randomUUID();





const meta = config;
const fields = config.fields.map(field => field.key);
const numericFields = new Set(config.fields.filter(field => field.type === 'number').map(field => field.key));
const terminal = new Set(config.states.slice(-2));
const copy = item => structuredClone(item);

function isRealDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00.000Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Corpo inválido');
  if (Object.keys(input).some(key => !fields.includes(key))) throw Error('Campo não permitido');
  const data = {};
  for (const field of config.fields) {
    const key = field.key;
    const value = input[key];
    if (numericFields.has(key)) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > 100000) throw Error('Campo inválido: ' + key);
      data[key] = value;
    } else if (field.type === 'date') {
      if (!isRealDate(value)) throw Error('Data inválida');
      data[key] = value;
    } else {
      if (typeof value !== 'string' || value.trim().length < 2 || value.trim().length > 120) throw Error('Campo inválido: ' + key);
      data[key] = value.trim();
    }
  }
  return data;
}

function createStore({ filePath } = {}) {
  const records = new Map();
  function persist() {}
  function create(input) {
    const data = validateInput(input);
    if(list().some(r=>!terminal.has(r.status)&&fields.every(k=>r[k]===data[k]))) throw Error("Já existe uma solicitação idêntica em aberto.");
    if (records.size >= 1000) throw Error('Limite de demonstração atingido');
    const now = new Date().toISOString();
    const record = {
      id: randomUUID(), ...data, status: config.states[0], createdAt: now, updatedAt: now,
      history: [{ at: now, from: null, to: config.states[0], note: 'Registro fictício criado.' }]
    };
    if (config.slug === 'pg-fretecerto') {
      record.estimativaBRL = Math.round((15 + data.distanciaKm * 2.7 + data.pesoKg * 0.35) * 100) / 100;
    }
    records.set(record.id, record);
    try { persist(); } catch (error) { records.delete(record.id); throw error; }
    return copy(record);
  }

  function list() {
    return [...records.values()].map(copy);
  }

  function get(id) {
    const record = records.get(id);
    return record ? copy(record) : null;
  }

  function setStatus(id, status, details = {}) {
    const old = records.get(id);
    if (!old) return { error: 'Não encontrado', code: 404 };
    if (typeof status !== 'string' || !config.states.includes(status)) return { error: 'Status inválido', code: 400 };
    if (terminal.has(old.status)) return { error: 'Registro encerrado', code: 409 };
    const index = config.states.indexOf(old.status);
    const allowed = status === config.states.at(-1) || status === config.states[index + 1];
    if (!allowed) return { error: 'Transição inválida', code: 409 };
    const { note, valorBRL } = details;
    if (note !== undefined && (typeof note !== 'string' || note.length > 200)) return { error: 'Observação inválida', code: 400 };
    if (valorBRL !== undefined && (config.slug !== 'pg-tecos' || status !== 'orcamento' ||
        typeof valorBRL !== 'number' || !Number.isFinite(valorBRL) || valorBRL <= 0 || valorBRL > 100000)) {
      return { error: 'Valor de orçamento inválido', code: 400 };
    }
    const now = new Date().toISOString();
    const historyItem = { at: now, from: old.status, to: status, note: (note || '').trim() };
    if (valorBRL !== undefined) historyItem.valorBRL = valorBRL;
    const updated = { ...old, status, updatedAt: now, history: [...old.history, historyItem] };
    if (valorBRL !== undefined) updated.valorBRL = valorBRL;
    records.set(id, updated);
    try { persist(); } catch (error) { records.set(id, old); throw error; }
    return copy(updated);
  }

  return { create, list, get, setStatus, filePath: filePath || null };
}

return createStore()})();
const base = '/api/' + config.route;
const feedback = document.getElementById('feedback');
const container = document.getElementById('records');
const search = document.getElementById('search');
const filter = document.getElementById('filter-state');
const terminal = config.states.slice(-2);
let allRecords = [];

function el(tag, content, className) {
  const node = document.createElement(tag);
  if (content !== undefined && content !== null) node.textContent = String(content);
  if (className) node.className = className;
  return node;
}
const stateName = state => config.stateLabels[config.states.indexOf(state)] || state;
const money = value => Number(value).toLocaleString('pt-BR', { style:'currency', currency:'BRL' });
const dateText = value => new Date(value).toLocaleString('pt-BR', {dateStyle:'short', timeStyle:'short'});
function message(value, fail = false) {
  feedback.textContent = value;
  feedback.dataset.error = String(fail);
}
async function api(path, options) {
  if(!options) return db.list()
  const d=JSON.parse(options.body)
  const value=options.method==='POST'?db.create(d):db.setStatus(path.split('/').at(-2),d.status,d)
  if(value.error) throw Error(value.error)
  return value
}
const json = data => ({ headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(data) });

function renderTimeline(item) {
  const timeline = el('ol', null, 'timeline');
  for (const event of item.history || []) {
    const point = el('li');
    point.append(el('span', null, 'timeline-dot'));
    const content = el('div');
    content.append(el('strong', stateName(event.to)));
    content.append(el('small', dateText(event.at)));
    if (event.note) content.append(el('p', event.note));
    if (typeof event.valorBRL === 'number') content.append(el('p', 'Orçamento demonstrativo: ' + money(event.valorBRL)));
    point.append(content); timeline.append(point);
  }
  return timeline;
}

function recordCard(item) {
  const card = el('article', null, 'record');
  card.dataset.id = item.id;
  const top = el('div', null, 'record-top');
  const title = el('div');
  title.append(el('span', '#' + item.id.slice(0,8).toUpperCase(), 'record-id'));
  title.append(el('h3', config.slug === 'pg-fretecerto' ? item.origem + ' → ' + item.destino :
    config.slug === 'pg-higieniza' ? item.servico : item.equipamento));
  title.append(el('small', 'Criado em ' + dateText(item.createdAt)));
  top.append(title);
  const badge = el('span', stateName(item.status), 'status-badge');
  badge.dataset.state = item.status;
  top.append(badge);
  card.append(top);
  const details = el('dl', null, 'record-details');
  for (const field of config.fields) {
    const box = el('div');
    box.append(el('dt', field.label), el('dd', item[field.key]));
    details.append(box);
  }
  card.append(details);
  if (typeof item.estimativaBRL === 'number' || typeof item.valorBRL === 'number') {
    const amount = el('div', null, 'amount-line');
    const isFrete = typeof item.estimativaBRL === 'number';
    amount.append(el('span', isFrete ? 'ESTIMATIVA ILUSTRATIVA' : 'ORÇAMENTO ILUSTRATIVO'));
    amount.append(el('strong', money(isFrete ? item.estimativaBRL : item.valorBRL)));
    card.append(amount);
  }
  const summary = el('details', null, 'activity');
  summary.append(el('summary', 'Histórico completo (' + (item.history || []).length + ')'));
  summary.append(renderTimeline(item));
  card.append(summary);
  const bottom = el('div', null, 'record-bottom');
  const receipt = el('a', 'Ver comprovante ↗', 'receipt-link');
  receipt.href='#'
  receipt.addEventListener('click',event=>{
    event.preventDefault()
    const dialog=document.createElement('dialog'), body=document.createElement('pre')
    body.style.whiteSpace='pre-wrap'
    body.textContent=[config.receipt,item.id,...config.fields.map(f=>f.label+' • '+item[f.key]),...item.history.map(h=>dateText(h.at)+' • '+stateName(h.to)+' '+(h.note||''))].join('\n')
    const close=el('button','Fechar')
    close.onclick=()=>dialog.close()
    dialog.onclose=()=>dialog.remove()
    dialog.append(body,close);document.body.append(dialog);dialog.showModal()
  })
  receipt.target = '_blank';
  receipt.rel = 'noopener';
  bottom.append(receipt);
  if (!terminal.includes(item.status)) {
    const actions = el('div', null, 'actions');
    const selector = el('select');
    selector.setAttribute('aria-label', 'Próximo status');
    const index = config.states.indexOf(item.status);
    const choices = [config.states[index + 1], config.states.at(-1)].filter((s, i, a) => s && !a.slice(0,i).includes(s));
    for (const status of choices) {
      const option = el('option', stateName(status));
      option.value = status;
      selector.append(option);
    }
    const note = el('input');
    note.type = 'text';
    note.placeholder = 'Observação opcional';
    note.maxLength = 200;
    note.setAttribute('aria-label', 'Observação sobre a etapa');
    const budget = el('input');
    budget.type = 'number';
    budget.min = '0.01';
    budget.max = '100000';
    budget.step = '0.01';
    budget.placeholder = 'R$ orçamento';
    budget.setAttribute('aria-label', 'Orçamento ilustrativo em reais');
    const updateBudget = () => {
      budget.hidden = !(config.slug === 'pg-tecos' && selector.value === 'orcamento');
    };
    selector.addEventListener('change', updateBudget);
    updateBudget();
    const submit = el('button', 'Avançar →', 'button-small primary');
    submit.type = 'button';
    submit.addEventListener('click', async () => {
      submit.disabled = true;
      try {
        const data = { status:selector.value };
        if (note.value.trim()) data.note = note.value.trim();
        if (!budget.hidden && budget.value !== '') data.valorBRL = Number(budget.value);
        await api(base + '/' + item.id + '/status', { method:'PATCH', ...json(data) });
        message('Status atualizado. Histórico registrado.');
        await refresh();
      } catch (error) { message(error.message, true); }
      finally { submit.disabled = false; }
    });
    actions.append(selector, note, budget, submit);
    bottom.append(actions);
  }
  card.append(bottom);
  return card;
}
function render() {
  const text = search.value.trim().toLowerCase();
  const status = filter.value;
  const complete = config.states.at(-2);
  document.getElementById('stat-total').textContent = allRecords.length;
  document.getElementById('stat-open').textContent = allRecords.filter(r => !terminal.includes(r.status)).length;
  document.getElementById('stat-done').textContent = allRecords.filter(r => r.status === complete).length;
  const visible = allRecords.filter(record => (!status || record.status === status) &&
    (!text || config.fields.some(field => String(record[field.key]).toLowerCase().includes(text)) ||
      record.id.toLowerCase().includes(text)));
  container.replaceChildren();
  if (!visible.length) {
    const empty = el('div', null, 'empty');
    empty.append(el('span', '◌', 'empty-icon'));
    empty.append(el('h3', allRecords.length ? 'Nenhum registro encontrado' : 'Sua primeira operação começa aqui'));
    empty.append(el('p', allRecords.length ? 'Ajuste o filtro ou a busca.' : 'Use o formulário ou preencha um exemplo fictício para começar.'));
    container.append(empty);
  }
  for (const record of visible) container.append(recordCard(record));
}
async function refresh() {
  try {
    allRecords = (await api(base)).sort((a,b) => b.createdAt.localeCompare(a.createdAt));
    render();
  } catch (error) { message(error.message, true); }
}
document.getElementById('new-record').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form));
  for (const field of config.fields) if (field.type === 'number') values[field.key] = Number(values[field.key]);
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    await api(base, { method:'POST', ...json(values) });
    form.reset();
    message('Registro fictício criado. Acompanhe o fluxo no painel ao lado.');
    await refresh();
  } catch (error) { message(error.message, true); }
  finally { button.disabled = false; }
});
document.getElementById('sample').addEventListener('click', () => {
  const form = document.getElementById('new-record');
  for (const field of config.fields) {
    const input = form.elements.namedItem(field.key);
    input.value = field.sample;
    input.dispatchEvent(new Event('input', { bubbles:true }));
    input.dispatchEvent(new Event('change', { bubbles:true }));
  }
  message('Exemplo fictício carregado. Clique em Criar solicitação.');
});
document.getElementById('refresh').addEventListener('click', refresh);
search.addEventListener('input', render);
filter.addEventListener('change', render);
refresh();
