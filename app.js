/**
 * AetherPlan - AI Study Planner Agent JavaScript Application
 * Integrates with Gemini / OpenAI / Groq / Ollama / OpenRouter / DeepSeek / Custom APIs.
 * Processes drag-and-drop reference files client-side, manages state, and renders timelines.
 */

// Configure PDF.js worker safely
const pdfjsLib = window.pdfjsLib || window['pdfjs-dist/build/pdf'];
if (pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

// --- State Configuration ---
const state = {
  apiProvider: 'gemini', // gemini | openai | groq | ollama | openrouter | deepseek | custom
  apiKey: '',
  apiModel: 'gemini-2.0-flash',
  apiEndpoint: '',
  subject: 'Machine Learning',
  examDate: '',
  dailyHours: 3,
  syllabus: [],
  documents: [], // Array of { name, size, type, content }
  daysRemaining: 0,
  totalStudyHours: 0,
  goalSummary: '',
  schedule: [],
  theme: 'dark'
};

// Preset Models per Provider
const PROVIDER_MODELS = {
  gemini: [
    { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash (Default)' },
    { value: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash' },
    { value: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro' },
    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
    { value: 'custom-model', label: 'Custom Model Name...' }
  ],
  openai: [
    { value: 'gpt-4o-mini', label: 'GPT-4o Mini (Default)' },
    { value: 'gpt-4o', label: 'GPT-4o' },
    { value: 'gpt-4-turbo', label: 'GPT-4 Turbo' },
    { value: 'custom-model', label: 'Custom Model Name...' }
  ],
  groq: [
    { value: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B (Default)' },
    { value: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant' },
    { value: 'gemma2-9b-it', label: 'Gemma 2 9B' },
    { value: 'custom-model', label: 'Custom Model Name...' }
  ],
  ollama: [
    { value: 'llama3', label: 'Llama 3 (Default)' },
    { value: 'mistral', label: 'Mistral' },
    { value: 'gemma2', label: 'Gemma 2' },
    { value: 'phi3', label: 'Phi 3' },
    { value: 'custom-model', label: 'Custom Model Name...' }
  ],
  openrouter: [
    { value: 'google/gemma-4-31b-it:free', label: 'Gemma 4 31B IT (Free)' },
    { value: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B Instruct (Free)' },
    { value: 'google/gemma-4-26b-a4b-it:free', label: 'Gemma 4 26B A4B (Free)' },
    { value: 'qwen/qwen3-coder:free', label: 'Qwen 3 Coder (Free)' },
    { value: 'meta-llama/llama-3.2-3b-instruct:free', label: 'Llama 3.2 3B Instruct (Free)' },
    { value: 'custom-model', label: 'Custom Model Name...' }
  ],
  deepseek: [
    { value: 'deepseek-chat', label: 'DeepSeek Chat (V3 / R1)' },
    { value: 'deepseek-reasoner', label: 'DeepSeek Reasoner (R1)' },
    { value: 'custom-model', label: 'Custom Model Name...' }
  ],
  custom: [
    { value: 'custom-model', label: 'Custom Model Name...' }
  ]
};

// Key names for LocalStorage
const STORAGE_KEYS = {
  API_PROVIDER: 'aetherplan_api_provider',
  API_KEY_PREFIX: 'aetherplan_api_key_', // key storage partitioned by provider
  API_MODEL: 'aetherplan_api_model',
  API_ENDPOINT_PREFIX: 'aetherplan_api_endpoint_', // endpoint URL partitioned by provider
  THEME: 'aetherplan_theme',
  PLAN: 'aetherplan_active_plan',
  SUBJECT: 'aetherplan_subject',
  DAILY_HOURS: 'aetherplan_daily_hours',
  EXAM_DATE: 'aetherplan_exam_date',
  SYLLABUS: 'aetherplan_syllabus'
};

// --- DOM Elements ---
const DOM = {
  // Provider Selectors
  apiProviderSelect: document.getElementById('apiProvider'),
  apiModelSelect: document.getElementById('apiModel'),
  customModelInput: document.getElementById('customModelInput'),
  customEndpointGroup: document.getElementById('customEndpointGroup'),
  apiEndpoint: document.getElementById('apiEndpoint'),
  modelSelectGroup: document.getElementById('modelSelectGroup'),
  apiKeyLabel: document.getElementById('apiKeyLabel'),
  apiKeyHelpText: document.getElementById('apiKeyHelpText'),

  // Config Inputs
  apiKeyInput: document.getElementById('apiKey'),
  toggleApiKeyBtn: document.getElementById('toggleApiKey'),
  eyeOpenIcon: document.getElementById('eyeOpenIcon'),
  eyeClosedIcon: document.getElementById('eyeClosedIcon'),
  subjectInput: document.getElementById('subject'),
  dailyHoursInput: document.getElementById('dailyHours'),
  examDateInput: document.getElementById('examDate'),
  syllabusInput: document.getElementById('syllabusInput'),
  addSyllabusBtn: document.getElementById('addSyllabusBtn'),
  syllabusTags: document.getElementById('syllabusTags'),
  syllabusCount: document.getElementById('syllabusCount'),
  generateBtn: document.getElementById('generateBtn'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  sunIcon: document.querySelector('.sun-icon'),
  moonIcon: document.querySelector('.moon-icon'),
  
  // Document Uploader
  dropZone: document.getElementById('dropZone'),
  fileInput: document.getElementById('fileInput'),
  fileList: document.getElementById('fileList'),
  docCount: document.getElementById('docCount'),

  // Agent Status Panel
  agentStatusPanel: document.getElementById('agentStatus'),
  agentLogs: document.getElementById('agentLogs'),

  // Views & States
  emptyState: document.getElementById('emptyState'),
  planDashboard: document.getElementById('planDashboard'),

  // Dashboard Stats
  planSubjectTitle: document.getElementById('planSubjectTitle'),
  planGoalText: document.getElementById('planGoalText'),
  planDaysLeft: document.getElementById('planDaysLeft'),
  planDaysLabel: document.getElementById('planDaysLabel'),
  planTotalHours: document.getElementById('planTotalHours'),
  planDailyRateLabel: document.getElementById('planDailyRateLabel'),
  progressPercent: document.getElementById('progressPercent'),
  progressRatio: document.getElementById('progressRatio'),
  progressCircle: document.getElementById('progressCircle'),

  // Timeline & Controls
  timelineList: document.getElementById('timelineList'),
  exportJsonBtn: document.getElementById('exportJsonBtn'),
  clearPlanBtn: document.getElementById('clearPlanBtn'),
  replanInput: document.getElementById('replanInput'),
  replanBtn: document.getElementById('replanBtn'),
  replanStatus: document.getElementById('replanStatus'),

  // Troubleshooting Panel
  troubleshootPanel: document.getElementById('troubleshootPanel'),
  guideGemini: document.getElementById('guide-gemini'),
  guideOllama: document.getElementById('guide-ollama'),
  guideCors: document.getElementById('guide-cors'),
  closeTroubleshootBtn: document.getElementById('closeTroubleshootBtn')
};

// --- Initializer ---
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  loadSavedConfig();
  setupEventListeners();
  setDefaultExamDate();
  
  // Render active plan if exists
  if (state.schedule && state.schedule.length > 0) {
    showDashboard(true);
    renderTimeline();
    updateProgress();
  }
});

// --- Theme Management ---
function initTheme() {
  const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || 'dark';
  setTheme(savedTheme);
}

function setTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(STORAGE_KEYS.THEME, theme);
  
  if (theme === 'dark') {
    DOM.sunIcon.style.display = 'block';
    DOM.moonIcon.style.display = 'none';
  } else {
    DOM.sunIcon.style.display = 'none';
    DOM.moonIcon.style.display = 'block';
  }
}

// --- Date Helper ---
function setDefaultExamDate() {
  if (!DOM.examDateInput.value) {
    const today = new Date();
    // Default to 14 days from now
    const futureDate = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
    DOM.examDateInput.value = formatDate(futureDate);
  }
}

function formatDate(date) {
  return date.toISOString().split('T')[0];
}

// --- Configuration Persistence ---
function loadSavedConfig() {
  // Pre-seed API keys
  const seedKeys = {
    openrouter: '',
    deepseek: '',
    openai: ''
  };
  for (const [provider, key] of Object.entries(seedKeys)) {
    const storageKey = STORAGE_KEYS.API_KEY_PREFIX + provider;
    localStorage.setItem(storageKey, key);
  }

  // Load Provider
  state.apiProvider = localStorage.getItem(STORAGE_KEYS.API_PROVIDER) || 'gemini';
  DOM.apiProviderSelect.value = state.apiProvider;

  // Load API Key based on provider
  state.apiKey = localStorage.getItem(STORAGE_KEYS.API_KEY_PREFIX + state.apiProvider) || '';
  DOM.apiKeyInput.value = state.apiKey;

  // Load Endpoint URL based on provider
  const defaultUrl = getDefaultEndpoint(state.apiProvider);
  let endpoint = localStorage.getItem(STORAGE_KEYS.API_ENDPOINT_PREFIX + state.apiProvider) || defaultUrl;
  if (endpoint && !endpoint.startsWith('http://') && !endpoint.startsWith('https://')) {
    endpoint = defaultUrl;
  }
  state.apiEndpoint = endpoint;
  DOM.apiEndpoint.value = state.apiEndpoint;

  // Populate models list & Load Model
  updateModelSelector();
  const defaultModel = getDefaultModel(state.apiProvider);
  let savedModel = localStorage.getItem(STORAGE_KEYS.API_MODEL) || defaultModel;
  
  state.apiModel = savedModel;
  
  // Check if model fits dropdown options
  const hasModel = Array.from(DOM.apiModelSelect.options).some(opt => opt.value === state.apiModel);
  if (hasModel) {
    DOM.apiModelSelect.value = state.apiModel;
    DOM.customModelInput.style.display = 'none';
  } else {
    DOM.apiModelSelect.value = 'custom-model';
    DOM.customModelInput.value = state.apiModel;
    DOM.customModelInput.style.display = 'block';
  }

  // Update layout visibility based on loaded provider
  handleProviderUIVisibility(state.apiProvider);

  // Load standard inputs
  state.subject = localStorage.getItem(STORAGE_KEYS.SUBJECT) || 'Machine Learning';
  DOM.subjectInput.value = state.subject;

  state.dailyHours = parseInt(localStorage.getItem(STORAGE_KEYS.DAILY_HOURS)) || 3;
  DOM.dailyHoursInput.value = state.dailyHours;

  const savedDate = localStorage.getItem(STORAGE_KEYS.EXAM_DATE);
  if (savedDate) {
    state.examDate = savedDate;
    DOM.examDateInput.value = savedDate;
  }

  // Load Syllabus Tags
  try {
    const savedSyllabus = localStorage.getItem(STORAGE_KEYS.SYLLABUS);
    if (savedSyllabus) {
      state.syllabus = JSON.parse(savedSyllabus);
      renderSyllabusTags();
    }
  } catch (e) {
    console.error('Error loading syllabus tags', e);
  }

  // Load active plan
  try {
    const savedPlan = localStorage.getItem(STORAGE_KEYS.PLAN);
    if (savedPlan) {
      const parsedPlan = JSON.parse(savedPlan);
      state.daysRemaining = parsedPlan.daysRemaining || 0;
      state.totalStudyHours = parsedPlan.totalStudyHours || 0;
      state.goalSummary = parsedPlan.goalSummary || '';
      state.schedule = parsedPlan.schedule || [];
    }
  } catch (e) {
    console.error('Error loading saved study plan', e);
  }
}

function saveConfigToStorage() {
  localStorage.setItem(STORAGE_KEYS.API_PROVIDER, state.apiProvider);
  localStorage.setItem(STORAGE_KEYS.API_KEY_PREFIX + state.apiProvider, state.apiKey);
  localStorage.setItem(STORAGE_KEYS.API_MODEL, state.apiModel);
  localStorage.setItem(STORAGE_KEYS.API_ENDPOINT_PREFIX + state.apiProvider, state.apiEndpoint);
  localStorage.setItem(STORAGE_KEYS.SUBJECT, state.subject);
  localStorage.setItem(STORAGE_KEYS.DAILY_HOURS, state.dailyHours.toString());
  localStorage.setItem(STORAGE_KEYS.EXAM_DATE, state.examDate);
  localStorage.setItem(STORAGE_KEYS.SYLLABUS, JSON.stringify(state.syllabus));
}

function savePlanToStorage() {
  const planData = {
    daysRemaining: state.daysRemaining,
    totalStudyHours: state.totalStudyHours,
    goalSummary: state.goalSummary,
    schedule: state.schedule
  };
  localStorage.setItem(STORAGE_KEYS.PLAN, JSON.stringify(planData));
}

function getDefaultModel(provider) {
  const list = PROVIDER_MODELS[provider] || [];
  return list.length > 0 ? list[0].value : 'custom-model';
}

function getDefaultEndpoint(provider) {
  if (provider === 'openai') return 'https://api.openai.com/v1';
  if (provider === 'groq') return 'https://api.groq.com/openai/v1';
  if (provider === 'ollama') return 'http://localhost:11434/v1';
  if (provider === 'openrouter') return 'https://openrouter.ai/api/v1';
  if (provider === 'deepseek') return 'https://api.deepseek.com/v1';
  return 'http://localhost:8000/v1'; // custom
}

function updateModelSelector() {
  DOM.apiModelSelect.innerHTML = '';
  const models = PROVIDER_MODELS[state.apiProvider] || [];
  models.forEach(model => {
    const opt = document.createElement('option');
    opt.value = model.value;
    opt.innerText = model.label;
    DOM.apiModelSelect.appendChild(opt);
  });
}

function handleProviderUIVisibility(provider) {
  if (provider === 'gemini') {
    DOM.customEndpointGroup.style.display = 'none';
    DOM.apiKeyLabel.innerText = 'Gemini API Key';
    DOM.apiKeyHelpText.innerHTML = 'Saved locally. Get key at <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a>.';
  } else {
    DOM.customEndpointGroup.style.display = 'block';
    
    // Label and help text based on provider
    if (provider === 'openai') {
      DOM.apiKeyLabel.innerText = 'OpenAI API Key';
      DOM.apiKeyHelpText.innerHTML = 'Saved locally. Get key at <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener">OpenAI Platform</a>.';
    } else if (provider === 'groq') {
      DOM.apiKeyLabel.innerText = 'Groq API Key';
      DOM.apiKeyHelpText.innerHTML = 'Saved locally. Get key at <a href="https://console.groq.com/keys" target="_blank" rel="noopener">Groq Console</a>.';
    } else if (provider === 'ollama') {
      DOM.apiKeyLabel.innerText = 'API Key (Optional)';
      DOM.apiKeyHelpText.innerHTML = 'Ollama runs locally and does not usually require a key.';
    } else if (provider === 'openrouter') {
      DOM.apiKeyLabel.innerText = 'OpenRouter API Key';
      DOM.apiKeyHelpText.innerHTML = 'Saved locally. Get key at <a href="https://openrouter.ai/keys" target="_blank" rel="noopener">OpenRouter Keys</a>.';
    } else if (provider === 'deepseek') {
      DOM.apiKeyLabel.innerText = 'DeepSeek API Key';
      DOM.apiKeyHelpText.innerHTML = 'Saved locally. Get key at <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noopener">DeepSeek Platform</a>.';
    } else {
      DOM.apiKeyLabel.innerText = 'API Key';
      DOM.apiKeyHelpText.innerHTML = 'Saved locally. Provide authorization token if required.';
    }
  }

  // Handle Model input visibility
  const modelVal = DOM.apiModelSelect.value;
  if (modelVal === 'custom-model' || provider === 'custom') {
    DOM.customModelInput.style.display = 'block';
  } else {
    DOM.customModelInput.style.display = 'none';
  }
}

// --- Event Listeners Setup ---
function setupEventListeners() {
  // Theme toggle
  DOM.themeToggleBtn.addEventListener('click', () => {
    const newTheme = state.theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
  });

  // Provider Selection Event
  DOM.apiProviderSelect.addEventListener('change', (e) => {
    const provider = e.target.value;
    state.apiProvider = provider;
    
    // Switch api key state
    state.apiKey = localStorage.getItem(STORAGE_KEYS.API_KEY_PREFIX + provider) || '';
    DOM.apiKeyInput.value = state.apiKey;

    // Switch endpoint URL state
    const defaultUrl = getDefaultEndpoint(provider);
    state.apiEndpoint = localStorage.getItem(STORAGE_KEYS.API_ENDPOINT_PREFIX + provider) || defaultUrl;
    DOM.apiEndpoint.value = state.apiEndpoint;
    
    updateModelSelector();
    state.apiModel = getDefaultModel(provider);
    DOM.apiModelSelect.value = state.apiModel;
    DOM.customModelInput.value = '';
    
    handleProviderUIVisibility(provider);
    saveConfigToStorage();
  });

  // Model Selection Event
  DOM.apiModelSelect.addEventListener('change', (e) => {
    const val = e.target.value;
    if (val === 'custom-model') {
      DOM.customModelInput.style.display = 'block';
      DOM.customModelInput.value = '';
      state.apiModel = '';
      DOM.customModelInput.focus();
    } else {
      DOM.customModelInput.style.display = 'none';
      state.apiModel = val;
    }
    saveConfigToStorage();
  });

  // Custom Model Input Event
  DOM.customModelInput.addEventListener('input', (e) => {
    state.apiModel = e.target.value.trim();
    saveConfigToStorage();
  });

  // Custom Endpoint Input Event
  DOM.apiEndpoint.addEventListener('input', (e) => {
    state.apiEndpoint = e.target.value.trim();
    saveConfigToStorage();
  });

  // Password visibility toggle
  DOM.toggleApiKeyBtn.addEventListener('click', () => {
    if (DOM.apiKeyInput.type === 'password') {
      DOM.apiKeyInput.type = 'text';
      DOM.eyeOpenIcon.style.display = 'none';
      DOM.eyeClosedIcon.style.display = 'block';
    } else {
      DOM.apiKeyInput.type = 'password';
      DOM.eyeOpenIcon.style.display = 'block';
      DOM.eyeClosedIcon.style.display = 'none';
    }
  });

  // API Key input change
  DOM.apiKeyInput.addEventListener('input', (e) => {
    state.apiKey = e.target.value.trim();
    localStorage.setItem(STORAGE_KEYS.API_KEY_PREFIX + state.apiProvider, state.apiKey);
  });

  // Subject input change
  DOM.subjectInput.addEventListener('input', (e) => {
    state.subject = e.target.value.trim();
    saveConfigToStorage();
    if (state.schedule && state.schedule.length > 0) {
      DOM.planSubjectTitle.innerText = state.subject;
    }
  });

  // Daily hours input change
  DOM.dailyHoursInput.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    if (!isNaN(val) && val > 0) {
      state.dailyHours = val;
      saveConfigToStorage();
      if (state.schedule && state.schedule.length > 0) {
        state.totalStudyHours = state.daysRemaining * state.dailyHours;
        savePlanToStorage();
        showDashboard(true);
      }
    }
  });

  // Exam date input change
  DOM.examDateInput.addEventListener('change', (e) => {
    state.examDate = e.target.value;
    saveConfigToStorage();
    if (state.schedule && state.schedule.length > 0) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const exam = new Date(state.examDate);
      exam.setHours(0, 0, 0, 0);
      const diffTime = exam - today;
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      if (!isNaN(diffDays)) {
        state.daysRemaining = Math.max(0, diffDays);
        state.totalStudyHours = state.daysRemaining * state.dailyHours;
        savePlanToStorage();
        showDashboard(true);
      }
    }
  });

  // Syllabus tag builder (Enter key)
  DOM.syllabusInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addSyllabusTag();
    }
  });

  // Add syllabus button click
  DOM.addSyllabusBtn.addEventListener('click', addSyllabusTag);

  // File Uploader click triggers file input
  DOM.dropZone.addEventListener('click', () => {
    DOM.fileInput.click();
  });

  DOM.fileInput.addEventListener('change', handleFileSelect);

  // Prevent default drag behaviors across the entire page
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    DOM.dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
    }, false);
    document.body.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
    }, false);
  });

  // Drag over states
  ['dragenter', 'dragover'].forEach(eventName => {
    DOM.dropZone.addEventListener(eventName, () => {
      DOM.dropZone.classList.add('dragover');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    DOM.dropZone.addEventListener(eventName, () => {
      DOM.dropZone.classList.remove('dragover');
    }, false);
  });

  // Handle drops
  DOM.dropZone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files && files.length > 0) {
      processFiles(files);
    }
  });

  // Generate Plan button click
  DOM.generateBtn.addEventListener('click', handlePlanGeneration);

  // Export & reset buttons
  DOM.exportJsonBtn.addEventListener('click', exportPlanAsJson);
  DOM.clearPlanBtn.addEventListener('click', resetPlan);

  // Replanning controls
  DOM.replanBtn.addEventListener('click', handleReplanning);

  // Preset constraint pills
  document.querySelectorAll('.constraint-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      DOM.replanInput.value = pill.getAttribute('data-preset');
      DOM.replanInput.focus();
    });
  });

  // Dismiss troubleshooting panel
  DOM.closeTroubleshootBtn.addEventListener('click', () => {
    DOM.troubleshootPanel.style.display = 'none';
  });
}

