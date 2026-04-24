const toast = document.getElementById('toast');
const cards = document.getElementById('cards');
const statTotal = document.getElementById('stat-total');
const statRunning = document.getElementById('stat-running');
const lastRefresh = document.getElementById('last-refresh');
const launchCommand = document.getElementById('launch-command');
const systemUsage = document.getElementById('system-usage');
const totalUsage = document.getElementById('total-usage');
const runtimeSizeText = document.getElementById('runtime-size-text');
const deleteRuntimeBtn = document.getElementById('delete-runtime-btn');
const stopAllBtn = document.getElementById('stop-all-btn');

const studyConfigEditor = document.getElementById('study-config-editor');
const studyConfigStatus = document.getElementById('study-config-status');
const reloadStudyConfigBtn = document.getElementById('reload-study-config-btn');
const saveStudyConfigBtn = document.getElementById('save-study-config-btn');

const softwareConfigEditor = document.getElementById('software-config-editor');
const softwareConfigStatus = document.getElementById('software-config-status');
const reloadSoftwareConfigBtn = document.getElementById('reload-software-config-btn');
const saveSoftwareConfigBtn = document.getElementById('save-software-config-btn');

const generatedCodesError = document.getElementById('generated-codes-error');
const generatedStudyStats = document.getElementById('generated-study-stats');
const generatedRowsBody = document.getElementById('generated-code-rows');
const generatedStudySelect = document.getElementById('generated-study-select');
const generatedCountInput = document.getElementById('generated-count');
const generateCodesBtn = document.getElementById('generate-codes-btn');

const newStudyStatus = document.getElementById('new-study-status');
const newStudyCodeInput = document.getElementById('new-study-code');
const newStudyNameInput = document.getElementById('new-study-name');
const newStudySoftwareSelect = document.getElementById('new-study-software');
const newStudyTemplateInput = document.getElementById('new-study-template');
const newStudyPublicPathInput = document.getElementById('new-study-public-path');
const newStudyHealthPathInput = document.getElementById('new-study-health-path');
const newStudyParametersInput = document.getElementById('new-study-parameters');
const newStudyEnvironmentInput = document.getElementById('new-study-environment');
const newStudyCommandInput = document.getElementById('new-study-command');
const newStudyAddBtn = document.getElementById('new-study-add-btn');
const newStudyResetBtn = document.getElementById('new-study-reset-btn');

const schemaLiveSummary = document.getElementById('schema-live-summary');
const schemaTemplateVars = document.getElementById('schema-template-vars');
const schemaStudyFields = document.getElementById('schema-study-fields');
const schemaSoftwareFields = document.getElementById('schema-software-fields');
const schemaSoftwareCodes = document.getElementById('schema-software-codes');

let studyCodes = [];
let generatedCodeRows = [];
let schemaRefreshTimer = null;

const TEMPLATE_VARIABLES = [
  'instance_id',
  'instance_dir',
  'workspace_dir',
  'runtime_dir',
  'notebook_path',
  'instance_notebook_path',
  'launch_code',
  'study_code',
  'port',
  'bind_host',
  'token',
  'param.<key>',
];

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('visible'), 2400);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatUnixTimestamp(ts) {
  if (!ts) {
    return '-';
  }
  return new Date(ts * 1000).toLocaleString();
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const input = document.createElement('input');
  input.value = text;
  input.style.position = 'fixed';
  input.style.left = '-9999px';
  document.body.appendChild(input);
  input.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } finally {
    document.body.removeChild(input);
  }
  if (!ok) {
    throw new Error('copy-failed');
  }
}

function parseAndFormatJson(rawText) {
  const parsed = JSON.parse(rawText);
  return JSON.stringify(parsed, null, 2);
}