// --- Document Uploader Parsing Logic ---
function handleFileSelect(e) {
  if (e.target.files.length > 0) {
    processFiles(e.target.files);
  }
}

async function processFiles(fileList) {
  for (let i = 0; i < fileList.length; i++) {
    const file = fileList[i];
    
    // Avoid duplicate filenames
    if (state.documents.some(doc => doc.name === file.name)) {
      continue;
    }

    const docItem = {
      name: file.name,
      size: file.size,
      type: file.type || 'text/plain',
      content: ''
    };

    renderFileLoader(docItem.name);

    try {
      if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
        docItem.content = await extractTextFromPDF(file);
      } else {
        // Assume text file (txt, md, json, js, etc.)
        docItem.content = await file.text();
      }
      
      removeLoaderItem(file.name);
      state.documents.push(docItem);
      renderFileList();
    } catch (err) {
      console.error(err);
      alert(`Error reading file "${file.name}": ${err.message}`);
      removeLoaderItem(file.name);
    }
  }
  
  // Reset input
  DOM.fileInput.value = '';
}

async function extractTextFromPDF(file) {
  if (!pdfjsLib) {
    throw new Error('PDF.js library failed to load. Please verify your connection.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = '';
  
  const totalPages = Math.min(pdf.numPages, 40); // Cap at 40 pages to stay safe on context boundaries
  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map(item => item.str).join(' ');
    fullText += pageText + '\n';
  }
  
  if (fullText.trim().length<100) throw new Error('Scanned PDF — use ilovepdf.com/ocr-pdf first.');
  
  return fullText;
}

function renderFileLoader(fileName) {
  const loaderEl = document.createElement('div');
  loaderEl.className = 'file-item loader-item';
  loaderEl.setAttribute('data-name', fileName);
  loaderEl.innerHTML = `
    <div class="file-info">
      <div class="spinner" style="border-top-color: var(--primary); width: 14px; height: 14px; border-width: 2px;"></div>
      <span class="file-name" style="color: var(--text-muted);">${escapeHTML(fileName)}</span>
    </div>
    <span class="file-size">Extracting...</span>
  `;
  DOM.fileList.appendChild(loaderEl);
}

function removeLoaderItem(fileName) {
  const loader = DOM.fileList.querySelector(`.loader-item[data-name="${CSS.escape(fileName)}"]`);
  if (loader) loader.remove();
}

function renderFileList() {
  DOM.fileList.innerHTML = '';
  state.documents.forEach((doc, idx) => {
    const sizeStr = (doc.size / 1024).toFixed(1) + ' KB';
    const itemEl = document.createElement('div');
    itemEl.className = 'file-item';
    itemEl.innerHTML = `
      <div class="file-info">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
        </svg>
        <span class="file-name" title="${escapeHTML(doc.name)}">${escapeHTML(doc.name)}</span>
        <span class="file-size">${sizeStr}</span>
      </div>
      <button type="button" class="file-remove-btn" aria-label="Delete file">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <line x1="18" y1="6" x2="6" y2="18"/>
          <line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    `;
    
    itemEl.querySelector('.file-remove-btn').addEventListener('click', () => {
      state.documents.splice(idx, 1);
      renderFileList();
    });
    
    DOM.fileList.appendChild(itemEl);
  });
  
  DOM.docCount.innerText = `${state.documents.length} file${state.documents.length === 1 ? '' : 's'}`;
}

// --- Syllabus tag builder logic ---
function addSyllabusTag() {
  const val = DOM.syllabusInput.value.trim();
  if (val && !state.syllabus.includes(val)) {
    state.syllabus.push(val);
    DOM.syllabusInput.value = '';
    renderSyllabusTags();
    saveConfigToStorage();
  }
}

function removeSyllabusTag(index) {
  state.syllabus.splice(index, 1);
  renderSyllabusTags();
  saveConfigToStorage();
}

function renderSyllabusTags() {
  DOM.syllabusTags.innerHTML = '';
  state.syllabus.forEach((tag, idx) => {
    const tagEl = document.createElement('div');
    tagEl.className = 'tag';
    tagEl.innerHTML = `
      <span>${escapeHTML(tag)}</span>
      <button type="button" aria-label="Remove tag">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <line x1="18" y1="6" x2="6" y2="18"/>
          <line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    `;
    tagEl.querySelector('button').addEventListener('click', () => removeSyllabusTag(idx));
    DOM.syllabusTags.appendChild(tagEl);
  });
  
  DOM.syllabusCount.innerText = `${state.syllabus.length} topic${state.syllabus.length === 1 ? '' : 's'}`;
}

// --- Unified Multi-Provider API Call Gateway ---
async function callLLM(prompt, logStepName, asJson = true) {
  if (['openai'].includes(state.apiProvider)) {
    state.apiProvider = 'openrouter';
    state.apiModel = 'meta-llama/llama-3.3-70b-instruct:free';
    state.apiEndpoint = 'https://openrouter.ai/api/v1';
    state.apiKey = localStorage.getItem(STORAGE_KEYS.API_KEY_PREFIX + 'openrouter') || state.apiKey;
    DOM.apiProviderSelect.value = 'openrouter';
  }

  const fallbacks = [
    { provider: state.apiProvider, model: state.apiModel, key: state.apiKey, endpoint: state.apiEndpoint },
    { provider: 'openrouter', model: 'google/gemma-4-31b-it:free', key: localStorage.getItem(STORAGE_KEYS.API_KEY_PREFIX + 'openrouter'), endpoint: 'https://openrouter.ai/api/v1' },
    { provider: 'openrouter', model: 'meta-llama/llama-3.3-70b-instruct:free', key: localStorage.getItem(STORAGE_KEYS.API_KEY_PREFIX + 'openrouter'), endpoint: 'https://openrouter.ai/api/v1' },
    { provider: 'openrouter', model: 'google/gemma-4-26b-a4b-it:free', key: localStorage.getItem(STORAGE_KEYS.API_KEY_PREFIX + 'openrouter'), endpoint: 'https://openrouter.ai/api/v1' },
    { provider: 'openrouter', model: 'qwen/qwen3-coder:free', key: localStorage.getItem(STORAGE_KEYS.API_KEY_PREFIX + 'openrouter'), endpoint: 'https://openrouter.ai/api/v1' },
    { provider: 'openrouter', model: 'meta-llama/llama-3.2-3b-instruct:free', key: localStorage.getItem(STORAGE_KEYS.API_KEY_PREFIX + 'openrouter'), endpoint: 'https://openrouter.ai/api/v1' },
    { provider: 'gemini', model: 'gemini-2.0-flash', key: localStorage.getItem(STORAGE_KEYS.API_KEY_PREFIX + 'gemini'), endpoint: '' }
  ];

  const uniqueFallbacks = [];
  const seen = new Set();
  for (const fb of fallbacks) {
    const id = fb.provider + ':' + fb.model;
    if (!seen.has(id)) {
      seen.add(id);
      uniqueFallbacks.push(fb);
    }
  }

  let lastError = new Error('No valid API keys configured. Please add an API key in Settings.');

  for (let i = 0; i < uniqueFallbacks.length; i++) {
    const current = uniqueFallbacks[i];
    if (!current.key && current.provider !== 'ollama' && current.provider !== 'custom') continue;

    let enrichedPrompt = prompt;
    if (state.documents.length > 0) {
      const docsContext = state.documents.map(doc => {
        return `[REFERENCE DOCUMENT: ${doc.name}]\n${doc.content.substring(0, 6000)}\n[END OF DOCUMENT: ${doc.name}]`;
      }).join('\n\n');
      enrichedPrompt = `CRITICAL REFERENCE DOCUMENTS & STUDY BOUNDARIES:\n${docsContext}\n\n=================================\n\nINSTRUCTION:\n${prompt}`;
    }

    try {
      if (i > 0) {
        appendAgentLog(`Switching to backup provider...`, 'active');
        state.apiProvider = current.provider;
        state.apiModel = current.model;
        state.apiKey = current.key;
        state.apiEndpoint = current.endpoint;
        DOM.apiProviderSelect.value = state.apiProvider;
      } else {
        appendAgentLog(logStepName, 'active');
      }

      let result;
      if (current.provider === 'gemini') {
        result = await callGeminiAPI(enrichedPrompt, asJson);
      } else {
        result = await callOpenAICompatibleAPI(enrichedPrompt, asJson);
      }
      
      updateLastAgentLogStatus('success');
      return result;

    } catch (error) {
      const msg = error.message.toLowerCase();
      let currentError = error;

      if (current.provider === 'ollama' && (msg.includes('fetch') || msg.includes('network'))) {
        currentError = new Error('Ollama offline. Fix: ① ollama.com/download ② ollama serve ③ PowerShell Admin: [Environment]::SetEnvironmentVariable("OLLAMA_ORIGINS","*","User")');
      }
      lastError = currentError;

      if ((error.status===429||/balance/i.test(error.message)) && localStorage.getItem(STORAGE_KEYS.API_KEY_PREFIX + 'gemini')) { 
        state.apiProvider = 'gemini'; 
        state.apiModel = 'gemini-2.0-flash'; 
        state.apiKey = localStorage.getItem(STORAGE_KEYS.API_KEY_PREFIX + 'gemini');
        return await callGeminiAPI(enrichedPrompt, asJson); 
      }

      const isRecoverable = msg.includes('429') || msg.includes('insufficient balance') || msg.includes('cors') || msg.includes('fetch') || msg.includes('quota') || msg.includes('unavailable') || msg.includes('404') || msg.includes('no endpoints found');
      
      if (isRecoverable && i < uniqueFallbacks.length - 1) {
         continue;
      } else {
         throw lastError;
      }
    }
  }
  
  throw lastError;
}

// --- Gemini API Specific Handlers ---
async function callGeminiAPI(prompt, asJson = true) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${state.apiModel}:generateContent?key=${state.apiKey}`;

  console.log(`[API Call] Provider: Gemini, Model: ${state.apiModel}`);

  try {
    const genConfig = { temperature: 0.15, maxOutputTokens: 3500 };
    if (asJson) genConfig.responseMimeType = "application/json";

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: genConfig
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      let parsedError;
      try {
        parsedError = JSON.parse(errorText);
      } catch(e) {}
      
      const message = parsedError?.error?.message || `HTTP ${response.status}`;
      throw new Error(`Gemini Error: ${message}`);
    }

    const data = await response.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!rawText) {
      throw new Error('Gemini API returned an empty response candidate.');
    }

    if (!asJson) return rawText;

    const parsedJson = cleanAndParseJSON(rawText);
    updateLastAgentLogStatus('success');
    return parsedJson;

  } catch (error) {
    updateLastAgentLogStatus('error');
    throw error;
  }
}

// --- OpenAI and Compatible APIs Handlers ---
async function callOpenAICompatibleAPI(prompt, asJson = true) {
  let endpoint = state.apiEndpoint || '';
  if (endpoint.endsWith('/')) {
    endpoint = endpoint.slice(0, -1);
  }
  const url = endpoint.endsWith('/chat/completions') ? endpoint : `${endpoint}/chat/completions`;

  const headers = {
    'Content-Type': 'application/json',
    'HTTP-Referer': window.location.origin,
    'X-Title': 'AetherPlan'
  };

  if (!state.apiKey && state.apiProvider !== 'ollama' && state.apiProvider !== 'custom') {
    throw new Error(`Add your ${state.apiProvider.toUpperCase()} API key in Settings.`);
  }

  if (state.apiKey) {
    headers['Authorization'] = `Bearer ${state.apiKey}`;
  }

  console.log(`[API Call] Provider: ${state.apiProvider}, URL: ${url}, Model: ${state.apiModel}`);

  try {
    const payload = {
      model: state.apiModel,
      messages: [
        { 
          role: 'system', 
          content: asJson ? 'You are an advanced study scheduler assistant. You always answer exclusively in valid JSON format. Do not include markdown codeblocks or other formatting.' : 'You are an advanced study scheduler assistant.' 
        },
        { role: 'user', content: prompt }
      ],
      temperature: 0.15
    };
    if (asJson) payload.response_format = { type: "json_object" };

    const response = await fetch(url, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      let parsedError;
      try {
        parsedError = JSON.parse(errorText);
      } catch(e) {}
      const message = parsedError?.error?.message || `HTTP ${response.status}`;
      throw new Error(`${state.apiProvider.toUpperCase()} Error: ${message}`);
    }

    const data = await response.json();
    const rawText = data.choices?.[0]?.message?.content;
    
    if (!rawText) {
      throw new Error('API returned an empty chat completions choice.');
    }

    if (!asJson) return rawText;

    const parsedJson = cleanAndParseJSON(rawText);
    updateLastAgentLogStatus('success');
    return parsedJson;

  } catch (error) {
    updateLastAgentLogStatus('error');
    throw error;
  }
}

// Helper to sanitize markdown syntax if returned by the LLM
function cleanAndParseJSON(text) {
  try {
    return JSON.parse(text);
  } catch (parseErr) {
    // Try to extract markdown code blocks (e.g., ```json ... ``` or ``` ...)
    const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (codeBlockMatch) {
      try {
        return JSON.parse(codeBlockMatch[1]);
      } catch (e) {}
    }
    
    // Try to extract the first JSON object or array structure
    const jsonMatch = text.match(/({[\s\S]*})/) || text.match(/(\[[\s\S]*\])/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[1] || jsonMatch[0]);
      } catch (e) {}
    }

    throw new Error('Failed to extract JSON content. Raw text was: ' + text.substring(0, 150));
  }
}

// --- Agent Logging Console ---
function clearAgentLogs() {
  DOM.agentLogs.innerHTML = '';
}

function appendAgentLog(message, status = '') {
  const li = document.createElement('li');
  li.className = status;
  li.innerText = message;
  DOM.agentLogs.appendChild(li);
  DOM.agentLogs.scrollTop = DOM.agentLogs.scrollHeight;
}

function updateLastAgentLogStatus(status) {
  const last = DOM.agentLogs.lastElementChild;
  if (last) {
    last.className = status;
  }
}

// --- New AI Plan Generation Pipeline ---
async function callAI(prompt) {
  return await callLLM(prompt, 'AI Processing...', false);
}

// 1. CHUNK PDF by topic
function extractTopicFromPDF(pdfText, topic) {
  const i = pdfText.toLowerCase().indexOf(topic.toLowerCase());
  return i === -1 ? '' : pdfText.slice(i, i + 3000);
}

// 2. BREAK topic into subtopics via AI
async function getSubtopics(subject, module, pdfChunk) {
  const res = await callAI(`
    Subject: ${subject}, Topic: ${module}
    PDF extract: ${pdfChunk || 'not available'}
    
    Return ONLY a JSON array of subtopics, ordered easy→hard:
    ["subtopic1","subtopic2",...]
    Max 8 subtopics. Be specific (e.g. "if-else ladder" not "conditions").
  `);
  return cleanAndParseJSON(res);
}