function parseObjectJson(rawText, label) {
  const parsed = JSON.parse(rawText);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${label} must be a JSON object.`);
  }
  return parsed;
}

function normalizePath(rawValue) {
  const value = String(rawValue || '').trim();
  if (!value) {
    return '';
  }
  return value.startsWith('/') ? value : `/${value}`;
}

function setNewStudyStatus(message, isError = false) {
  newStudyStatus.textContent = message;
  newStudyStatus.style.color = isError ? '#ff9aac' : '';
}

function parseEditorObject(editor, label, fallback = {}) {
  const raw = editor.value.trim();
  if (!raw) {
    return { ...fallback };
  }
  return parseObjectJson(raw, label);
}

function writeEditorObject(editor, obj) {
  editor.value = `${JSON.stringify(obj, null, 2)}\n`;
}

function getStudyConfigFromEditor() {
  return parseEditorObject(studyConfigEditor, 'Study definitions');
}

function getSoftwareConfigFromEditor() {
  return parseEditorObject(softwareConfigEditor, 'Software catalog');
}

function renderPillList(element, values, emptyText) {
  if (!values.length) {
    element.innerHTML = `<span class="schema-empty">${escapeHtml(emptyText)}</span>`;
    return;
  }
  element.innerHTML = values
    .map((value) => `<span class="schema-pill">${escapeHtml(value)}</span>`)
    .join('');
}

function collectUnionObjectKeys(entries) {
  const keys = new Set();
  for (const value of Object.values(entries)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      continue;
    }
    for (const key of Object.keys(value)) {
      keys.add(key);
    }
  }
  return Array.from(keys).sort((a, b) => a.localeCompare(b));
}

function scheduleSchemaRefresh() {
  clearTimeout(schemaRefreshTimer);
  schemaRefreshTimer = setTimeout(() => {
    refreshSchemaHelpPanel();
    refreshGuidedSoftwareOptions();
  }, 160);
}

function refreshSchemaHelpPanel() {
  renderPillList(schemaTemplateVars, TEMPLATE_VARIABLES, 'No template variables');
  let studies = {};
  let software = {};
  let errors = [];

  try {
    studies = getStudyConfigFromEditor();
  } catch (error) {
    errors.push(`Study editor: ${error.message}`);
  }
  try {
    software = getSoftwareConfigFromEditor();
  } catch (error) {
    errors.push(`Software editor: ${error.message}`);
  }

  const studyFieldNames = collectUnionObjectKeys(studies);
  const softwareFieldNames = collectUnionObjectKeys(software);
  const softwareCodes = Object.keys(software).sort((a, b) => a.localeCompare(b));

  renderPillList(schemaStudyFields, studyFieldNames, 'No object-style study fields detected yet.');
  renderPillList(schemaSoftwareFields, softwareFieldNames, 'No software fields detected yet.');
  renderPillList(schemaSoftwareCodes, softwareCodes, 'No software codes detected yet.');

  const studyCount = Object.keys(studies).length;
  const softwareCount = Object.keys(software).length;
  if (errors.length) {
    schemaLiveSummary.textContent = `Parsed with warnings: ${errors.join(' | ')}`;
    schemaLiveSummary.style.color = '#ffcf5c';
  } else {
    schemaLiveSummary.textContent = `Detected ${studyCount} studies and ${softwareCount} software profiles.`;
    schemaLiveSummary.style.color = '';
  }
}

function refreshGuidedSoftwareOptions() {
  let softwareConfig = {};
  try {
    softwareConfig = getSoftwareConfigFromEditor();
  } catch (_error) {
    softwareConfig = {};
  }

  const codes = Object.keys(softwareConfig).sort((a, b) => a.localeCompare(b));
  if (!codes.length) {
    newStudySoftwareSelect.innerHTML = '<option value="mux">mux</option>';
    newStudySoftwareSelect.disabled = false;
    return;
  }

  const selected = newStudySoftwareSelect.value;
  newStudySoftwareSelect.innerHTML = codes.map((code) => {
    const item = softwareConfig[code];
    const name = item && typeof item === 'object' && typeof item.name === 'string'
      ? item.name
      : code;
    return `<option value="${escapeHtml(code)}">${escapeHtml(`${code} (${name})`)}</option>`;
  }).join('');

  if (selected && codes.includes(selected)) {
    newStudySoftwareSelect.value = selected;
  }
}

function resetGuidedStudyForm() {
  newStudyCodeInput.value = '';
  newStudyNameInput.value = '';
  newStudyTemplateInput.value = '';
  newStudyPublicPathInput.value = '';
  newStudyHealthPathInput.value = '';
  newStudyParametersInput.value = '{\n  \n}';
  newStudyEnvironmentInput.value = '{\n  \n}';
  newStudyCommandInput.value = '';
  setNewStudyStatus('Fill the form and insert a study entry into the Study Definitions editor.');
}

function parseOptionalObject(raw, label) {
  const text = String(raw || '').trim();
  if (!text) {
    return {};
  }
  return parseObjectJson(text, label);
}

function parseOptionalCommand(raw) {
  const text = String(raw || '').trim();
  if (!text) {
    return null;
  }
  if (text.startsWith('[')) {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== 'string')) {
      throw new Error('Command override array must contain only strings.');
    }
    return parsed;
  }
  return text;
}

function addOrUpdateStudyFromForm() {
  try {
    const studyCode = String(newStudyCodeInput.value || '').trim();
    if (!studyCode) {
      throw new Error('Study code is required.');
    }

    const softwareCode = String(newStudySoftwareSelect.value || '').trim() || 'mux';
    const studyName = String(newStudyNameInput.value || '').trim();
    const templateLocation = String(newStudyTemplateInput.value || '').trim();
    const publicPath = normalizePath(newStudyPublicPathInput.value);
    const healthPath = normalizePath(newStudyHealthPathInput.value);
    const parameters = parseOptionalObject(newStudyParametersInput.value, 'Parameters');
    const environment = parseOptionalObject(newStudyEnvironmentInput.value, 'Environment');
    const commandOverride = parseOptionalCommand(newStudyCommandInput.value);

    const studyConfig = getStudyConfigFromEditor();
    const existed = Object.prototype.hasOwnProperty.call(studyConfig, studyCode);
    const entry = {
      software: softwareCode,
    };
    if (studyName) {
      entry.name = studyName;
    }
    if (templateLocation) {
      entry.template = templateLocation;
    }
    if (Object.keys(parameters).length) {
      entry.parameters = parameters;
    }
    if (Object.keys(environment).length) {
      entry.environment = environment;
    }
    if (publicPath) {
      entry.public_url_path = publicPath;
    }
    if (healthPath) {
      entry.healthcheck_path = healthPath;
    }
    if (commandOverride !== null) {
      entry.command = commandOverride;
    }

    studyConfig[studyCode] = entry;
    writeEditorObject(studyConfigEditor, studyConfig);
    refreshSchemaHelpPanel();
    setNewStudyStatus(
      existed
        ? `Updated '${studyCode}' in editor. Save Study Definitions to persist changes.`
        : `Added '${studyCode}' to editor. Save Study Definitions to persist changes.`
    );
    showToast(existed ? `Updated ${studyCode}` : `Added ${studyCode}`);
  } catch (error) {
    setNewStudyStatus(error.message, true);
    showToast(error.message);
  }
}

async function api(path, options, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      ...options,
    });

    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      const message = typeof payload === 'object' && payload !== null
        ? (payload.error || payload.message || `Request failed (${response.status})`)
        : `Request failed (${response.status})`;
      if (response.status === 401) {
        window.location.href = '/admin/login';
      }
      throw new Error(message);
    }
    return typeof payload === 'object' && payload !== null ? payload : {};
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error(`Request timed out: ${path}`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function loadStudyConfig() {
  studyConfigStatus.textContent = 'Loading study definitions...';
  reloadStudyConfigBtn.disabled = true;
  try {
    const payload = await api('/api/admin/access-codes');
    const formatted = parseAndFormatJson(payload.raw_json || '{}');
    studyConfigEditor.value = `${formatted}\n`;
    studyConfigStatus.textContent = `Loaded ${Object.keys(JSON.parse(formatted)).length} study definition(s).`;
    refreshSchemaHelpPanel();
  } catch (error) {
    studyConfigStatus.textContent = `Study definitions unavailable: ${error.message}`;
    showToast(error.message);
  } finally {
    reloadStudyConfigBtn.disabled = false;
  }
}

async function saveStudyConfig() {
  const raw = studyConfigEditor.value.trim() || '{}';
  saveStudyConfigBtn.disabled = true;
  saveStudyConfigBtn.textContent = 'Saving...';
  try {
    const formatted = parseAndFormatJson(raw);
    const payload = await api('/api/admin/access-codes', {
      method: 'POST',
      body: JSON.stringify({ raw_json: formatted }),
    });
    studyConfigEditor.value = parseAndFormatJson(payload.raw_json || formatted) + '\n';
    studyConfigStatus.textContent = `Saved ${payload.count} study definition(s).`;
    showToast('Study definitions saved');
    refreshSchemaHelpPanel();
    await loadStudyCodes();
  } catch (error) {
    studyConfigStatus.textContent = `Save failed: ${error.message}`;
    showToast(error.message);
  } finally {
    saveStudyConfigBtn.disabled = false;
    saveStudyConfigBtn.textContent = 'Save';
  }
}

async function loadSoftwareConfig() {
  softwareConfigStatus.textContent = 'Loading software catalog...';
  reloadSoftwareConfigBtn.disabled = true;
  try {
    const payload = await api('/api/admin/software-config');
    const formatted = parseAndFormatJson(payload.raw_json || '{}');
    softwareConfigEditor.value = `${formatted}\n`;
    softwareConfigStatus.textContent = `Loaded ${Object.keys(JSON.parse(formatted)).length} software profile(s).`;
    refreshGuidedSoftwareOptions();
    refreshSchemaHelpPanel();
  } catch (error) {
    softwareConfigStatus.textContent = `Software catalog unavailable: ${error.message}`;
    showToast(error.message);
  } finally {
    reloadSoftwareConfigBtn.disabled = false;
  }
}

async function saveSoftwareConfig() {
  const raw = softwareConfigEditor.value.trim() || '{}';
  saveSoftwareConfigBtn.disabled = true;
  saveSoftwareConfigBtn.textContent = 'Saving...';
  try {
    const formatted = parseAndFormatJson(raw);
    const payload = await api('/api/admin/software-config', {
      method: 'POST',
      body: JSON.stringify({ raw_json: formatted }),
    });
    softwareConfigEditor.value = parseAndFormatJson(payload.raw_json || formatted) + '\n';
    softwareConfigStatus.textContent = `Saved ${payload.count} software profile(s).`;
    showToast('Software catalog saved');
    refreshGuidedSoftwareOptions();
    refreshSchemaHelpPanel();
    await loadStudyCodes();
  } catch (error) {
    softwareConfigStatus.textContent = `Save failed: ${error.message}`;
    showToast(error.message);
  } finally {
    saveSoftwareConfigBtn.disabled = false;
    saveSoftwareConfigBtn.textContent = 'Save';
  }
}

async function loadStudyCodes() {
  const payload = await api('/api/admin/study-codes');
  studyCodes = Array.isArray(payload.studies) ? payload.studies : [];
  renderStudyOptions();
  renderGeneratedStudyStats();
}

function renderStudyOptions() {
  if (!studyCodes.length) {
    generatedStudySelect.innerHTML = '<option value="">No studies available</option>';
    generatedStudySelect.disabled = true;
    generateCodesBtn.disabled = true;
    return;
  }
  generatedStudySelect.disabled = false;
  generateCodesBtn.disabled = false;
  generatedStudySelect.innerHTML = studyCodes.map((study) => {
    const software = study.software_code ? ` [${study.software_code}]` : '';
    const label = `${study.code}${software}`;
    return `<option value="${escapeHtml(study.code)}">${escapeHtml(label)}</option>`;
  }).join('');
}

function renderGeneratedStudyStats() {
  if (!generatedCodeRows.length) {
    generatedStudyStats.textContent = 'Created codes by study: none yet.';
    return;
  }
  const counts = {};
  for (const row of generatedCodeRows) {
    const studyCode = (row.study_code || '').trim() || '(unassigned)';
    counts[studyCode] = (counts[studyCode] || 0) + 1;
  }
  const parts = Object.entries(counts)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([studyCode, count]) => `${studyCode}: ${count}`);
  generatedStudyStats.textContent = `Created codes by study (${generatedCodeRows.length} total): ${parts.join(' | ')}`;
}

function renderGeneratedCodeRows() {
  renderGeneratedStudyStats();
  if (!generatedCodeRows.length) {
    generatedRowsBody.innerHTML = '<tr><td colspan="6" class="footnote">No generated codes yet.</td></tr>';
    return;
  }
  const studyOptionsHtml = studyCodes
    .map((study) => `<option value="${escapeHtml(study.code)}">${escapeHtml(study.code)}</option>`)
    .join('');
  generatedRowsBody.innerHTML = generatedCodeRows.map((row, index) => `
    <tr>
      <td class="code">${escapeHtml(row.code)}</td>
      <td>
        <select data-generated-index="${index}" data-generated-field="study" class="table-select">
          ${studyOptionsHtml}
        </select>
      </td>
      <td>
        <label style="display:flex; align-items:center; justify-content:center; margin:0;">
          <input type="checkbox" data-generated-index="${index}" data-generated-field="given" ${row.given ? 'checked' : ''}>
        </label>
      </td>
      <td>${row.used_count || 0}</td>
      <td>${escapeHtml(formatUnixTimestamp(row.created_at))}</td>
      <td style="display:flex; gap:8px; flex-wrap:wrap;">
        <button class="secondary" type="button" data-generated-copy="${index}">Copy</button>
        <button class="secondary" type="button" data-generated-delete="${index}">Delete</button>
      </td>
    </tr>
  `).join('');

  generatedRowsBody.querySelectorAll('select[data-generated-field="study"]').forEach((select) => {
    const idx = Number(select.getAttribute('data-generated-index'));
    if (!Number.isNaN(idx) && generatedCodeRows[idx]) {
      select.value = generatedCodeRows[idx].study_code || '';
    }
    select.addEventListener('change', async () => {
      const row = generatedCodeRows[idx];
      if (!row || !row.code || !select.value) {
        return;
      }
      try {
        await api('/api/admin/generated-codes/update-study', {
          method: 'POST',
          body: JSON.stringify({ code: row.code, study_code: select.value }),
        });
        row.study_code = select.value;
        generatedCodesError.textContent = '';
        renderGeneratedStudyStats();
      } catch (error) {
        generatedCodesError.textContent = error.message;
        showToast(error.message);
      }
    });
  });

  generatedRowsBody.querySelectorAll('input[data-generated-field="given"]').forEach((checkbox) => {
    checkbox.addEventListener('change', async () => {
      const idx = Number(checkbox.getAttribute('data-generated-index'));
      const row = generatedCodeRows[idx];
      if (!row || !row.code) {
        return;
      }
      const nextValue = checkbox.checked;
      try {
        await api('/api/admin/generated-codes/update-given', {
          method: 'POST',
          body: JSON.stringify({ code: row.code, given: nextValue }),
        });
        row.given = nextValue;
      } catch (error) {
        checkbox.checked = !nextValue;
        generatedCodesError.textContent = error.message;
        showToast(error.message);
      }
    });
  });

  generatedRowsBody.querySelectorAll('button[data-generated-delete]').forEach((button) => {
    button.addEventListener('click', async () => {
      const idx = Number(button.getAttribute('data-generated-delete'));
      const row = generatedCodeRows[idx];
      if (!row) {
        return;
      }
      try {
        await api('/api/admin/generated-codes/delete', {
          method: 'POST',
          body: JSON.stringify({ code: row.code }),
        });
        generatedCodeRows.splice(idx, 1);
        renderGeneratedCodeRows();
      } catch (error) {
        generatedCodesError.textContent = error.message;
        showToast(error.message);
      }
    });
  });

  generatedRowsBody.querySelectorAll('button[data-generated-copy]').forEach((button) => {
    button.addEventListener('click', async () => {
      const idx = Number(button.getAttribute('data-generated-copy'));
      const row = generatedCodeRows[idx];
      if (!row || !row.code) {
        return;
      }
      try {
        await copyTextToClipboard(row.code);
        showToast(`Copied ${row.code}`);
      } catch (_error) {
        generatedCodesError.textContent = 'Unable to copy automatically. Please copy manually.';
      }
    });
  });
}

async function loadGeneratedCodes() {
  generatedCodesError.textContent = '';
  try {
    const payload = await api('/api/admin/generated-codes');
    generatedCodeRows = Array.isArray(payload.items) ? payload.items : [];
  } catch (error) {
    generatedCodesError.textContent = error.message;
    generatedCodeRows = [];
  }
  renderGeneratedCodeRows();
}

async function generateCodes() {
  const studyCode = generatedStudySelect.value;
  const count = Number(generatedCountInput.value || '1');
  if (!studyCode) {
    generatedCodesError.textContent = 'Choose a study first.';
    return;
  }
  if (!Number.isInteger(count) || count < 1 || count > 100) {
    generatedCodesError.textContent = 'Count must be between 1 and 100.';
    return;
  }
  generateCodesBtn.disabled = true;
  const previousText = generateCodesBtn.textContent;
  generateCodesBtn.textContent = 'Generating...';
  try {
    const payload = await api('/api/admin/generated-codes/generate', {
      method: 'POST',
      body: JSON.stringify({ study_code: studyCode, count }),
    });
    const createdCount = Array.isArray(payload.created_codes) ? payload.created_codes.length : 0;
    generatedCodesError.textContent = '';
    showToast(`Generated ${createdCount} code(s)`);
    await loadGeneratedCodes();
  } catch (error) {
    generatedCodesError.textContent = error.message;
    showToast(error.message);
  } finally {
    generateCodesBtn.disabled = false;
    generateCodesBtn.textContent = previousText;
  }
}

function escapeCsvValue(value) {
  const text = String(value == null ? '' : value);
  return `"${text.replace(/"/g, '""')}"`;
}