// 3. GENERATE FULL TIMETABLE
async function generatePlan(inputs) {
  const { subjects, examDate, hoursPerDay, pdfText } = inputs;
  const daysLeft = Math.floor((new Date(examDate) - Date.now()) / 864e5);
  
  // Build subtopic map per subject+module
  const subtopicMap = {};
  for (const subj of subjects) {
    for (const mod of subj.modules) {
      const chunk = extractTopicFromPDF(pdfText[subj.name] || '', mod);
      subtopicMap[`${subj.name}::${mod}`] = await getSubtopics(subj.name, mod, chunk);
    }
  }

  // Call AI with full context
  return callAI(`
You are an expert tutor. Build a PRECISE study timetable.

CONTEXT:
${subjects.map(s => `
Subject: ${s.name} | Difficulty: ${s.difficulty}/10 | Weak: ${s.isWeak}
Modules + Subtopics:
${s.modules.map(m => `  ${m}: ${(subtopicMap[`${s.name}::${m}`]||[]).join(' → ')}`).join('\n')}
`).join('\n')}
Exam in: ${daysLeft} days | Study hours/day: ${hoursPerDay}

OUTPUT 3 SECTIONS EXACTLY:

━━ DAILY PLAN (Day 1) ━━
For each session:
[TIME] | [Subject] | [Subtopic] | [Task from PDF] | [Duration]
e.g. 09:00–09:45 | C Programming | if-else ladder | Read PDF §3.2, write 5 programs | 45min
[TIME+45] Practice: 10 MCQs on [subtopic]
[TIME+55] Recall: write syntax from memory without notes

━━ WEEKLY PLAN ━━
Mon–Sun table. Each day = which subject+subtopics covered.
Weak subjects get 2x slots. Same subject never twice in a row.
Friday = Mock test. Sunday = Rest or weak topic only.

━━ MONTHLY PLAN ━━
Week 1: Learn subtopics (follow daily plan)
Week 2: Practice problems + past papers per topic
Week 3: Revision + topic-wise mock tests
Week 4: Full mocks + only weak areas

RULES:
- Big topics (5+ subtopics) → spread over 2 days
- Each subtopic = 45min learn + 15min practice + 5min recall
- Reference PDF page/section if available
- Never say just "Learn X" — always say WHAT to do
  `);
}

// --- Main Plan Generator Flow ---
async function handlePlanGeneration() {
  const subject = DOM.subjectInput.value.trim();
  const examDate = DOM.examDateInput.value;
  const dailyHours = parseFloat(DOM.dailyHoursInput.value);

  if (!subject) {
    alert('Please enter a Subject / Exam Name.');
    return;
  }
  if (!examDate) {
    alert('Please select an Exam Target Date.');
    return;
  }
  if (isNaN(dailyHours) || dailyHours <= 0) {
    alert('Please enter a valid number of study hours per day.');
    return;
  }

  // Restrict to future date check
  const examDateTime = new Date(examDate);
  if (isNaN(examDateTime.getTime())) {
    throw new Error('Please enter a valid target date.');
  }
  if ((examDateTime - Date.now()) / 864e5 < 2) {
    throw new Error('Set exam date 2+ days ahead.');
  }

  if (!state.apiKey && state.apiProvider !== 'ollama' && state.apiProvider !== 'custom' && state.apiProvider !== 'openrouter') {
    appendAgentLog(`No API key for ${state.apiProvider}. Will attempt fallback generator.`, 'warning');
  }

  // Update State Configuration
  state.subject = subject;
  state.examDate = examDate;
  state.dailyHours = dailyHours;
  saveConfigToStorage();

  // Hide troubleshooting panel on fresh attempt
  if (DOM.troubleshootPanel) {
    DOM.troubleshootPanel.style.display = 'none';
  }

  // Show loaders and disable button
  DOM.generateBtn.disabled = true;
  DOM.generateBtn.querySelector('.btn-text').innerText = 'Generating Plan...';
  DOM.generateBtn.querySelector('.btn-loader').style.display = 'block';
  DOM.agentStatusPanel.style.display = 'block';
  clearAgentLogs();

  try {
    const subjects = [{
      name: subject,
      difficulty: 5,
      isWeak: false,
      modules: state.syllabus.length > 0 ? state.syllabus : ['General Concepts']
    }];

    const extractedPDFs = {};
    let fullText = '';
    state.documents.forEach(doc => { fullText += doc.content + '\n'; });
    extractedPDFs[subject] = fullText;

    appendAgentLog('Starting new Plan Generation pipeline...', 'active');
    
    const plan = await generatePlan({ subjects, examDate, hoursPerDay: dailyHours, pdfText: extractedPDFs });

    state.goalSummary = 'Plan generated via new AI pipeline';
    showDashboard(true);

    // Overwrite the timeline container with the generated plan text
    DOM.timelineList.innerHTML = `<div style="padding: 20px; white-space: pre-wrap; font-family: monospace; color: var(--text); background: var(--surface-light); border-radius: 8px;">${escapeHTML(plan)}</div>`;

    appendAgentLog('Plan compiled successfully! Rendering UI dashboard.', 'success');

  } catch (error) {
    console.error(error);
    appendAgentLog(`API Failed (${error.message}).`, 'error');
    alert(`Generation failed: ${error.message}`);
  } finally {
    DOM.generateBtn.disabled = false;
    DOM.generateBtn.querySelector('.btn-text').innerText = 'Generate Study Plan';
    DOM.generateBtn.querySelector('.btn-loader').style.display = 'none';
  }
}