function exportGeneratedCodesCsv() {
  if (!generatedCodeRows.length) {
    generatedCodesError.textContent = 'No generated codes to export.';
    return;
  }
  const header = ['code', 'study_code', 'given', 'used_count', 'created_at', 'last_used_at'];
  const lines = [header.join(',')];
  for (const row of generatedCodeRows) {
    const cols = [
      row.code,
      row.study_code,
      row.given ? 'yes' : 'no',
      row.used_count || 0,
      formatUnixTimestamp(row.created_at),
      formatUnixTimestamp(row.last_used_at),
    ];
    lines.push(cols.map(escapeCsvValue).join(','));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().replace(/:/g, '-');
  link.href = url;
  link.download = `generated-codes-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast('CSV exported');
}

function buildInstanceUrl(item) {
  const rawUrl = item && item.public_url ? String(item.public_url) : '';
  if (!rawUrl) {
    return '';
  }
  const url = new URL(rawUrl, window.location.origin);
  const token = item && item.token ? String(item.token) : '';
  if (token && !url.searchParams.get('token')) {
    url.searchParams.set('token', token);
  }
  return url.toString();
}

function statusClass(status) {
  if (status === 'running') return 'running';
  if (status === 'starting') return 'starting';
  if (status === 'stopping') return 'stopping';
  return 'exited';
}

function renderCards(items) {
  cards.innerHTML = '';
  if (!items.length) {
    cards.innerHTML = '<div class="empty">No instances yet. Launch from the participant page with an access code.</div>';
    return;
  }
  for (const item of items) {
    const displayUrl = buildInstanceUrl(item);
    const paramsPreview = item.launch_parameters && Object.keys(item.launch_parameters).length
      ? escapeHtml(JSON.stringify(item.launch_parameters))
      : '-';
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML = `
      <div>
        <h3>${escapeHtml(item.id)}</h3>
        <div class="meta">Software: ${escapeHtml(item.software_name || item.software_code || 'mux')}</div>
        <div class="meta">Study: ${escapeHtml(item.study_code || '-')} · Code: ${escapeHtml(item.launch_code || '-')}</div>
        <div class="meta">Port: ${escapeHtml(String(item.port || '-'))} · Started: ${escapeHtml(item.created_at_label || '-')}</div>
        <div class="meta">Parameters: ${paramsPreview}</div>
        <div class="meta">PID: ${item.pid || '-'} · CPU: ${item.usage ? item.usage.cpu_percent + '%' : 'n/a'} · RAM: ${item.usage ? item.usage.memory_mb + ' MB' : 'n/a'}</div>
        ${item.exit_code !== null ? `<div class="meta">Exit code: ${escapeHtml(String(item.exit_code))}</div>` : ''}
      </div>
      <div>
        <div class="status ${statusClass(item.status || 'starting')}">${escapeHtml(item.status || 'starting')}</div>
        <div class="meta" style="margin-top: 8px;">${escapeHtml(displayUrl || 'Waiting for service...')}</div>
      </div>
      <div class="actions">
        <button class="secondary" ${item.public_url ? '' : 'disabled'} data-open="${escapeHtml(item.id)}">Open</button>
        <button class="secondary" data-stop="${escapeHtml(item.id)}" data-backend-ref="${escapeHtml(item.backend_ref || '')}">Stop</button>
      </div>
    `;
    cards.appendChild(card);
  }

  cards.querySelectorAll('[data-open]').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.getAttribute('data-open');
      const item = items.find((row) => row.id === id);
      if (!item || !item.public_url) {
        return;
      }
      const targetUrl = buildInstanceUrl(item);
      if (targetUrl) {
        window.location.replace(targetUrl);
      }
    });
  });

  cards.querySelectorAll('[data-stop]').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.getAttribute('data-stop') || '';
      const backendRef = button.getAttribute('data-backend-ref') || '';
      try {
        await api(`/api/sessions/${id}/stop`, {
          method: 'POST',
          body: JSON.stringify({ backend_ref: backendRef }),
        });
        showToast('Stopped instance');
        await refreshSessions();
      } catch (error) {
        showToast(error.message);
      }
    });
  });
}

async function refreshSessions() {
  try {
    const [payload, usagePayload] = await Promise.all([
      api('/api/sessions'),
      api('/api/admin/usage'),
    ]);
    const items = payload.sessions || [];
    renderCards(items);
    statTotal.textContent = String(items.length);
    statRunning.textContent = String(items.filter((item) => item.status === 'running' || item.status === 'starting').length);
    lastRefresh.textContent = `Updated ${new Date().toLocaleTimeString()}`;

    if (usagePayload && usagePayload.mux) {
      systemUsage.textContent = `Mux usage: PID ${usagePayload.mux.pid} · CPU ${usagePayload.mux.cpu_percent}% · RAM ${usagePayload.mux.memory_mb} MB`;
    } else {
      systemUsage.textContent = 'Mux usage: unavailable';
    }
    if (usagePayload && usagePayload.total) {
      totalUsage.textContent = `Total usage: CPU ${usagePayload.total.cpu_percent}% · RAM ${usagePayload.total.memory_mb} MB`;
    } else {
      totalUsage.textContent = 'Total usage: unavailable';
    }
    if (usagePayload && usagePayload.runtime) {
      runtimeSizeText.textContent = `Runtime folder size: ${usagePayload.runtime.megabytes} MB (${usagePayload.runtime.bytes} bytes)`;
      deleteRuntimeBtn.disabled = !usagePayload.can_delete_runtime;
      deleteRuntimeBtn.title = usagePayload.can_delete_runtime ? 'Delete all files in runtime/' : 'Stop all running instances before deleting runtime files';
    } else {
      runtimeSizeText.textContent = 'Runtime folder size: unavailable';
      deleteRuntimeBtn.disabled = true;
      deleteRuntimeBtn.title = 'Runtime status unavailable';
    }

    stopAllBtn.disabled = items.length === 0;
    launchCommand.textContent = items.length
      ? `Latest launch: ${buildInstanceUrl(items[0]) || 'starting...'}`
      : 'Latest launch: none';
  } catch (error) {
    lastRefresh.textContent = 'Update failed';
    showToast(error.message);
  }
}

async function stopAllInstances() {
  const confirmed = window.confirm('Stop all will stop every running instance. Continue?');
  if (!confirmed) {
    return;
  }
  stopAllBtn.disabled = true;
  stopAllBtn.textContent = 'Stopping...';
  try {
    const payload = await api('/api/admin/stop-all', { method: 'POST', body: '{}' });
    showToast(`Stopped ${payload.stopped_instances} instance(s)`);
    await refreshSessions();
  } catch (error) {
    showToast(error.message);
  } finally {
    stopAllBtn.disabled = false;
    stopAllBtn.textContent = 'Stop all';
  }
}

async function deleteRuntimeFiles() {
  const confirmed = window.confirm('Delete all files inside runtime/? This only works when no instances are running. Continue?');
  if (!confirmed) {
    return;
  }
  deleteRuntimeBtn.disabled = true;
  deleteRuntimeBtn.textContent = 'Deleting...';
  try {
    const payload = await api('/api/admin/delete-runtime-files', { method: 'POST', body: '{}' });
    showToast(`Deleted ${payload.deleted_files} file(s)`);
    await refreshSessions();
  } catch (error) {
    showToast(error.message);
  } finally {
    deleteRuntimeBtn.disabled = false;
    deleteRuntimeBtn.textContent = 'Delete runtime files';
  }
}

reloadStudyConfigBtn.addEventListener('click', () => { loadStudyConfig(); });
saveStudyConfigBtn.addEventListener('click', () => { saveStudyConfig(); });
reloadSoftwareConfigBtn.addEventListener('click', () => { loadSoftwareConfig(); });
saveSoftwareConfigBtn.addEventListener('click', () => { saveSoftwareConfig(); });
generateCodesBtn.addEventListener('click', () => { generateCodes(); });
document.getElementById('reload-generated-codes-btn').addEventListener('click', () => { loadGeneratedCodes(); });
document.getElementById('export-generated-codes-btn').addEventListener('click', () => { exportGeneratedCodesCsv(); });
stopAllBtn.addEventListener('click', () => { stopAllInstances(); });
deleteRuntimeBtn.addEventListener('click', () => { deleteRuntimeFiles(); });
document.getElementById('refresh-sessions-btn').addEventListener('click', () => { refreshSessions(); });
newStudyAddBtn.addEventListener('click', () => { addOrUpdateStudyFromForm(); });
newStudyResetBtn.addEventListener('click', () => { resetGuidedStudyForm(); });
studyConfigEditor.addEventListener('input', () => { scheduleSchemaRefresh(); });
softwareConfigEditor.addEventListener('input', () => { scheduleSchemaRefresh(); });

resetGuidedStudyForm();
refreshSchemaHelpPanel();
refreshGuidedSoftwareOptions();

Promise.all([
  loadStudyConfig(),
  loadSoftwareConfig(),
  loadStudyCodes(),
  loadGeneratedCodes(),
  refreshSessions(),
]).catch((error) => {
  showToast(error.message);
});

setInterval(refreshSessions, 3000);