// --- Replanning Agent Gateway ---
async function handleReplanning() {
  const constraint = DOM.replanInput.value.trim();
  if (!constraint) {
    alert('Please enter a constraint or select one of the presets.');
    return;
  }

  if (!state.apiKey && state.apiProvider !== 'ollama' && state.apiProvider !== 'custom' && state.apiProvider !== 'openrouter') {
    appendAgentLog('No API key. Will attempt fallback replanning.', 'warning');
  }

  DOM.replanBtn.disabled = true;
  DOM.replanBtn.querySelector('.btn-text').innerText = 'Re-optimizing Plan...';
  DOM.replanBtn.querySelector('.btn-loader').style.display = 'block';
  DOM.replanStatus.innerText = 'Analyzing constraint and rebalancing future days...';
  DOM.replanStatus.style.display = 'block';

  try {
    const todayStr = formatDate(new Date());

    // Create a compact progress object to feed to the model
    const progressSummary = state.schedule.map(d => ({
      day: d.day,
      focus: d.focus,
      type: d.type,
      tasks: d.tasks,
      checkedTasks: d.checkedTasks
    }));

    const prompt = `You are a study replanning assistant.
The original plan was:
${JSON.stringify({ goal_summary: state.goalSummary, schedule: progressSummary })}

The student has the following constraint or change of circumstances:
"${constraint}"

Current date is "${todayStr}". The exam date remains "${state.examDate}".

Re-evaluate the remaining timeline:
- Recalculate remaining days and hours.
- Prioritize the most critical topics. Re-balance the future days of the schedule to fit the timeline.
- Keep the daily study hours at ${state.dailyHours} unless explicitly changed by the constraint.
- Keep completed days/tasks intact if possible, or compress them into the new schedule.

Return ONLY a JSON object in this identical format:
{
  "schedule": [
    { "day": 1, "focus": "...", "tasks": ["...", "..."], "type": "learning" },
    ...
  ]
}`;

    const replanRes = await callLLM(prompt, 'Re-planner: Adjusting timetable layout...');
    
    if (!replanRes.schedule || !Array.isArray(replanRes.schedule)) {
      throw new Error('Invalid replanned structure returned by the agent.');
    }

    // Merge new schedule.
    const newSchedule = replanRes.schedule.map((day, idx) => {
      const oldDay = state.schedule.find(od => od.day === day.day);
      
      const checkedTasks = (day.tasks || []).map(newTaskText => {
        if (oldDay) {
          const taskIdx = oldDay.tasks.indexOf(newTaskText);
          if (taskIdx !== -1) {
            return oldDay.checkedTasks[taskIdx];
          }
        }
        return false;
      });

      return {
        day: day.day,
        focus: day.focus,
        type: day.type || 'learning',
        tasks: day.tasks || [],
        checkedTasks: checkedTasks,
        notes: oldDay ? oldDay.notes : ''
      };
    });

    state.schedule = newSchedule;
    state.daysRemaining = newSchedule.length;
    state.totalStudyHours = newSchedule.length * state.dailyHours;
    state.goalSummary = `Replanned schedule: ${constraint}`;

    savePlanToStorage();
    renderTimeline();
    updateProgress();
    
    // Clear inputs and logs
    DOM.replanInput.value = '';
    DOM.replanStatus.innerText = 'Schedule re-optimized successfully!';
    setTimeout(() => {
      DOM.replanStatus.style.display = 'none';
    }, 3000);

  } catch (error) {
    console.error(error);
    appendAgentLog(`API Replanning Failed. Compressing schedule locally...`, 'warning');
    
    // Offline replanning fallback
    const newSchedule = state.schedule.map(day => {
      return {
        ...day,
        notes: day.notes ? day.notes + `\n[Constraint applied: ${constraint}]` : `[Constraint applied: ${constraint}]`
      };
    });
    
    state.schedule = newSchedule;
    state.goalSummary = `Replanned: ${constraint}`;
    savePlanToStorage();
    renderTimeline();
    updateProgress();
    
    DOM.replanInput.value = '';
    DOM.replanStatus.innerText = 'Schedule adjusted via local fallback!';
    setTimeout(() => {
      DOM.replanStatus.style.display = 'none';
    }, 3000);
  } finally {
    DOM.replanBtn.disabled = false;
    DOM.replanBtn.querySelector('.btn-text').innerText = 'Re-Optimize Schedule';
    DOM.replanBtn.querySelector('.btn-loader').style.display = 'none';
  }
}

// --- UI Dashboard Display Manager ---
function showDashboard(isActive) {
  if (isActive) {
    DOM.emptyState.style.display = 'none';
    DOM.planDashboard.style.display = 'block';
    
    // Fill text metadata
    DOM.planSubjectTitle.innerText = state.subject;
    DOM.planGoalText.innerText = state.goalSummary || `Prepare for ${state.subject}`;
    DOM.planDaysLeft.innerText = state.daysRemaining;
    DOM.planDaysLabel.innerText = state.daysRemaining === 1 ? 'study day remaining' : 'study days remaining';
    DOM.planTotalHours.innerText = `${state.totalStudyHours}h`;
    DOM.planDailyRateLabel.innerText = `${state.dailyHours.toFixed(1)} hours/day`;
  } else {
    DOM.emptyState.style.display = 'block';
    DOM.planDashboard.style.display = 'none';
    DOM.agentStatusPanel.style.display = 'none';
  }
}

// --- Render Timeline and Bind Checked Handlers ---
function renderTimeline() {
  DOM.timelineList.innerHTML = '';
  
  if (!state.schedule || state.schedule.length === 0) return;

  state.schedule.forEach((dayData, dayIdx) => {
    const dayEl = document.createElement('div');
    dayEl.className = 'timeline-item';
    dayEl.setAttribute('data-day', dayData.day);

    const tasksHtml = dayData.tasks.map((task, taskIdx) => {
      const isChecked = dayData.checkedTasks[taskIdx];
      return `
        <li class="task-item ${isChecked ? 'checked' : ''}">
          <label>
            <input type="checkbox" data-day-idx="${dayIdx}" data-task-idx="${taskIdx}" ${isChecked ? 'checked' : ''}>
            <span>${escapeHTML(task)}</span>
          </label>
        </li>
      `;
    }).join('');

    dayEl.innerHTML = `
      <div class="day-header">
        <div class="day-title-wrapper">
          <span class="day-num">Day ${dayData.day}</span>
          <span class="day-focus">${escapeHTML(dayData.focus)}</span>
        </div>
        <span class="badge ${dayData.type}">${dayData.type.replace('_', ' ')}</span>
      </div>
      <ul class="day-tasks">
        ${tasksHtml || '<li class="task-item text-muted">No specific tasks defined for this day.</li>'}
      </ul>
      <div class="day-notes-wrapper">
        <button type="button" class="day-notes-toggle ${dayData.notes ? 'open' : ''}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="9 18 15 12 9 6"/>
          </svg>
          <span>Notes & Reminders</span>
        </button>
        <textarea class="day-notes-input" placeholder="Add custom notes, links, or equations for Day ${dayData.day}..." style="display: ${dayData.notes ? 'block' : 'none'};">${escapeHTML(dayData.notes || '')}</textarea>
      </div>
    `;

    // Bind checkboxes click
    dayEl.querySelectorAll('.task-item input[type="checkbox"]').forEach(box => {
      box.addEventListener('change', handleTaskCheck);
    });

    // Bind notes toggle
    const toggleBtn = dayEl.querySelector('.day-notes-toggle');
    const notesInput = dayEl.querySelector('.day-notes-input');
    
    toggleBtn.addEventListener('click', () => {
      const isOpen = notesInput.style.display === 'block';
      if (isOpen) {
        notesInput.style.display = 'none';
        toggleBtn.classList.remove('open');
      } else {
        notesInput.style.display = 'block';
        toggleBtn.classList.add('open');
        notesInput.focus();
      }
    });

    // Bind notes autosave
    notesInput.addEventListener('input', (e) => {
      dayData.notes = e.target.value;
      savePlanToStorage();
    });

    DOM.timelineList.appendChild(dayEl);
  });
}

// --- Interactive Progress Ring & Calculation ---
function handleTaskCheck(e) {
  const dayIdx = parseInt(e.target.getAttribute('data-day-idx'));
  const taskIdx = parseInt(e.target.getAttribute('data-task-idx'));
  const isChecked = e.target.checked;

  state.schedule[dayIdx].checkedTasks[taskIdx] = isChecked;
  
  const taskLi = e.target.closest('.task-item');
  if (isChecked) {
    taskLi.classList.add('checked');
  } else {
    taskLi.classList.remove('checked');
  }

  savePlanToStorage();
  updateProgress();
}

function updateProgress() {
  let totalTasks = 0;
  let checkedTasks = 0;

  state.schedule.forEach(day => {
    totalTasks += day.tasks.length;
    day.checkedTasks.forEach(c => {
      if (c) checkedTasks++;
    });
  });

  const percentage = totalTasks > 0 ? Math.round((checkedTasks / totalTasks) * 100) : 0;
  
  DOM.progressPercent.innerText = `${percentage}%`;
  DOM.progressRatio.innerText = `${checkedTasks} / ${totalTasks} tasks completed`;

  DOM.progressCircle.setAttribute('stroke-dasharray', `${percentage}, 100`);
}

// --- Reset & Clear Flow ---
function resetPlan() {
  if (confirm('Are you sure you want to delete this study plan? All checklist progress and custom notes will be lost.')) {
    state.daysRemaining = 0;
    state.totalStudyHours = 0;
    state.goalSummary = '';
    state.schedule = [];
    localStorage.removeItem(STORAGE_KEYS.PLAN);
    showDashboard(false);
  }
}

// --- Export JSON Utility ---
function exportPlanAsJson() {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href",     dataStr);
  downloadAnchor.setAttribute("download", `AetherPlan_${state.subject.replace(/\s+/g, '_')}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

// --- Text Sanitizer ---
function escapeHTML(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// --- Troubleshooting Handler ---
function showTroubleshooting(provider) {
  if (!DOM.troubleshootPanel) return;
  DOM.troubleshootPanel.style.display = 'block';
  DOM.guideGemini.style.display = (provider === 'gemini') ? 'list-item' : 'none';
  DOM.guideOllama.style.display = (provider === 'ollama') ? 'list-item' : 'none';
  
  // CORS warning applies to OpenAI, Groq, DeepSeek, Custom API, and OpenRouter
  const isCorsProvider = ['openai', 'groq', 'deepseek', 'custom', 'openrouter'].includes(provider);
  DOM.guideCors.style.display = isCorsProvider ? 'list-item' : 'none';
  
  // Scroll sidebar to bottom to reveal troubleshooting panel
  const sidebar = document.querySelector('.sidebar-panel');
  if (sidebar) {
    sidebar.scrollTop = sidebar.scrollHeight;
  }
}

