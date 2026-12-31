(() => {
  'use strict';

  // --- CONFIGURATION ---
  const FILTERS = [
    { id: 'none', name: 'Original', css: 'none' },
    { id: 'vintage', name: 'Vintage', css: 'sepia(0.32) contrast(1.08) brightness(1.03) saturate(0.88)' },
    { id: 'noir', name: 'B&W Noir', css: 'grayscale(1) contrast(1.28) brightness(1.02)' },
    { id: 'pastel', name: 'Soft Pastel', css: 'brightness(1.1) contrast(0.9) saturate(1.18) hue-rotate(-6deg)' },
    { id: 'rosewood', name: 'Rosewood', css: 'sepia(0.18) saturate(1.18) hue-rotate(-14deg) brightness(1.04) contrast(1.02)' },
    { id: 'cool', name: 'Cyber Cool', css: 'contrast(1.12) saturate(1.15) hue-rotate(14deg) brightness(0.98)' },
    { id: 'golden', name: 'Golden', css: 'sepia(0.22) saturate(1.35) brightness(1.06) contrast(1.04)' },
    { id: 'studio', name: 'High-Key', css: 'brightness(1.14) contrast(1.08) saturate(0.95)' },
  ];

  const FRAMES = [
    { id: 'white', name: 'Classic White', bg: '#ffffff', text: '#1a1816', sub: '#7a736b', swatch: '#ffffff' },
    { id: 'black', name: 'Matte Black', bg: '#181716', text: '#f7f4ee', sub: '#9e978e', swatch: '#181716' },
    { id: 'cream', name: 'Warm Film', bg: '#f6ece2', text: '#3b2b25', sub: '#877268', swatch: '#f6ece2' },
    { id: 'blush', name: 'Blush Pink', bg: '#f8d7dc', text: '#4a1f28', sub: '#8c5460', swatch: '#f8d7dc' },
    { id: 'rose', name: 'Dusty Rose', bg: '#b98386', text: '#4a1017', sub: '#6e2830', swatch: '#b98386' },
    { id: 'peach', name: 'Soft Peach', bg: '#fbeee9', text: '#6e1d26', sub: '#a35d64', swatch: '#fbeee9' },
    { id: 'sage', name: 'Sage Green', bg: '#d6e3d5', text: '#1f3321', sub: '#546b57', swatch: '#d6e3d5' },
    { id: 'sky', name: 'Sky Blue', bg: '#d4e6f5', text: '#1a2f45', sub: '#4d6a85', swatch: '#d4e6f5' },
    { id: 'lavender', name: 'Lavender Mist', bg: '#f0f0f5', text: '#5c2d45', sub: '#8f6279', swatch: '#f0f0f5' },
    { id: 'sunset', name: 'Sunset', bg: 'gradient-sunset', text: '#ffffff', sub: 'rgba(255,255,255,0.82)', swatch: 'linear-gradient(135deg,#f07167,#f4a261)' },
  ];

  const LAYOUTS = {
    strip4: { cols: 1, rows: 4, slots: 4, photoW: 480, photoH: 340, padX: 36, padTop: 36, padBottom: 132, gap: 22 },
    grid2x2: { cols: 2, rows: 2, slots: 4, photoW: 420, photoH: 320, padX: 36, padTop: 36, padBottom: 136, gap: 20 },
    strip3: { cols: 1, rows: 3, slots: 3, photoW: 500, photoH: 360, padX: 36, padTop: 36, padBottom: 132, gap: 24 },
    polaroid: { cols: 1, rows: 1, slots: 1, photoW: 540, photoH: 620, padX: 52, padTop: 54, padBottom: 185, gap: 0 },
  };

  const EXTRA_SHOTS = 2;
  const GALLERY_STORAGE_KEY = 'snapified_photobooth_gallery_v1';
  const SESSION_STORAGE_KEY = 'snapified_session_v1';

  // Preload painted heart accent asset
  const paintedHeartImg = new Image();
  paintedHeartImg.src = 'heart-accent.png';
  paintedHeartImg.onload = () => {
    if (state.stickerId === 'painted-heart') renderStripCanvas();
  };

  // --- STATE ---
  const state = {
    step: 0, // 0 = Welcome, 1 = Mode, 2 = Layout, 3 = Photos, 4 = Customize, 5 = Caption & Save
    maxStepReached: 1,
    mode: null, // 'camera' | 'upload'
    stream: null,
    demoMode: false,
    demoRaf: null,
    mirrored: true,
    soundOn: true,
    timerSeconds: 3,
    filterId: 'none',
    layoutId: 'strip4',
    frameId: 'white',
    accentId: 'none',
    chessColor: '#1a1816',
    polkaColor: '#c96b7b',
    stickerId: 'none',
    caption: 'SNAPIFIED',
    showDate: true,
    photoPool: [], // array of Image objects (or null placeholders in camera mode)
    slotAssignments: [], // array of indices into photoPool (or null), length === layout.slots
    photoAdjustments: {}, // { [slotIdx]: { zoom: 1..2.5, x: -1..1, y: -1..1 } }
    activeCropSlot: 0,
    activeSlotIndex: 0,
    customizeSubStep: 0, // 0=Photos, 1=Frame, 2=Accents, 3=Stickers, 4=Filter (used on mobile <= 768px)
    capturingIndex: -1,
    isCapturing: false,
    gallery: [],
  };

  // Temporary hover-preview overrides (reverts on mouseleave unless clicked; desktop hover only)
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const preview = {
    frameId: null,
    accentId: null,
    chessColor: null,
    polkaColor: null,
    stickerId: null,
    filterId: null,
  };

  // --- DOM ---
  const brandHomeBtn = document.getElementById('brandHomeBtn');
  const stepWelcome = document.getElementById('stepWelcome');
  const enterBoothBtn = document.getElementById('enterBoothBtn');
  const welcomeGalleryBtn = document.getElementById('welcomeGalleryBtn');
  const wizardStepper = document.getElementById('wizardStepper');
  const stepMode = document.getElementById('stepMode');
  const stepLayout = document.getElementById('stepLayout');
  const stepCapture = document.getElementById('stepCapture');
  const stepPreviewWorkspace = document.getElementById('stepPreviewWorkspace');
  const cameraCaptureView = document.getElementById('cameraCaptureView');
  const uploadCaptureView = document.getElementById('uploadCaptureView');
  const customizeControls = document.getElementById('customizeControls');
  const saveControls = document.getElementById('saveControls');

  const chooseCameraBtn = document.getElementById('chooseCameraBtn');
  const chooseUploadBtn = document.getElementById('chooseUploadBtn');
  const layoutStepSubtitle = document.getElementById('layoutStepSubtitle');
  const backToModeBtn = document.getElementById('backToModeBtn');
  const toCaptureBtn = document.getElementById('toCaptureBtn');
  const backToLayoutBtn = document.getElementById('backToLayoutBtn');
  const toCustomizeBtn = document.getElementById('toCustomizeBtn');
  const backToCaptureBtn = document.getElementById('backToCaptureBtn');
  const toSaveBtn = document.getElementById('toSaveBtn');
  const backToCustomizeBtn = document.getElementById('backToCustomizeBtn');
  const startNewSessionBtn = document.getElementById('startNewSessionBtn');

  const capturedPoolHeading = document.getElementById('capturedPoolHeading');
  const capturedCountHint = document.getElementById('capturedCountHint');
  const captureProgressFill = document.getElementById('captureProgressFill');
  const captureStatusNote = document.getElementById('captureStatusNote');
  const uploadHeading = document.getElementById('uploadHeading');
  const uploadSubtext = document.getElementById('uploadSubtext');
  const uploadDropzone = document.getElementById('uploadDropzone');
  const uploadCount = document.getElementById('uploadCount');
  const uploadTray = document.getElementById('uploadTray');
  const clearUploadsBtn = document.getElementById('clearUploadsBtn');

  const photoPickerTitle = document.getElementById('photoPickerTitle');
  const photoPickerHelper = document.getElementById('photoPickerHelper');
  const clearSlotsBtn = document.getElementById('clearSlotsBtn');
  const photoPoolPicker = document.getElementById('photoPoolPicker');
  const resetCustomizeBtn = document.getElementById('resetCustomizeBtn');
  const customizeFilterStrip = document.getElementById('customizeFilterStrip');
  const mobileCustTabs = document.getElementById('mobileCustTabs');

  const video = document.getElementById('video');
  const demoCanvas = document.getElementById('demoCanvas');
  const cameraFallback = document.getElementById('cameraFallback');
  const fallbackMessage = document.getElementById('fallbackMessage');
  const cameraStatus = document.getElementById('cameraStatus');
  const cameraStatusText = document.getElementById('cameraStatusText');
  const shotHudText = document.getElementById('shotHudText');
  const countdownOverlay = document.getElementById('countdownOverlay');
  const countdownNumber = document.getElementById('countdownNumber');
  const flashOverlay = document.getElementById('flashOverlay');
  const shutterBtn = document.getElementById('shutterBtn');
  const shutterText = document.getElementById('shutterText');
  const retakeAllBtn = document.getElementById('retakeAllBtn');
  const mirrorBtn = document.getElementById('mirrorBtn');
  const soundToggleBtn = document.getElementById('soundToggleBtn');
  const soundIcon = document.getElementById('soundIcon');
  const filterStrip = document.getElementById('filterStrip');
  const activeFilterName = document.getElementById('activeFilterName');
  const shotsTray = document.getElementById('shotsTray');
  const stripCanvas = document.getElementById('stripCanvas');
  const stripPreviewWrap = document.getElementById('stripPreviewWrap');
  const cropControlsBar = document.getElementById('cropControlsBar');
  const cropActiveLabel = document.getElementById('cropActiveLabel');
  const cropZoomSlider = document.getElementById('cropZoomSlider');
  const cropZoomVal = document.getElementById('cropZoomVal');
  const resetCropBtn = document.getElementById('resetCropBtn');
  const layoutSelector = document.getElementById('layoutSelector');
  const frameSelector = document.getElementById('frameSelector');
  const activeFrameName = document.getElementById('activeFrameName');
  const accentSelector = document.getElementById('accentSelector');
  const chessChipWrap = document.getElementById('chessChipWrap');
  const chessColorDot = document.getElementById('chessColorDot');
  const chessColorSwatches = document.getElementById('chessColorSwatches');
  const chessCustomColor = document.getElementById('chessCustomColor');
  const polkaChipWrap = document.getElementById('polkaChipWrap');
  const polkaColorDot = document.getElementById('polkaColorDot');
  const polkaColorSwatches = document.getElementById('polkaColorSwatches');
  const polkaCustomColor = document.getElementById('polkaCustomColor');
  const stickerSelector = document.getElementById('stickerSelector');
  const timerSelector = document.getElementById('timerSelector');
  const captionInput = document.getElementById('captionInput');
  const dateStampToggle = document.getElementById('dateStampToggle');
  const downloadBtn = document.getElementById('downloadBtn');
  const saveGalleryBtn = document.getElementById('saveGalleryBtn');
  const printBtn = document.getElementById('printBtn');
  const uploadTriggerBtn = document.getElementById('uploadTriggerBtn');
  const fallbackUploadBtn = document.getElementById('fallbackUploadBtn');
  const photoUploadInput = document.getElementById('photoUploadInput');
  const retryCameraBtn = document.getElementById('retryCameraBtn');
  const demoModeBtn = document.getElementById('demoModeBtn');
  const galleryToggleBtn = document.getElementById('galleryToggleBtn');
  const galleryCount = document.getElementById('galleryCount');
  const galleryDrawer = document.getElementById('galleryDrawer');
  const galleryBackdrop = document.getElementById('galleryBackdrop');
  const closeGalleryBtn = document.getElementById('closeGalleryBtn');
  const galleryGrid = document.getElementById('galleryGrid');
  const saveModalBackdrop = document.getElementById('saveModalBackdrop');
  const saveImageModal = document.getElementById('saveImageModal');
  const saveModalImg = document.getElementById('saveModalImg');
  const closeSaveModalBtn = document.getElementById('closeSaveModalBtn');
  const toastEl = document.getElementById('toast');

  // Polyfill CanvasRenderingContext2D.roundRect for older iOS/Android WebViews
  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const radius = Math.min(typeof r === 'number' ? r : 0, w / 2, h / 2);
      this.moveTo(x + radius, y);
      this.arcTo(x + w, y, x + w, y + h, radius);
      this.arcTo(x + w, y + h, x, y + h, radius);
      this.arcTo(x, y + h, x, y, radius);
      this.arcTo(x, y, x + w, y, radius);
      this.closePath();
      return this;
    };
  }

  const isMobileDevice = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
  const isIOSDevice = /iPhone|iPad|iPod/i.test(navigator.userAgent || '') ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  // --- AUDIO (Web Audio API) ---
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playBeep(freq = 760, duration = 0.09) {
    if (!state.soundOn) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  function playShutterSound() {
    if (!state.soundOn) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    // Crisp mechanical shutter click using short filtered noise burst
    const bufferSize = ctx.sampleRate * 0.09;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.18));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    const gain = ctx.createGain();
    gain.gain.value = 0.35;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  // --- TOAST ---
  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2400);
  }

  // --- CAMERA & DEMO MODE ---
  function setStatus(mode, text) {
    cameraStatus.className = `status-pill ${mode}`;
    cameraStatusText.textContent = text;
  }

  async function initCamera() {
    stopDemoMode();
    cameraFallback.classList.add('hidden');
    setStatus('', 'Requesting camera…');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showFallback('Your browser does not support webcam access. Try Demo Studio or upload photos.');
      return;
    }

    try {
      if (state.stream) {
        state.stream.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 960 }, facingMode: 'user' },
        audio: false,
      });
      state.stream = stream;
      video.srcObject = stream;
      video.classList.remove('hidden');
      demoCanvas.classList.add('hidden');
      await video.play();
      setStatus('live', 'Camera live');
    } catch (err) {
      const reason =
        err.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow access in your browser, or use Demo Studio / upload photos.'
          : 'No webcam detected. You can still use Demo Studio or upload your own photos.';
      showFallback(reason);
    }
  }

  function showFallback(message) {
    fallbackMessage.textContent = message;
    cameraFallback.classList.remove('hidden');
    setStatus('error', 'Camera unavailable');
  }

  function startDemoMode() {
    state.demoMode = true;
    cameraFallback.classList.add('hidden');
    video.classList.add('hidden');
    demoCanvas.classList.remove('hidden');
    demoCanvas.width = 800;
    demoCanvas.height = 600;
    setStatus('demo', 'Demo Studio active');
    showToast('Demo Studio ready — hit Start Booth!');

    const ctx = demoCanvas.getContext('2d');
    let t = 0;
    function renderDemo() {
      if (!state.demoMode) return;
      t += 0.025;
      const w = demoCanvas.width;
      const h = demoCanvas.height;

      // Studio backdrop gradient
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, `hsl(${(20 + Math.sin(t * 0.4) * 18) | 0}, 68%, 74%)`);
      grad.addColorStop(0.5, `hsl(${(345 + Math.cos(t * 0.3) * 18) | 0}, 62%, 72%)`);
      grad.addColorStop(1, `hsl(${(215 + Math.sin(t * 0.5) * 18) | 0}, 58%, 68%)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Soft studio bokeh circles
      for (let i = 0; i < 6; i++) {
        const cx = w * (0.15 + 0.7 * ((Math.sin(t * 0.5 + i * 1.4) + 1) / 2));
        const cy = h * (0.2 + 0.6 * ((Math.cos(t * 0.4 + i * 1.9) + 1) / 2));
        const r = 45 + (i % 3) * 28;
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Friendly animated character silhouette / smiley
      const bob = Math.sin(t * 2) * 10;
      ctx.save();
      ctx.translate(w / 2, h / 2 + bob);

      // Shoulders
      ctx.fillStyle = '#23201e';
      ctx.beginPath();
      ctx.ellipse(0, 170, 145, 90, 0, Math.PI, Math.PI * 2);
      ctx.fill();

      // Head
      ctx.fillStyle = '#fff6eb';
      ctx.beginPath();
      ctx.arc(0, 10, 96, 0, Math.PI * 2);
      ctx.fill();

      // Rosy cheeks
      ctx.fillStyle = 'rgba(235, 110, 110, 0.35)';
      ctx.beginPath();
      ctx.arc(-48, 28, 18, 0, Math.PI * 2);
      ctx.arc(48, 28, 18, 0, Math.PI * 2);
      ctx.fill();

      // Eyes (blink periodically)
      const blink = Math.sin(t * 1.7) > 0.96;
      ctx.fillStyle = '#1f1c1a';
      if (blink) {
        ctx.fillRect(-42, -4, 22, 4);
        ctx.fillRect(20, -4, 22, 4);
      } else {
        ctx.beginPath();
        ctx.arc(-31, -2, 9, 0, Math.PI * 2);
        ctx.arc(31, -2, 9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Smile
      ctx.strokeStyle = '#1f1c1a';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 18, 30, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();

      ctx.restore();

      // Subtle watermark
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('DEMO STUDIO · STRIKE A POSE', w / 2, h - 26);

      state.demoRaf = requestAnimationFrame(renderDemo);
    }
    renderDemo();
  }

  function stopDemoMode() {
    state.demoMode = false;
    if (state.demoRaf) {
      cancelAnimationFrame(state.demoRaf);
      state.demoRaf = null;
    }
  }

  // --- UI BUILDERS ---
  function renderFiltersUI() {
    if (filterStrip) filterStrip.innerHTML = '';
    customizeFilterStrip.innerHTML = '';

    FILTERS.forEach((f) => {
      if (filterStrip) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `filter-card ${state.filterId === f.id ? 'active' : ''}`;
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', String(state.filterId === f.id));
        btn.innerHTML = `
          <span class="filter-swatch" style="filter: ${f.css}"></span>
          <span class="filter-name">${f.name}</span>
        `;
        btn.addEventListener('click', () => {
          state.filterId = f.id;
          applyViewfinderFilter();
          renderFiltersUI();
          renderStripCanvas();
        });
        filterStrip.appendChild(btn);
      }

      // Step 4 customize filter chip
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `choice-chip ${state.filterId === f.id ? 'active' : ''}`;
      chip.textContent = f.name;
      if (canHover) {
        chip.addEventListener('mouseenter', () => {
          preview.filterId = f.id;
          renderStripCanvas();
        });
        chip.addEventListener('mouseleave', () => {
          preview.filterId = null;
          renderStripCanvas();
        });
      }
      chip.addEventListener('click', () => {
        preview.filterId = null;
        state.filterId = f.id;
        applyViewfinderFilter();
        renderFiltersUI();
        renderStripCanvas();
        saveSession();
      });
      customizeFilterStrip.appendChild(chip);
    });
  }

  function renderFramesUI() {
    frameSelector.innerHTML = '';
    const activeFrame = FRAMES.find((f) => f.id === state.frameId) || FRAMES[0];
    if (activeFrameName) activeFrameName.textContent = activeFrame.name;

    FRAMES.forEach((fr) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `color-swatch ${state.frameId === fr.id ? 'active' : ''}`;
      btn.style.background = fr.swatch;
      btn.title = fr.name;
      btn.setAttribute('aria-label', fr.name);
      if (canHover) {
        btn.addEventListener('mouseenter', () => {
          preview.frameId = fr.id;
          if (activeFrameName) activeFrameName.textContent = fr.name;
          renderStripCanvas();
        });
        btn.addEventListener('mouseleave', () => {
          preview.frameId = null;
          const locked = FRAMES.find((f) => f.id === state.frameId) || FRAMES[0];
          if (activeFrameName) activeFrameName.textContent = locked.name;
          renderStripCanvas();
        });
      }
      btn.addEventListener('click', () => {
        preview.frameId = null;
        state.frameId = fr.id;
        renderFramesUI();
        renderStripCanvas();
        saveSession();
      });
      frameSelector.appendChild(btn);
    });
  }

  function applyViewfinderFilter() {
    const f = FILTERS.find((x) => x.id === state.filterId) || FILTERS[0];
    video.style.filter = f.css;
    demoCanvas.style.filter = f.css;
    if (activeFilterName) activeFilterName.textContent = f.name;
  }

  function getRequiredSlots() {
    return LAYOUTS[state.layoutId].slots;
  }

  function getTotalCameraShots() {
    return getRequiredSlots() + EXTRA_SHOTS;
  }

  function ensurePoolAndAssignments() {
    const slots = getRequiredSlots();
    if (state.mode === 'camera') {
      const totalShots = getTotalCameraShots();
      while (state.photoPool.length < totalShots) state.photoPool.push(null);
      if (state.photoPool.length > totalShots) state.photoPool = state.photoPool.slice(0, totalShots);
    }

    while (state.slotAssignments.length < slots) state.slotAssignments.push(null);
    if (state.slotAssignments.length > slots) state.slotAssignments = state.slotAssignments.slice(0, slots);

    // Clear any assignment pointing to an empty or out-of-bounds pool index
    for (let i = 0; i < slots; i++) {
      const idx = state.slotAssignments[i];
      if (idx !== null && (!state.photoPool[idx])) {
        state.slotAssignments[i] = null;
      }
    }

    if (state.activeSlotIndex >= slots) state.activeSlotIndex = 0;
  }

  function autoFillEmptySlots(overwriteAll = false) {
    ensurePoolAndAssignments();
    const slots = getRequiredSlots();
    const availableIndices = state.photoPool
      .map((img, idx) => (img ? idx : -1))
      .filter((idx) => idx !== -1);

    if (!availableIndices.length) return;

    const used = new Set(overwriteAll ? [] : state.slotAssignments.filter((v) => v !== null));
    let cursor = 0;

    for (let s = 0; s < slots; s++) {
      if (!overwriteAll && state.slotAssignments[s] !== null) continue;
      // Prefer an unused photo first
      const unusedIdx = availableIndices.find((idx) => !used.has(idx));
      if (unusedIdx !== undefined) {
        state.slotAssignments[s] = unusedIdx;
        used.add(unusedIdx);
      } else {
        state.slotAssignments[s] = availableIndices[cursor % availableIndices.length];
        cursor++;
      }
    }
  }

  function updateLayoutDescriptions() {
    const isCam = state.mode !== 'upload';
    layoutStepSubtitle.textContent = isCam
      ? 'Pick a frame layout — camera mode takes 2 extra bonus shots so you can pick your favorites.'
      : 'Pick a frame layout for your uploaded photos.';

    Object.entries(LAYOUTS).forEach(([key, cfg]) => {
      const el = document.querySelector(`[data-layout-meta="${key}"]`);
      if (!el) return;
      const photoWord = cfg.slots === 1 ? 'photo' : 'photos';
      el.textContent = isCam
        ? `${cfg.slots} ${photoWord} · ${cfg.slots + EXTRA_SHOTS} total snaps (+${EXTRA_SHOTS} extra)`
        : `${cfg.slots} ${photoWord} on frame`;
    });
  }

  function updateShotTrayAndHud() {
    ensurePoolAndAssignments();
    const slots = getRequiredSlots();
    const totalShots = getTotalCameraShots();
    const filled = state.photoPool.filter(Boolean).length;

    capturedPoolHeading.textContent = `Captured Shots (${slots} + ${EXTRA_SHOTS} Bonus)`;
    if (capturedCountHint) {
      capturedCountHint.textContent = state.isCapturing
        ? `Snapping #${state.capturingIndex + 1} of ${totalShots}`
        : `${filled} / ${totalShots} · Auto in order`;
    }
    if (captureProgressFill) {
      captureProgressFill.style.width = `${Math.round((filled / totalShots) * 100)}%`;
    }

    shotHudText.textContent = state.isCapturing
      ? `CAPTURING · ${filled} / ${totalShots} SHOTS`
      : `READY · ${filled} / ${totalShots} SHOTS`;

    shotsTray.innerHTML = '';

    for (let i = 0; i < totalShots; i++) {
      const slotEl = document.createElement('div');
      const isActive = state.isCapturing && state.capturingIndex === i;
      slotEl.className = `shot-slot readonly ${state.photoPool[i] ? 'filled' : ''} ${isActive ? 'active-shot' : ''}`;

      if (state.photoPool[i]) {
        const img = document.createElement('img');
        img.src = state.photoPool[i].src;
        img.alt = `Shot ${i + 1}`;
        slotEl.appendChild(img);
        const badge = document.createElement('span');
        badge.className = 'shot-badge';
        badge.textContent = i >= slots ? `Bonus ${i - slots + 1}` : `#${i + 1}`;
        slotEl.appendChild(badge);
      } else {
        const num = document.createElement('span');
        num.className = 'shot-slot-num';
        num.textContent = i >= slots ? `Bonus ${i - slots + 1}` : `0${i + 1}`;
        slotEl.appendChild(num);
      }

      shotsTray.appendChild(slotEl);
    }

    const hasAny = filled > 0;
    const isComplete = filled >= totalShots;
    retakeAllBtn.disabled = !hasAny || state.isCapturing;
    toCustomizeBtn.disabled = !hasAny || state.isCapturing;

    if (!state.isCapturing) {
      shutterText.textContent = isComplete ? 'Retake All' : 'Start Booth';
    }

    if (captureStatusNote) {
      captureStatusNote.classList.toggle('ready', isComplete && !state.isCapturing);
      if (state.isCapturing) {
        captureStatusNote.innerHTML = `Hold your pose — snapping shot <strong>#${state.capturingIndex + 1} of ${totalShots}</strong>…`;
      } else if (isComplete) {
        captureStatusNote.innerHTML = `<strong>All ${totalShots} shots ready!</strong> Click <strong>Next: Frame &amp; Pick Photos</strong> to choose your favorites.`;
      } else {
        captureStatusNote.innerHTML = `Press <strong>Start Booth</strong> (or Space) — all ${totalShots} shots snap automatically in order.`;
      }
    }
  }

  function renderUploadTray() {
    const slots = getRequiredSlots();
    const validPhotos = state.photoPool.filter(Boolean);
    uploadHeading.textContent = `Upload photos for your ${LAYOUTS[state.layoutId].slots === 1 ? 'Polaroid' : `${slots}-photo layout`}`;
    uploadSubtext.textContent = `Upload at least ${slots} ${slots === 1 ? 'photo' : 'photos'} (you can add extras and pick your favorites for each slot next).`;
    uploadCount.textContent = String(validPhotos.length);

    uploadTray.innerHTML = '';
    state.photoPool.forEach((img, idx) => {
      if (!img) return;
      const card = document.createElement('div');
      card.className = 'upload-thumb';
      card.innerHTML = `
        <img src="${img.src}" alt="Uploaded photo ${idx + 1}" />
        <button type="button" class="upload-remove" title="Remove photo" aria-label="Remove photo">✕</button>
      `;
      card.querySelector('.upload-remove').addEventListener('click', () => {
        state.photoPool.splice(idx, 1);
        // Reset assignments when removing from upload pool
        state.slotAssignments = state.slotAssignments.map(() => null);
        renderUploadTray();
      });
      uploadTray.appendChild(card);
    });

    toCustomizeBtn.disabled = validPhotos.length === 0;
  }

  function renderSlotPickerUI() {
    ensurePoolAndAssignments();
    const slots = getRequiredSlots();
    const selectedOrder = state.slotAssignments.filter((idx) => idx !== null);
    const selectedCount = selectedOrder.length;

    if (photoPickerTitle) {
      photoPickerTitle.textContent = `1. Choose ${slots === 1 ? 'Your Photo' : `Your ${slots} Photos`} (${selectedCount} / ${slots})`;
    }
    if (photoPickerHelper) {
      if (slots === 1) {
        photoPickerHelper.textContent = 'Tap any photo below to place it in your Polaroid frame.';
      } else if (selectedCount < slots) {
        photoPickerHelper.textContent = `Tap ${slots - selectedCount} more ${slots - selectedCount === 1 ? 'photo' : 'photos'} to fill your frame, or tap a numbered photo to remove it.`;
      } else {
        photoPickerHelper.textContent = 'All slots filled. Tap any numbered photo to deselect it, then pick a different one.';
      }
    }

    photoPoolPicker.innerHTML = '';
    state.photoPool.forEach((img, poolIdx) => {
      if (!img) return;
      const slotPos = selectedOrder.indexOf(poolIdx); // -1 if not selected, 0..slots-1 if selected
      const isSelected = slotPos !== -1;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pool-photo-btn ${isSelected ? 'selected' : 'unselected'}`;
      btn.setAttribute('aria-pressed', String(isSelected));
      btn.title = isSelected ? `Slot #${slotPos + 1} — click to deselect` : `Click to select`;

      const thumb = document.createElement('img');
      thumb.src = img.src;
      thumb.alt = `Photo ${poolIdx + 1}`;
      btn.appendChild(thumb);

      const badge = document.createElement('span');
      badge.className = `pool-order-badge ${isSelected ? 'active' : ''}`;
      badge.textContent = isSelected ? String(slotPos + 1) : '+';
      btn.appendChild(badge);

      btn.addEventListener('click', () => {
        const currentOrder = state.slotAssignments.filter((v) => v !== null);
        const existingPos = currentOrder.indexOf(poolIdx);

        if (slots === 1) {
          // Polaroid: directly switch to the tapped photo
          state.slotAssignments = [poolIdx];
        } else if (existingPos !== -1) {
          // Deselect this photo and keep remaining order clean
          currentOrder.splice(existingPos, 1);
          state.slotAssignments = Array.from({ length: slots }, (_, i) =>
            i < currentOrder.length ? currentOrder[i] : null
          );
        } else if (currentOrder.length < slots) {
          // Append into next open slot
          currentOrder.push(poolIdx);
          state.slotAssignments = Array.from({ length: slots }, (_, i) =>
            i < currentOrder.length ? currentOrder[i] : null
          );
        } else {
          showToast(`All ${slots} slots are filled — tap a numbered photo to deselect it first.`);
          return;
        }

        renderSlotPickerUI();
        renderStripCanvas();
        saveSession();
      });

      photoPoolPicker.appendChild(btn);
    });
  }

  // --- SESSION PERSISTENCE (survives page refresh in same tab) ---
  function saveSession() {
    try {
      const payload = {
        step: state.step,
        maxStepReached: state.maxStepReached,
        mode: state.mode,
        layoutId: state.layoutId,
        frameId: state.frameId,
        accentId: state.accentId,
        chessColor: state.chessColor,
        polkaColor: state.polkaColor,
        stickerId: state.stickerId,
        filterId: state.filterId,
        caption: state.caption,
        showDate: state.showDate,
        slotAssignments: state.slotAssignments,
        photoAdjustments: state.photoAdjustments,
        photoPoolSrcs: state.photoPool.map((img) => (img ? img.src : null)),
      };
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Fallback: save navigation & settings without photo data if quota exceeded
      try {
        sessionStorage.setItem(
          SESSION_STORAGE_KEY,
          JSON.stringify({
            step: Math.min(state.step, 3),
            maxStepReached: Math.min(state.maxStepReached, 3),
            mode: state.mode,
            layoutId: state.layoutId,
            frameId: state.frameId,
            accentId: state.accentId,
            chessColor: state.chessColor,
            polkaColor: state.polkaColor,
            stickerId: state.stickerId,
            filterId: state.filterId,
            caption: state.caption,
            showDate: state.showDate,
            slotAssignments: [],
            photoPoolSrcs: [],
          })
        );
      } catch {
        // Ignore storage errors
      }
    }
  }

  async function restoreSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved.step !== 'number') return false;

      if (saved.mode === 'camera' || saved.mode === 'upload') state.mode = saved.mode;
      if (saved.layoutId && LAYOUTS[saved.layoutId]) state.layoutId = saved.layoutId;
      if (saved.frameId && FRAMES.some((f) => f.id === saved.frameId)) state.frameId = saved.frameId;
      if (saved.accentId) state.accentId = saved.accentId;
      if (saved.chessColor) state.chessColor = saved.chessColor;
      if (saved.polkaColor) state.polkaColor = saved.polkaColor;
      if (saved.stickerId) state.stickerId = saved.stickerId;
      if (saved.filterId && FILTERS.some((f) => f.id === saved.filterId)) state.filterId = saved.filterId;
      if (typeof saved.caption === 'string') state.caption = saved.caption;
      if (typeof saved.showDate === 'boolean') state.showDate = saved.showDate;

      // Sync form inputs & chips
      captionInput.value = state.caption;
      dateStampToggle.checked = state.showDate;
      layoutSelector.querySelectorAll('.layout-card').forEach((b) => {
        b.classList.toggle('active', b.dataset.layout === state.layoutId);
      });
      accentSelector.querySelectorAll('.choice-chip').forEach((b) => {
        b.classList.toggle('active', b.dataset.accent === state.accentId);
      });
      syncChessColorUI();
      syncPolkaColorUI();
      stickerSelector.querySelectorAll('.choice-chip').forEach((b) => {
        b.classList.toggle('active', b.dataset.sticker === state.stickerId);
      });

      // Reload saved photos
      if (Array.isArray(saved.photoPoolSrcs) && saved.photoPoolSrcs.length) {
        state.photoPool = await Promise.all(
          saved.photoPoolSrcs.map((src) => (src ? loadImage(src).catch(() => null) : Promise.resolve(null)))
        );
      }
      if (Array.isArray(saved.slotAssignments)) {
        state.slotAssignments = saved.slotAssignments;
      }
      if (saved.photoAdjustments && typeof saved.photoAdjustments === 'object') {
        state.photoAdjustments = saved.photoAdjustments;
      }

      const hasPhotos = state.photoPool.some(Boolean);
      let targetStep = saved.step;
      if (targetStep >= 4 && !hasPhotos) targetStep = state.mode ? 3 : 1;
      if (targetStep >= 2 && !state.mode) targetStep = 1;

      state.maxStepReached = Math.max(1, Math.min(saved.maxStepReached || targetStep, hasPhotos ? 5 : 3));
      applyViewfinderFilter();
      renderFiltersUI();
      renderFramesUI();
      goToStep(targetStep);
      return true;
    } catch {
      return false;
    }
  }

  // --- WIZARD NAVIGATION ---
  function updateStepperUI() {
    wizardStepper.querySelectorAll('.step-pill').forEach((pill) => {
      const s = Number(pill.dataset.step);
      pill.classList.toggle('active', s === state.step);
      pill.classList.toggle('done', s < state.step);
      pill.disabled = s > state.maxStepReached;
    });
  }

  function goToStep(stepNum) {
    if (state.isCapturing) return;
    state.step = stepNum;
    if (stepNum > state.maxStepReached) state.maxStepReached = stepNum;

    stepWelcome.classList.toggle('hidden', stepNum !== 0);
    wizardStepper.classList.toggle('hidden', stepNum === 0);
    stepMode.classList.toggle('hidden', stepNum !== 1);
    stepLayout.classList.toggle('hidden', stepNum !== 2);
    stepCapture.classList.toggle('hidden', stepNum !== 3);
    stepPreviewWorkspace.classList.toggle('hidden', stepNum !== 4 && stepNum !== 5);
    customizeControls.classList.toggle('hidden', stepNum !== 4);
    saveControls.classList.toggle('hidden', stepNum !== 5);

    if (stepNum === 2) {
      updateLayoutDescriptions();
    } else if (stepNum === 3) {
      const isCam = state.mode === 'camera';
      cameraCaptureView.classList.toggle('hidden', !isCam);
      uploadCaptureView.classList.toggle('hidden', isCam);
      if (isCam) {
        updateShotTrayAndHud();
        if (!state.stream && !state.demoMode) initCamera();
      } else {
        renderUploadTray();
      }
    } else if (stepNum === 4) {
      autoFillEmptySlots(false);
      renderSlotPickerUI();
      renderFiltersUI();
      renderFramesUI();
      syncCropControlsUI();
      syncMobileCustomizeSubStep();
      renderStripCanvas(true);
    } else if (stepNum === 5) {
      syncCropControlsUI();
      renderStripCanvas(true);
    }

    updateStepperUI();
    saveSession();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // --- CAPTURE LOGIC ---
  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function triggerFlash() {
    flashOverlay.classList.remove('flash');
    void flashOverlay.offsetWidth; // force reflow
    flashOverlay.classList.add('flash');
  }

  async function runCountdown(seconds) {
    if (seconds <= 0) return;
    countdownOverlay.classList.remove('hidden');
    for (let s = seconds; s >= 1; s--) {
      countdownNumber.textContent = String(s);
      playBeep(s === 1 ? 980 : 720, 0.09);
      await sleep(950);
    }
    countdownOverlay.classList.add('hidden');
  }

  function grabCurrentFrameDataUrl() {
    const source = state.demoMode ? demoCanvas : video;
    const sw = state.demoMode ? demoCanvas.width : video.videoWidth;
    const sh = state.demoMode ? demoCanvas.height : video.videoHeight;
    if (!sw || !sh) return null;

    const temp = document.createElement('canvas');
    temp.width = sw;
    temp.height = sh;
    const ctx = temp.getContext('2d');

    if (state.mirrored) {
      ctx.translate(sw, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(source, 0, 0, sw, sh);
    return temp.toDataURL('image/jpeg', 0.94);
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  async function captureIntoSlot(index) {
    await runCountdown(state.timerSeconds);
    const dataUrl = grabCurrentFrameDataUrl();
    if (!dataUrl) {
      showToast('Enable camera or Demo Studio first!');
      return false;
    }
    playShutterSound();
    triggerFlash();
    const img = await loadImage(dataUrl);
    state.photoPool[index] = img;
    updateShotTrayAndHud();
    saveSession();
    return true;
  }

  async function startBoothSession() {
    if (state.isCapturing) return;
    if (!state.stream && !state.demoMode) {
      showToast('Enable camera or click "Use Demo Studio" first');
      return;
    }

    const totalShots = getTotalCameraShots();
    state.photoPool = new Array(totalShots).fill(null);
    state.slotAssignments = new Array(getRequiredSlots()).fill(null);
    state.isCapturing = true;
    shutterBtn.disabled = true;
    shutterBtn.classList.add('capturing');

    for (let i = 0; i < totalShots; i++) {
      state.capturingIndex = i;
      shutterText.textContent = `Shot ${i + 1} / ${totalShots}`;
      updateShotTrayAndHud();
      const ok = await captureIntoSlot(i);
      if (!ok) break;
      if (i < totalShots - 1) await sleep(650);
    }

    state.capturingIndex = -1;
    state.isCapturing = false;
    shutterBtn.disabled = false;
    shutterBtn.classList.remove('capturing');
    shutterText.textContent = 'Start Booth';
    updateShotTrayAndHud();
    showToast(`All ${totalShots} shots captured! Click Next to pick your favorites.`);
  }

  // --- STRIP CANVAS COMPOSITOR ---
  function getSlotAdjustment(slotIdx) {
    const adj = state.photoAdjustments[slotIdx];
    if (!adj) return { zoom: 1, x: 0, y: 0 };
    return {
      zoom: Math.max(1, Math.min(2.5, Number(adj.zoom) || 1)),
      x: Math.max(-1, Math.min(1, Number(adj.x) || 0)),
      y: Math.max(-1, Math.min(1, Number(adj.y) || 0)),
    };
  }

  function syncCropControlsUI() {
    const showBar = state.step === 4;
    if (cropControlsBar) cropControlsBar.classList.toggle('hidden', !showBar);
    stripCanvas.classList.toggle('draggable', showBar);
    if (!showBar) return;

    const slots = getRequiredSlots();
    if (state.activeCropSlot >= slots) state.activeCropSlot = 0;
    const adj = getSlotAdjustment(state.activeCropSlot);
    if (cropActiveLabel) {
      cropActiveLabel.textContent = slots === 1 ? 'Adjust Photo' : `Adjust Slot #${state.activeCropSlot + 1}`;
    }
    if (cropZoomSlider) cropZoomSlider.value = String(adj.zoom);
    if (cropZoomVal) cropZoomVal.textContent = `${adj.zoom.toFixed(1)}×`;
  }

  function drawCoverImage(ctx, img, x, y, w, h, adj = { zoom: 1, x: 0, y: 0 }) {
    const imgRatio = img.width / img.height;
    const boxRatio = w / h;
    let baseSw = img.width;
    let baseSh = img.height;
    if (imgRatio > boxRatio) {
      baseSw = img.height * boxRatio;
    } else {
      baseSh = img.width / boxRatio;
    }
    const zoom = Math.max(1, Math.min(2.5, adj.zoom || 1));
    const sw = baseSw / zoom;
    const sh = baseSh / zoom;
    const maxPanX = (img.width - sw) / 2;
    const maxPanY = (img.height - sh) / 2;
    const sx = (img.width - sw) / 2 - (adj.x || 0) * maxPanX;
    const sy = (img.height - sh) / 2 - (adj.y || 0) * maxPanY;
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  function drawStrawberry(ctx, x, y, scale = 1, angle = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    // Berry body (soft painted rounded heart-oval)
    ctx.fillStyle = '#d92525';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.bezierCurveTo(16, -15, 20, -1, 14, 12);
    ctx.bezierCurveTo(10, 20, 4, 23, 0, 23);
    ctx.bezierCurveTo(-4, 23, -10, 20, -14, 12);
    ctx.bezierCurveTo(-20, -1, -16, -15, 0, -14);
    ctx.closePath();
    ctx.fill();

    // Subtle soft highlight
    ctx.fillStyle = 'rgba(255, 130, 120, 0.32)';
    ctx.beginPath();
    ctx.ellipse(-5, -2, 4.5, 8, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Cream seeds
    ctx.fillStyle = '#fff5ea';
    const seeds = [
      [-6, -5], [0, -6], [7, -4],
      [-8, 3], [-1, 2], [6, 4],
      [-4, 11], [3, 12], [0, 17],
    ];
    seeds.forEach(([sx, sy]) => {
      ctx.beginPath();
      ctx.ellipse(sx, sy, 1.35, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Green leafy calyx
    ctx.fillStyle = '#2d7a47';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.quadraticCurveTo(-10, -21, -14, -14);
    ctx.quadraticCurveTo(-7, -12, 0, -11);
    ctx.quadraticCurveTo(7, -12, 14, -14);
    ctx.quadraticCurveTo(10, -21, 0, -12);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(0, -17, 3.2, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tiny top stem
    ctx.strokeStyle = '#246339';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.quadraticCurveTo(2, -23, 5, -24);
    ctx.stroke();

    ctx.restore();
  }

  function drawRibbonBow(ctx, x, y, scale = 1, angle = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.strokeStyle = '#75151e';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Left loop
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-18, -14, -28, -4, -18, 6);
    ctx.bezierCurveTo(-12, 10, -4, 4, 0, 0);
    ctx.stroke();

    // Right loop
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(18, -14, 28, -4, 18, 6);
    ctx.bezierCurveTo(12, 10, 4, 4, 0, 0);
    ctx.stroke();

    // Hanging ribbon tails
    ctx.beginPath();
    ctx.moveTo(-1, 2);
    ctx.quadraticCurveTo(-8, 16, -13, 30);
    ctx.moveTo(1, 2);
    ctx.quadraticCurveTo(9, 16, 12, 30);
    ctx.stroke();

    // Center knot
    ctx.fillStyle = '#75151e';
    ctx.beginPath();
    ctx.arc(0, 1, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawLipstickKiss(ctx, x, y, scale = 1, angle = 0, color = '#d61f3c') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    // Upper lip (Cupid's bow)
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-26, -2);
    ctx.bezierCurveTo(-18, -16, -6, -16, 0, -9);
    ctx.bezierCurveTo(6, -16, 18, -16, 26, -2);
    ctx.quadraticCurveTo(0, 1, -26, -2);
    ctx.closePath();
    ctx.fill();

    // Lower lip
    ctx.beginPath();
    ctx.moveTo(-23, 3);
    ctx.quadraticCurveTo(0, 5, 23, 3);
    ctx.bezierCurveTo(18, 18, 6, 20, 0, 19);
    ctx.bezierCurveTo(-6, 20, -18, 18, -23, 3);
    ctx.closePath();
    ctx.fill();

    // Subtle lipstick texture creases
    ctx.strokeStyle = 'rgba(255, 245, 245, 0.35)';
    ctx.lineWidth = 1.2;
    for (let i = -14; i <= 14; i += 7) {
      ctx.beginPath();
      ctx.moveTo(i, 4);
      ctx.lineTo(i * 0.9, 15);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHeartCharm(ctx, x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Drop shadow
    ctx.fillStyle = 'rgba(40, 20, 15, 0.25)';
    ctx.beginPath();
    ctx.moveTo(2, 18);
    ctx.bezierCurveTo(-24, 2, -24, -18, -10, -18);
    ctx.bezierCurveTo(-2, -18, 2, -10, 2, -10);
    ctx.bezierCurveTo(2, -10, 6, -18, 14, -18);
    ctx.bezierCurveTo(28, -18, 28, 2, 2, 18);
    ctx.fill();

    // Metallic silver/cream bezel
    ctx.fillStyle = '#e8dfd8';
    ctx.strokeStyle = '#8a7a70';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.bezierCurveTo(-24, 0, -24, -18, -11, -18);
    ctx.bezierCurveTo(-3, -18, 0, -11, 0, -11);
    ctx.bezierCurveTo(0, -11, 3, -18, 11, -18);
    ctx.bezierCurveTo(24, -18, 24, 0, 0, 16);
    ctx.fill();
    ctx.stroke();

    // Glossy deep crimson enamel center
    const grad = ctx.createRadialGradient(-4, -6, 2, 0, 0, 18);
    grad.addColorStop(0, '#9c1b22');
    grad.addColorStop(1, '#3d070a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 11);
    ctx.bezierCurveTo(-18, -1, -18, -14, -9, -14);
    ctx.bezierCurveTo(-3, -14, 0, -8, 0, -8);
    ctx.bezierCurveTo(0, -8, 3, -14, 9, -14);
    ctx.bezierCurveTo(18, -14, 18, -1, 0, 11);
    ctx.fill();

    // Specular shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-7, -8, 2.5, 4.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCherry(ctx, x, y, scale = 1, angle = 0, isDouble = true) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    // Delicate green stems
    ctx.strokeStyle = '#3f8a52';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    if (isDouble) {
      ctx.beginPath();
      ctx.moveTo(-7, 6);
      ctx.quadraticCurveTo(-5, -8, 2, -16);
      ctx.moveTo(8, 8);
      ctx.quadraticCurveTo(8, -5, 2, -16);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.quadraticCurveTo(1, -6, 5, -14);
      ctx.stroke();
    }

    // Tiny leaf
    ctx.fillStyle = '#4e9e62';
    ctx.beginPath();
    ctx.ellipse(isDouble ? 8 : 9, isDouble ? -14 : -12, 6, 3, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // Cherry berries
    const pts = isDouble ? [[-7, 8], [8, 10]] : [[0, 7]];
    pts.forEach(([cx, cy]) => {
      ctx.fillStyle = '#e03344';
      ctx.beginPath();
      ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(cx - 2, cy - 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawPressedFlower(ctx, x, y, scale = 1, angle = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    // 5 soft dusty-pink petals
    ctx.fillStyle = 'rgba(222, 166, 166, 0.85)';
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.bezierCurveTo(-14, -14, -16, -34, 0, -38);
      ctx.bezierCurveTo(16, -34, 14, -14, 0, -4);
      ctx.fill();
      ctx.restore();
    }

    // Espresso-brown stamen dots in center
    ctx.fillStyle = '#4a2820';
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4;
      const r = 2 + (i % 4) * 2.5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWatercolorBloom(ctx, x, y, scale = 1, angle = 0, tint = 'rgba(232, 145, 178, 0.42)') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    // Translucent layered watercolor petals
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / 5);
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.ellipse(0, -22, 15, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Deeper magenta core wash
    ctx.fillStyle = 'rgba(196, 86, 134, 0.38)';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFrameBackground(ctx, frame, w, h) {
    if (frame.bg === 'gradient-sunset') {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#f07167');
      g.addColorStop(0.55, '#f4a261');
      g.addColorStop(1, '#e76f51');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = frame.bg;
      ctx.fillRect(0, 0, w, h);
    }
  }

  // Frame Accents (Grid, Chess, Plaid, Polka Dots, Film Edge) — works on ANY frame color!
  function drawFrameAccent(ctx, accentId, frame, w, h, layout, chessColorOverride, polkaColorOverride) {
    if (!accentId || accentId === 'none') return;
    ctx.save();

    if (accentId === 'grid') {
      const grid = 26;
      ctx.strokeStyle = frame.id === 'black'
        ? 'rgba(247, 244, 238, 0.16)'
        : frame.id === 'sunset'
          ? 'rgba(255, 255, 255, 0.25)'
          : 'rgba(120, 95, 82, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let x = grid; x < w; x += grid) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = grid; y < h; y += grid) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
    } else if (accentId === 'chess') {
      const size = 24;
      const footerH = layout ? layout.padBottom : 132;
      const bodyH = h - footerH;
      const tileColor = chessColorOverride || state.chessColor || '#1a1816';
      for (let y = 0; y < bodyH; y += size) {
        for (let x = 0; x < w; x += size) {
          if ((Math.floor(x / size) + Math.floor(y / size)) % 2 === 0) {
            ctx.fillStyle = tileColor;
            ctx.fillRect(x, y, size, Math.min(size, bodyH - y));
          }
        }
      }
      // Crisp 2px editorial divider above the clean solid footer
      ctx.fillStyle = tileColor;
      ctx.fillRect(0, bodyH, w, 2);
    } else if (accentId === 'plaid') {
      const step = 44;
      const isDark = frame.id === 'black';
      const bandColor = isDark ? 'rgba(247, 244, 238, 0.12)' : 'rgba(166, 76, 68, 0.16)';
      const lineColor = isDark ? 'rgba(247, 244, 238, 0.22)' : 'rgba(140, 56, 48, 0.26)';
      for (let x = 18; x < w; x += step) {
        ctx.fillStyle = bandColor;
        ctx.fillRect(x, 0, 12, h);
        ctx.fillStyle = lineColor;
        ctx.fillRect(x + 4, 0, 3, h);
      }
      for (let y = 18; y < h; y += step) {
        ctx.fillStyle = bandColor;
        ctx.fillRect(0, y, w, 12);
        ctx.fillStyle = lineColor;
        ctx.fillRect(0, y + 4, w, 3);
      }

      ctx.strokeStyle = isDark ? 'rgba(247, 244, 238, 0.35)' : 'rgba(122, 74, 66, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(14, 14, w - 28, h - 28);
    } else if (accentId === 'polkadot') {
      const footerH = layout ? layout.padBottom : 132;
      const bodyH = h - footerH;
      const dotColor = polkaColorOverride || state.polkaColor || '#c96b7b';

      // Clip bold retro polka dots to the photo area above the clean footer
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, bodyH);
      ctx.clip();

      const spacingX = 42;
      const spacingY = 36;
      const radius = 13.5;
      ctx.fillStyle = dotColor;

      let rowIdx = 0;
      for (let y = 14; y < bodyH + radius; y += spacingY) {
        const xOffset = (rowIdx % 2 === 0) ? 14 : 14 + spacingX / 2;
        for (let x = xOffset - spacingX; x < w + radius; x += spacingX) {
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
        rowIdx++;
      }
      ctx.restore();

      // Clean 2px divider line above the empty footer (matching Chess)
      ctx.fillStyle = dotColor;
      ctx.fillRect(0, bodyH, w, 2);
    } else if (accentId === 'film') {
      // Sprocket holes along left and right edges
      ctx.fillStyle = frame.id === 'black' ? 'rgba(255, 255, 255, 0.26)' : 'rgba(26, 24, 22, 0.28)';
      const holeW = 12;
      const holeH = 20;
      for (let y = 24; y < h - 24; y += 44) {
        ctx.beginPath();
        ctx.roundRect(10, y, holeW, holeH, 3);
        ctx.roundRect(w - 22, y, holeW, holeH, 3);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  // Border-tucked accents (drawn behind photo windows so they never cover faces)
  function drawBorderAccents(ctx, stickerId, w, h) {
    if (stickerId === 'strawberries') {
      // Soft white polka dots
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      const dots = [
        [w * 0.08, 18], [w * 0.44, 34], [w * 0.65, 26],
        [w - 10, h * 0.34], [12, h * 0.38],
        [w * 0.22, h - 108], [w * 0.55, h - 148], [w * 0.82, h - 108],
      ];
      dots.forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(dx, dy, 5.5, 0, Math.PI * 2);
        ctx.fill();
      });

      const berries = [
        [w * 0.22, 42, 0.95, 0.15], [w * 0.77, 36, 0.92, -0.18],
        [4, h * 0.24, 0.85, 0.2], [8, h * 0.47, 0.9, -0.25], [34, h * 0.63, 0.9, 0.25],
        [w - 4, h * 0.20, 0.9, -0.2], [w - 28, h * 0.47, 0.88, 0.2], [w - 14, h * 0.65, 0.92, -0.22],
        [10, h - 100, 0.95, 0.12], [w - 12, h - 118, 0.95, -0.18],
        [w * 0.16, h - 14, 1.0, 0.15], [w * 0.78, h - 42, 1.0, -0.12],
      ];
      berries.forEach(([bx, by, sc, ang]) => drawStrawberry(ctx, bx, by, sc, ang));
    } else if (stickerId === 'bows') {
      ctx.fillStyle = '#75151e';
      const dots = [
        [w * 0.14, 24], [w * 0.62, 18], [w * 0.88, 30],
        [18, h * 0.28], [w - 18, h * 0.42], [20, h * 0.68],
        [w * 0.24, h - 142], [w * 0.72, h - 125], [w * 0.46, h - 22],
      ];
      dots.forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(dx, dy, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      const bows = [
        [w * 0.32, 16, 0.85, 0.08], [w * 0.74, 20, 0.82, -0.1],
        [12, h * 0.16, 0.8, 0.22], [w - 12, h * 0.26, 0.8, -0.2],
        [14, h * 0.52, 0.82, -0.15], [w - 14, h * 0.64, 0.85, 0.18],
        [w * 0.13, h - 98, 1.05, -0.12], [w * 0.87, h - 108, 1.05, 0.14],
        [w * 0.28, h - 32, 0.95, 0.08], [w * 0.74, h - 26, 0.92, -0.1],
      ];
      bows.forEach(([bx, by, sc, ang]) => drawRibbonBow(ctx, bx, by, sc, ang));
    } else if (stickerId === 'kisses') {
      const kisses = [
        [w * 0.14, 16, 1.15, -0.15, '#c91835'],
        [w * 0.54, 20, 1.05, 0.12, '#e03152'],
        [w * 0.84, 14, 1.1, -0.22, '#d61f3c'],
        [12, h * 0.22, 1.05, 0.45, '#e03152'],
        [w - 10, h * 0.36, 1.0, -0.4, '#c91835'],
        [10, h * 0.58, 1.05, -0.35, '#d61f3c'],
        [w - 12, h * 0.72, 1.1, 0.3, '#e03152'],
        [w * 0.14, h - 106, 1.25, -0.18, '#e03152'],
        [w * 0.86, h - 112, 1.2, 0.16, '#c91835'],
        [w * 0.24, h - 24, 1.25, 0.1, '#c91835'],
        [w * 0.76, h - 22, 1.15, -0.14, '#d61f3c'],
      ];
      kisses.forEach(([kx, ky, sc, ang, col]) => drawLipstickKiss(ctx, kx, ky, sc, ang, col));
    } else if (stickerId === 'charm') {
      // Glossy crimson heart charm on bottom-left chin + vintage hatpin on bottom-right
      drawHeartCharm(ctx, 74, h - 78, 1.1);
      ctx.save();
      ctx.translate(w - 130, h - 76);
      ctx.rotate(-0.08);
      ctx.strokeStyle = '#6e5c52';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-42, 4);
      ctx.lineTo(52, -2);
      ctx.stroke();
      ctx.fillStyle = '#e8dfd8';
      ctx.beginPath();
      ctx.ellipse(58, -3, 14, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#751018';
      ctx.beginPath();
      ctx.ellipse(58, -3, 10, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (stickerId === 'cherries') {
      const cherries = [
        [w * 0.12, 22, 0.9, -0.15, true], [w * 0.36, 18, 0.85, 0.1, false],
        [w * 0.62, 24, 0.9, -0.1, true], [w * 0.88, 20, 0.85, 0.18, false],
        [20, h * 0.22, 0.9, 0.2, false], [w - 22, h * 0.26, 0.95, -0.15, true],
        [22, h * 0.46, 0.9, -0.12, true], [w - 20, h * 0.50, 0.85, 0.15, false],
        [18, h * 0.70, 0.9, 0.12, false], [w - 22, h * 0.74, 0.95, -0.12, true],
        [w * 0.10, h - 118, 0.95, -0.1, true], [w * 0.90, h - 115, 0.95, 0.14, true],
        [w * 0.20, h - 42, 0.95, 0.12, true], [w * 0.80, h - 38, 0.95, -0.16, true],
        [w * 0.50, h - 18, 0.85, 0.08, false],
      ];
      cherries.forEach(([cx, cy, sc, ang, dbl]) => drawCherry(ctx, cx, cy, sc, ang, dbl));
    } else if (stickerId === 'floral') {
      const flowers = [
        [w * 0.15, 10, 0.95, 0.2], [w * 0.65, 6, 0.9, -0.3],
        [8, h * 0.32, 1.0, 0.4], [w - 6, h * 0.26, 1.05, -0.2], [w - 10, h * 0.62, 1.0, 0.5],
        [w * 0.12, h - 55, 1.35, -0.18], [w * 0.88, h - 60, 1.35, 0.25],
        [w * 0.32, h - 12, 1.1, 0.4], [w * 0.68, h - 10, 1.15, -0.35],
      ];
      flowers.forEach(([fx, fy, sc, ang]) => drawPressedFlower(ctx, fx, fy, sc, ang));
    } else if (stickerId === 'sakura') {
      const wash = ctx.createLinearGradient(0, h - 220, 0, h);
      wash.addColorStop(0, 'rgba(235, 165, 195, 0)');
      wash.addColorStop(0.55, 'rgba(235, 165, 195, 0.22)');
      wash.addColorStop(1, 'rgba(220, 130, 172, 0.42)');
      ctx.fillStyle = wash;
      ctx.fillRect(0, h - 220, w, 220);

      const blooms = [
        [w - 10, h * 0.32, 0.9, 0.3, 'rgba(232, 145, 178, 0.35)'],
        [w - 18, h * 0.52, 1.05, -0.2, 'rgba(208, 128, 176, 0.34)'],
        [w - 8, h * 0.72, 1.1, 0.4, 'rgba(238, 152, 184, 0.38)'],
        [w * 0.08, h - 38, 1.3, 0.2, 'rgba(232, 145, 178, 0.42)'],
        [w * 0.26, h - 22, 1.25, -0.3, 'rgba(218, 122, 164, 0.38)'],
        [w * 0.48, h - 14, 1.15, 0.5, 'rgba(238, 156, 186, 0.36)'],
        [w * 0.72, h - 24, 1.3, -0.15, 'rgba(208, 128, 176, 0.40)'],
        [w * 0.90, h - 42, 1.35, 0.25, 'rgba(232, 145, 178, 0.44)'],
      ];
      blooms.forEach(([bx, by, sc, ang, tint]) => drawWatercolorBloom(ctx, bx, by, sc, ang, tint));

      ctx.fillStyle = 'rgba(210, 110, 155, 0.32)';
      const drops = [
        [w - 22, h * 0.20, 4], [w - 34, h * 0.42, 3], [w - 28, h * 0.62, 5],
        [w * 0.18, h - 98, 4], [w * 0.82, h - 104, 3.5], [w * 0.60, h - 82, 3],
      ];
      drops.forEach(([dx, dy, r]) => {
        ctx.beginPath();
        ctx.arc(dx, dy, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  function drawStickers(ctx, stickerId, w, h, layout) {
    if (stickerId === 'none') return;
    ctx.save();

    if (stickerId === 'sparkles') {
      const pts = [
        [28, 32, 13], [w - 30, 52, 11], [24, h * 0.48, 10],
        [w - 28, h * 0.62, 13], [34, h - 54, 12], [w - 36, h - 42, 10],
      ];
      ctx.fillStyle = '#e0a82e';
      pts.forEach(([x, y, r]) => {
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.quadraticCurveTo(x, y, x, y + r);
        ctx.quadraticCurveTo(x, y, x - r, y);
        ctx.quadraticCurveTo(x, y, x, y - r);
        ctx.fill();
      });
    } else if (stickerId === 'hearts') {
      const pts = [
        [30, 34, 0.75], [w - 32, 38, 0.85], [26, h * 0.52, 0.7],
        [w - 28, h * 0.72, 0.78], [38, h - 50, 0.8], [w - 38, h - 48, 0.8],
      ];
      ctx.fillStyle = '#e65c73';
      pts.forEach(([x, y, sc]) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sc, sc);
        ctx.beginPath();
        ctx.moveTo(0, 10);
        ctx.bezierCurveTo(-16, -2, -16, -14, -7, -14);
        ctx.bezierCurveTo(-2, -14, 0, -9, 0, -9);
        ctx.bezierCurveTo(0, -9, 2, -14, 7, -14);
        ctx.bezierCurveTo(16, -14, 16, -2, 0, 10);
        ctx.fill();
        ctx.restore();
      });
    } else if (stickerId === 'painted-heart') {
      if (paintedHeartImg.complete && paintedHeartImg.naturalWidth > 0) {
        const ratio = paintedHeartImg.naturalWidth / paintedHeartImg.naturalHeight;
        const targetH = Math.min(layout.padBottom * 0.72, 132);
        const targetW = targetH * ratio;
        const x = w - targetW - Math.max(16, layout.padX * 0.5);
        const y = h - targetH - 12;
        ctx.drawImage(paintedHeartImg, x, y, targetW, targetH);
      }
    } else if (stickerId === 'party') {
      const colors = ['#f07167', '#f4a261', '#2a9d8f', '#e9c46a', '#6d597a'];
      // Deterministic pseudo-random confetti around borders
      for (let i = 0; i < 28; i++) {
        const edge = i % 4;
        let x, y;
        if (edge === 0) { x = (i * 73) % w; y = 14 + (i % 16); }
        else if (edge === 1) { x = 14 + (i % 16); y = (i * 97) % h; }
        else if (edge === 2) { x = w - 14 - (i % 16); y = (i * 89) % h; }
        else { x = (i * 61) % w; y = h - 18 - (i % 24); }
        ctx.fillStyle = colors[i % colors.length];
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((i * 0.7) % Math.PI);
        ctx.fillRect(-5, -3, 10, 6);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  // Cross-browser pixel filter (works on iOS Safari / mobile WebKit where ctx.filter is unsupported)
  const filterWorkCanvas = document.createElement('canvas');
  const filterWorkCtx = filterWorkCanvas.getContext('2d', { willReadFrequently: true });

  const FILTER_PARAMS = {
    none: null,
    vintage: { sepia: 0.32, contrast: 1.08, brightness: 1.03, saturate: 0.88, grayscale: 0, hue: 0 },
    noir: { sepia: 0, contrast: 1.28, brightness: 1.02, saturate: 1, grayscale: 1, hue: 0 },
    pastel: { sepia: 0, contrast: 0.90, brightness: 1.10, saturate: 1.18, grayscale: 0, hue: -6 },
    rosewood: { sepia: 0.18, contrast: 1.02, brightness: 1.04, saturate: 1.18, grayscale: 0, hue: -14 },
    cool: { sepia: 0, contrast: 1.12, brightness: 0.98, saturate: 1.15, grayscale: 0, hue: 14 },
    golden: { sepia: 0.22, contrast: 1.04, brightness: 1.06, saturate: 1.35, grayscale: 0, hue: 0 },
    studio: { sepia: 0, contrast: 1.08, brightness: 1.14, saturate: 0.95, grayscale: 0, hue: 0 },
  };

  function drawFilteredCoverImage(ctx, img, x, y, w, h, adj, filterId) {
    const p = FILTER_PARAMS[filterId];
    if (!p) {
      drawCoverImage(ctx, img, x, y, w, h, adj);
      return;
    }

    filterWorkCanvas.width = w;
    filterWorkCanvas.height = h;
    filterWorkCtx.clearRect(0, 0, w, h);
    drawCoverImage(filterWorkCtx, img, 0, 0, w, h, adj);

    const imgData = filterWorkCtx.getImageData(0, 0, w, h);
    const d = imgData.data;

    // Precompute hue-rotation matrix if needed
    let h00 = 1, h01 = 0, h02 = 0, h10 = 0, h11 = 1, h12 = 0, h20 = 0, h21 = 0, h22 = 1;
    if (p.hue !== 0) {
      const rad = (p.hue * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      h00 = 0.213 + cos * 0.787 - sin * 0.213;
      h01 = 0.715 - cos * 0.715 - sin * 0.715;
      h02 = 0.072 - cos * 0.072 + sin * 0.928;
      h10 = 0.213 - cos * 0.213 + sin * 0.143;
      h11 = 0.715 + cos * 0.285 + sin * 0.140;
      h12 = 0.072 - cos * 0.072 - sin * 0.283;
      h20 = 0.213 - cos * 0.213 - sin * 0.787;
      h21 = 0.715 - cos * 0.715 + sin * 0.715;
      h22 = 0.072 + cos * 0.928 + sin * 0.072;
    }

    const sep = p.sepia;
    const gray = p.grayscale;
    const sat = p.saturate;
    const con = p.contrast;
    const bri = p.brightness;
    const hasHue = p.hue !== 0;

    for (let i = 0; i < d.length; i += 4) {
      let r = d[i];
      let g = d[i + 1];
      let b = d[i + 2];

      if (sep > 0) {
        const sr = r * 0.393 + g * 0.769 + b * 0.189;
        const sg = r * 0.349 + g * 0.686 + b * 0.168;
        const sb = r * 0.272 + g * 0.534 + b * 0.131;
        r = r + (sr - r) * sep;
        g = g + (sg - g) * sep;
        b = b + (sb - b) * sep;
      }

      if (gray > 0) {
        const lum = r * 0.2126 + g * 0.7152 + b * 0.0722;
        r = r + (lum - r) * gray;
        g = g + (lum - g) * gray;
        b = b + (lum - b) * gray;
      }

      if (sat !== 1) {
        const lum = r * 0.2126 + g * 0.7152 + b * 0.0722;
        r = lum + (r - lum) * sat;
        g = lum + (g - lum) * sat;
        b = lum + (b - lum) * sat;
      }

      if (hasHue) {
        const nr = r * h00 + g * h01 + b * h02;
        const ng = r * h10 + g * h11 + b * h12;
        const nb = r * h20 + g * h21 + b * h22;
        r = nr; g = ng; b = nb;
      }

      if (con !== 1) {
        r = (r - 128) * con + 128;
        g = (g - 128) * con + 128;
        b = (b - 128) * con + 128;
      }

      if (bri !== 1) {
        r *= bri;
        g *= bri;
        b *= bri;
      }

      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
    }

    filterWorkCtx.putImageData(imgData, 0, 0);
    ctx.drawImage(filterWorkCanvas, x, y, w, h);
  }

  function renderStripCanvas(animate = false) {
    ensurePoolAndAssignments();
    const layout = LAYOUTS[state.layoutId];
    const effectiveFrameId = preview.frameId ?? state.frameId;
    const effectiveAccentId = preview.accentId ?? state.accentId;
    const effectiveChessColor = preview.chessColor ?? state.chessColor;
    const effectivePolkaColor = preview.polkaColor ?? state.polkaColor;
    const effectiveStickerId = preview.stickerId ?? state.stickerId;
    const effectiveFilterId = preview.filterId ?? state.filterId;
    const frame = FRAMES.find((f) => f.id === effectiveFrameId) || FRAMES[0];

    const totalW = layout.padX * 2 + layout.cols * layout.photoW + (layout.cols - 1) * layout.gap;
    const totalH = layout.padTop + layout.padBottom + layout.rows * layout.photoH + (layout.rows - 1) * layout.gap;

    stripCanvas.width = totalW;
    stripCanvas.height = totalH;
    const ctx = stripCanvas.getContext('2d');

    drawFrameBackground(ctx, frame, totalW, totalH);
    drawFrameAccent(ctx, effectiveAccentId, frame, totalW, totalH, layout, effectiveChessColor, effectivePolkaColor);
    drawBorderAccents(ctx, effectiveStickerId, totalW, totalH);

    // Draw photo slots using user's chosen slotAssignments
    let idx = 0;
    for (let r = 0; r < layout.rows; r++) {
      for (let c = 0; c < layout.cols; c++) {
        const x = layout.padX + c * (layout.photoW + layout.gap);
        const y = layout.padTop + r * (layout.photoH + layout.gap);

        const assignedPoolIdx = state.slotAssignments[idx];
        const photo = assignedPoolIdx !== null ? state.photoPool[assignedPoolIdx] : null;
        if (photo) {
          const adj = getSlotAdjustment(idx);
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(x, y, layout.photoW, layout.photoH, 4);
          ctx.clip();
          drawFilteredCoverImage(ctx, photo, x, y, layout.photoW, layout.photoH, adj, effectiveFilterId);
          ctx.restore();
        } else {
          // Placeholder slot
          ctx.fillStyle = frame.id === 'black' ? '#262422' : 'rgba(26, 24, 22, 0.07)';
          ctx.beginPath();
          ctx.roundRect(x, y, layout.photoW, layout.photoH, 4);
          ctx.fill();

          ctx.fillStyle = frame.sub;
          ctx.font = '500 22px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`SLOT ${idx + 1}`, x + layout.photoW / 2, y + layout.photoH / 2);
        }
        idx++;
      }
    }

    // Stickers
    drawStickers(ctx, effectiveStickerId, totalW, totalH, layout);

    // Footer caption, date, and permanent "TAKEN ON SNAPIFIED" brand line
    const footerTop = totalH - layout.padBottom;
    const brandY = totalH - 22;
    const contentMidY = footerTop + (brandY - footerTop - 10) / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const captionText = (state.caption || '').trim();
    if (captionText) {
      ctx.fillStyle = frame.text;
      ctx.font = '700 28px "Josefin Sans", sans-serif';
      ctx.fillText(captionText, totalW / 2, state.showDate ? contentMidY - 13 : contentMidY);
    }

    if (state.showDate) {
      const now = new Date();
      const dateStr = now.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
      }).toUpperCase();
      ctx.fillStyle = frame.sub;
      ctx.font = '500 13px "JetBrains Mono", monospace';
      ctx.fillText(dateStr, totalW / 2, captionText ? contentMidY + 15 : contentMidY);
    }

    // Always stamp "BY SNAPIFIED" cleanly at the bottom of every frame
    ctx.save();
    ctx.fillStyle = frame.sub;
    ctx.globalAlpha = 0.8;
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillText('BY SNAPIFIED', totalW / 2, brandY);
    ctx.restore();

    if (animate) {
      stripPreviewWrap.classList.remove('printing');
      void stripPreviewWrap.offsetWidth;
      stripPreviewWrap.classList.add('printing');
    }
  }

  // --- UPLOAD PHOTOS (downscaled cleanly for mobile memory & fast rendering) ---
  function compressUploadedImage(img, maxDim = 1400) {
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    if (scale >= 1) return Promise.resolve(img);
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return loadImage(c.toDataURL('image/jpeg', 0.92));
  }

  async function handleFileUpload(files) {
    if (!files || !files.length) return;
    if (state.mode !== 'upload') {
      state.mode = 'upload';
      state.photoPool = state.photoPool.filter(Boolean);
    }

    let added = 0;
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      try {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const rawImg = await loadImage(dataUrl);
        const img = await compressUploadedImage(rawImg);
        state.photoPool.push(img);
        added++;
      } catch {
        // Skip unreadable image files
      }
    }

    if (added > 0) {
      renderUploadTray();
      saveSession();
      showToast(`Added ${added} ${added === 1 ? 'photo' : 'photos'} to your pool!`);
    }
  }

  // --- EXPORT & GALLERY (Desktop, Android & iOS compatible) ---
  function openSaveModal(dataUrl) {
    if (!saveImageModal || !saveModalImg) return;
    saveModalImg.src = dataUrl;
    saveImageModal.classList.remove('hidden');
    saveModalBackdrop.classList.remove('hidden');
  }

  function closeSaveModal() {
    if (!saveImageModal) return;
    saveImageModal.classList.add('hidden');
    saveModalBackdrop.classList.add('hidden');
  }

  function triggerBlobDownload(blob, filename, fallbackDataUrl) {
    // On iOS Safari / iOS WebViews, <a download> is unreliable — show long-press modal if Web Share wasn't used
    if (isIOSDevice) {
      openSaveModal(fallbackDataUrl);
      showToast('Press and hold the photo to save to Photos!');
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    showToast('Downloaded PNG photo strip!');
  }

  async function saveImageUniversal(blob, filename, fallbackDataUrl) {
    // On mobile (iOS & Android), try native Share Sheet first (gives 1-tap "Save Image" to Photos)
    if (isMobileDevice && navigator.share && typeof File !== 'undefined') {
      try {
        const file = new File([blob], filename, { type: blob.type || 'image/png' });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: 'Snapified Photo Strip' });
          showToast('Saved / shared your photo strip!');
          return;
        }
      } catch (err) {
        // If user cancelled share sheet, don't force another popup
        if (err && err.name === 'AbortError') return;
      }
    }
    triggerBlobDownload(blob, filename, fallbackDataUrl);
  }

  function downloadStrip() {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const filename = `snapified-strip-${stamp}.png`;
    const fallbackDataUrl = stripCanvas.toDataURL('image/png');

    if (stripCanvas.toBlob) {
      stripCanvas.toBlob((blob) => {
        if (blob) {
          saveImageUniversal(blob, filename, fallbackDataUrl);
        } else {
          openSaveModal(fallbackDataUrl);
        }
      }, 'image/png');
    } else {
      openSaveModal(fallbackDataUrl);
    }
  }

  function loadGalleryFromStorage() {
    try {
      const raw = localStorage.getItem(GALLERY_STORAGE_KEY);
      state.gallery = raw ? JSON.parse(raw) : [];
    } catch {
      state.gallery = [];
    }
    renderGallery();
  }

  function persistGallery() {
    try {
      localStorage.setItem(GALLERY_STORAGE_KEY, JSON.stringify(state.gallery));
    } catch {
      // Storage quota fallback: keep latest 6
      state.gallery = state.gallery.slice(0, 6);
      try {
        localStorage.setItem(GALLERY_STORAGE_KEY, JSON.stringify(state.gallery));
      } catch {
        // Ignore if still full
      }
    }
  }

  function saveCurrentStripToGallery() {
    const dataUrl = stripCanvas.toDataURL('image/jpeg', 0.88);
    state.gallery.unshift({
      id: Date.now().toString(36),
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      dataUrl,
    });
    persistGallery();
    renderGallery();
    showToast('Saved to Session Gallery!');
  }

  function renderGallery() {
    galleryCount.textContent = String(state.gallery.length);
    if (!state.gallery.length) {
      galleryGrid.innerHTML = `<p class="gallery-empty">No strips saved yet.<br/>Take some photos and click <strong>Save to Gallery</strong>.</p>`;
      return;
    }

    galleryGrid.innerHTML = '';
    state.gallery.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'gallery-item';
      card.innerHTML = `
        <img src="${item.dataUrl}" alt="Saved photo strip (${item.createdAt})" />
        <div class="gallery-item-actions">
          <button type="button" class="btn btn-secondary" data-action="download">↓ Save</button>
          <button type="button" class="btn btn-ghost" data-action="delete">✕</button>
        </div>
      `;
      card.querySelector('[data-action="download"]').addEventListener('click', async () => {
        try {
          const res = await fetch(item.dataUrl);
          const blob = await res.blob();
          saveImageUniversal(blob, `snapified-${item.id}.jpg`, item.dataUrl);
        } catch {
          openSaveModal(item.dataUrl);
        }
      });
      card.querySelector('[data-action="delete"]').addEventListener('click', () => {
        state.gallery = state.gallery.filter((x) => x.id !== item.id);
        persistGallery();
        renderGallery();
      });
      galleryGrid.appendChild(card);
    });
  }

  function toggleGallery(open) {
    galleryDrawer.classList.toggle('hidden', !open);
    galleryBackdrop.classList.toggle('hidden', !open);
  }

  // --- EVENT LISTENERS ---
  // Step 0: Welcome Page & Brand Home
  enterBoothBtn.addEventListener('click', () => goToStep(1));
  welcomeGalleryBtn.addEventListener('click', () => toggleGallery(true));
  brandHomeBtn.addEventListener('click', () => goToStep(0));
  brandHomeBtn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      goToStep(0);
    }
  });

  // Stepper click navigation (for already-reached steps)
  wizardStepper.addEventListener('click', (e) => {
    const pill = e.target.closest('.step-pill');
    if (!pill || pill.disabled) return;
    goToStep(Number(pill.dataset.step));
  });

  // Step 1: Choose Mode
  chooseCameraBtn.addEventListener('click', () => {
    if (state.mode !== 'camera') {
      state.photoPool = [];
      state.slotAssignments = [];
    }
    state.mode = 'camera';
    goToStep(2);
  });

  chooseUploadBtn.addEventListener('click', () => {
    if (state.mode !== 'upload') {
      state.photoPool = [];
      state.slotAssignments = [];
    }
    state.mode = 'upload';
    goToStep(2);
  });

  // Step 2: Choose Layout
  layoutSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-layout]');
    if (!btn) return;
    state.layoutId = btn.dataset.layout;
    layoutSelector.querySelectorAll('.layout-card').forEach((b) => b.classList.toggle('active', b === btn));
    state.slotAssignments = [];
  });

  backToModeBtn.addEventListener('click', () => goToStep(1));
  toCaptureBtn.addEventListener('click', () => goToStep(3));

  // Step 3: Capture / Upload navigation
  backToLayoutBtn.addEventListener('click', () => goToStep(2));
  toCustomizeBtn.addEventListener('click', () => goToStep(4));

  shutterBtn.addEventListener('click', startBoothSession);

  retakeAllBtn.addEventListener('click', () => {
    state.photoPool = new Array(getTotalCameraShots()).fill(null);
    state.slotAssignments = new Array(getRequiredSlots()).fill(null);
    updateShotTrayAndHud();
    showToast('Shots cleared');
  });

  clearUploadsBtn.addEventListener('click', () => {
    state.photoPool = [];
    state.slotAssignments = [];
    renderUploadTray();
    showToast('Uploaded photos cleared');
  });

  // Upload dropzone drag & drop
  uploadDropzone.addEventListener('click', (e) => {
    if (e.target !== uploadTriggerBtn) photoUploadInput.click();
  });
  uploadDropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      photoUploadInput.click();
    }
  });
  uploadDropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadDropzone.classList.add('dragover');
  });
  uploadDropzone.addEventListener('dragleave', () => {
    uploadDropzone.classList.remove('dragover');
  });
  uploadDropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadDropzone.classList.remove('dragover');
    handleFileUpload(e.dataTransfer.files);
  });

  // Step 4: Customize & Pick Photos
  clearSlotsBtn.addEventListener('click', () => {
    state.slotAssignments = new Array(getRequiredSlots()).fill(null);
    renderSlotPickerUI();
    renderStripCanvas();
    saveSession();
    showToast('Selection cleared — tap photos in order');
  });

  resetCustomizeBtn.addEventListener('click', () => {
    state.frameId = 'white';
    state.accentId = 'none';
    state.chessColor = '#1a1816';
    state.polkaColor = '#c96b7b';
    state.stickerId = 'none';
    state.filterId = 'none';
    state.photoAdjustments = {};
    autoFillEmptySlots(true);

    accentSelector.querySelectorAll('.choice-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.accent === 'none');
    });
    stickerSelector.querySelectorAll('.choice-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.sticker === 'none');
    });
    chessChipWrap.classList.remove('open');
    if (polkaChipWrap) polkaChipWrap.classList.remove('open');
    syncChessColorUI();
    syncPolkaColorUI();
    syncCropControlsUI();
    applyViewfinderFilter();
    renderFiltersUI();
    renderFramesUI();
    renderSlotPickerUI();
    renderStripCanvas(true);
    saveSession();
    showToast('All customizations reset');
  });

  const MOBILE_CUST_LABELS = ['Photos', 'Frame', 'Accents', 'Stickers', 'Filter'];
  const mobileCustMedia = window.matchMedia('(max-width: 768px)');

  function syncMobileCustomizeSubStep() {
    const idx = Math.max(0, Math.min(MOBILE_CUST_LABELS.length - 1, state.customizeSubStep));
    state.customizeSubStep = idx;

    if (mobileCustTabs) {
      mobileCustTabs.querySelectorAll('.cust-tab').forEach((tab) => {
        const isActive = Number(tab.dataset.custTab) === idx;
        tab.classList.toggle('active', isActive);
        tab.setAttribute('aria-selected', String(isActive));
      });
    }

    customizeControls.querySelectorAll('[data-cust-panel]').forEach((panel) => {
      panel.classList.toggle('mobile-active', Number(panel.dataset.custPanel) === idx);
    });

    if (mobileCustMedia.matches) {
      backToCaptureBtn.textContent = idx === 0 ? '← Photos' : `← ${MOBILE_CUST_LABELS[idx - 1]}`;
      toSaveBtn.textContent =
        idx < MOBILE_CUST_LABELS.length - 1
          ? `Next: ${MOBILE_CUST_LABELS[idx + 1]} →`
          : 'Caption & Save →';
    } else {
      backToCaptureBtn.textContent = '← Back to Photos';
      toSaveBtn.textContent = 'Next: Caption & Save →';
    }
  }

  if (mobileCustTabs) {
    mobileCustTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.cust-tab');
      if (!tab) return;
      state.customizeSubStep = Number(tab.dataset.custTab);
      syncMobileCustomizeSubStep();
    });
  }

  if (mobileCustMedia.addEventListener) {
    mobileCustMedia.addEventListener('change', syncMobileCustomizeSubStep);
  }

  backToCaptureBtn.addEventListener('click', () => {
    if (mobileCustMedia.matches && state.customizeSubStep > 0) {
      state.customizeSubStep--;
      syncMobileCustomizeSubStep();
      return;
    }
    goToStep(3);
  });

  toSaveBtn.addEventListener('click', () => {
    if (mobileCustMedia.matches && state.customizeSubStep < MOBILE_CUST_LABELS.length - 1) {
      state.customizeSubStep++;
      syncMobileCustomizeSubStep();
      return;
    }
    goToStep(5);
  });

  // Step 5: Caption & Save
  backToCustomizeBtn.addEventListener('click', () => goToStep(4));
  // --- DIRECT DRAG-TO-PAN & ZOOM ON STRIP CANVAS (STEP 4) ---
  function getCanvasSlotAtClientPoint(clientX, clientY) {
    const rect = stripCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return -1;
    const cx = ((clientX - rect.left) / rect.width) * stripCanvas.width;
    const cy = ((clientY - rect.top) / rect.height) * stripCanvas.height;
    const layout = LAYOUTS[state.layoutId];
    let idx = 0;
    for (let r = 0; r < layout.rows; r++) {
      for (let c = 0; c < layout.cols; c++) {
        const x = layout.padX + c * (layout.photoW + layout.gap);
        const y = layout.padTop + r * (layout.photoH + layout.gap);
        if (cx >= x && cx <= x + layout.photoW && cy >= y && cy <= y + layout.photoH) {
          return idx;
        }
        idx++;
      }
    }
    return -1;
  }

  let dragState = null;

  stripCanvas.addEventListener('pointerdown', (e) => {
    if (state.step !== 4) return;
    const slotIdx = getCanvasSlotAtClientPoint(e.clientX, e.clientY);
    if (slotIdx === -1) return;
    const poolIdx = state.slotAssignments[slotIdx];
    if (poolIdx === null || !state.photoPool[poolIdx]) return;

    state.activeCropSlot = slotIdx;
    syncCropControlsUI();

    const adj = getSlotAdjustment(slotIdx);
    dragState = {
      pointerId: e.pointerId,
      slotIdx,
      startX: e.clientX,
      startY: e.clientY,
      origX: adj.x,
      origY: adj.y,
    };
    stripCanvas.setPointerCapture(e.pointerId);
    stripCanvas.classList.add('dragging');
  });

  stripCanvas.addEventListener('pointermove', (e) => {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    const rect = stripCanvas.getBoundingClientRect();
    const layout = LAYOUTS[state.layoutId];
    const scaleX = stripCanvas.width / rect.width;
    const scaleY = stripCanvas.height / rect.height;
    const dxCanvas = (e.clientX - dragState.startX) * scaleX;
    const dyCanvas = (e.clientY - dragState.startY) * scaleY;

    const adj = getSlotAdjustment(dragState.slotIdx);
    const sensitivity = 2.2;
    const nx = Math.max(-1, Math.min(1, dragState.origX + (dxCanvas / layout.photoW) * sensitivity));
    const ny = Math.max(-1, Math.min(1, dragState.origY + (dyCanvas / layout.photoH) * sensitivity));

    state.photoAdjustments[dragState.slotIdx] = { zoom: adj.zoom, x: nx, y: ny };
    renderStripCanvas();
  });

  function endCanvasDrag(e) {
    if (!dragState || (e && e.pointerId !== dragState.pointerId)) return;
    dragState = null;
    stripCanvas.classList.remove('dragging');
    saveSession();
  }

  stripCanvas.addEventListener('pointerup', endCanvasDrag);
  stripCanvas.addEventListener('pointercancel', endCanvasDrag);

  stripCanvas.addEventListener('wheel', (e) => {
    if (state.step !== 4) return;
    const slotIdx = getCanvasSlotAtClientPoint(e.clientX, e.clientY);
    if (slotIdx === -1) return;
    const poolIdx = state.slotAssignments[slotIdx];
    if (poolIdx === null || !state.photoPool[poolIdx]) return;

    e.preventDefault();
    state.activeCropSlot = slotIdx;
    const adj = getSlotAdjustment(slotIdx);
    const nextZoom = Math.max(1, Math.min(2.5, Number((adj.zoom + (e.deltaY < 0 ? 0.1 : -0.1)).toFixed(2))));
    state.photoAdjustments[slotIdx] = { zoom: nextZoom, x: adj.x, y: adj.y };
    syncCropControlsUI();
    renderStripCanvas();
    saveSession();
  }, { passive: false });

  if (cropZoomSlider) {
    cropZoomSlider.addEventListener('input', () => {
      const slotIdx = state.activeCropSlot;
      const adj = getSlotAdjustment(slotIdx);
      const nextZoom = Number(cropZoomSlider.value);
      state.photoAdjustments[slotIdx] = { zoom: nextZoom, x: adj.x, y: adj.y };
      if (cropZoomVal) cropZoomVal.textContent = `${nextZoom.toFixed(1)}×`;
      renderStripCanvas();
      saveSession();
    });
  }

  if (resetCropBtn) {
    resetCropBtn.addEventListener('click', () => {
      delete state.photoAdjustments[state.activeCropSlot];
      syncCropControlsUI();
      renderStripCanvas();
      saveSession();
    });
  }

  // Double-click any photo slot on the preview to re-center & reset its zoom
  stripCanvas.addEventListener('dblclick', (e) => {
    if (state.step !== 4) return;
    const slotIdx = getCanvasSlotAtClientPoint(e.clientX, e.clientY);
    if (slotIdx === -1) return;
    delete state.photoAdjustments[slotIdx];
    renderStripCanvas();
    saveSession();
  });

  startNewSessionBtn.addEventListener('click', () => {
    state.photoPool = [];
    state.slotAssignments = [];
    state.photoAdjustments = {};
    state.activeCropSlot = 0;
    state.activeSlotIndex = 0;
    state.maxStepReached = 1;
    try { sessionStorage.removeItem(SESSION_STORAGE_KEY); } catch { }
    goToStep(1);
    showToast('Ready for a new session!');
  });

  mirrorBtn.addEventListener('click', () => {
    state.mirrored = !state.mirrored;
    mirrorBtn.classList.toggle('active', state.mirrored);
    video.classList.toggle('mirrored', state.mirrored);
    demoCanvas.classList.toggle('mirrored', state.mirrored);
  });

  const SOUND_ON_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>';
  const SOUND_OFF_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>';

  soundToggleBtn.addEventListener('click', () => {
    state.soundOn = !state.soundOn;
    soundToggleBtn.setAttribute('aria-pressed', String(state.soundOn));
    soundIcon.innerHTML = state.soundOn ? SOUND_ON_SVG : SOUND_OFF_SVG;
    soundToggleBtn.querySelector('.btn-label').textContent = state.soundOn ? 'Sound On' : 'Muted';
  });

  timerSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-timer]');
    if (!btn) return;
    state.timerSeconds = Number(btn.dataset.timer);
    timerSelector.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });

  function syncChessColorUI() {
    if (chessColorDot) chessColorDot.style.background = state.chessColor;
    if (chessCustomColor) chessCustomColor.value = state.chessColor;
    if (chessColorSwatches) {
      chessColorSwatches.querySelectorAll('.mini-swatch[data-color]').forEach((sw) => {
        sw.classList.toggle('active', sw.dataset.color.toLowerCase() === state.chessColor.toLowerCase());
      });
    }
  }

  function selectChessColor(color) {
    preview.accentId = null;
    preview.chessColor = null;
    state.chessColor = color;
    state.accentId = 'chess';
    accentSelector.querySelectorAll('.choice-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.accent === 'chess');
    });
    syncChessColorUI();
    renderStripCanvas();
    saveSession();
  }

  function syncPolkaColorUI() {
    if (polkaColorDot) polkaColorDot.style.background = state.polkaColor;
    if (polkaCustomColor) polkaCustomColor.value = state.polkaColor;
    if (polkaColorSwatches) {
      polkaColorSwatches.querySelectorAll('.mini-swatch[data-color]').forEach((sw) => {
        sw.classList.toggle('active', sw.dataset.color.toLowerCase() === state.polkaColor.toLowerCase());
      });
    }
  }

  function selectPolkaColor(color) {
    preview.accentId = null;
    preview.polkaColor = null;
    state.polkaColor = color;
    state.accentId = 'polkadot';
    accentSelector.querySelectorAll('.choice-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.accent === 'polkadot');
    });
    syncPolkaColorUI();
    renderStripCanvas();
    saveSession();
  }

  // Hover live-preview for Frame Accents (desktop pointer only)
  if (canHover) {
    accentSelector.querySelectorAll('[data-accent]').forEach((btn) => {
      btn.addEventListener('mouseenter', () => {
        preview.accentId = btn.dataset.accent;
        renderStripCanvas();
      });
      btn.addEventListener('mouseleave', () => {
        preview.accentId = null;
        renderStripCanvas();
      });
    });

    // Hover live-preview for Chess color swatches
    chessColorSwatches.querySelectorAll('.mini-swatch[data-color]').forEach((sw) => {
      sw.addEventListener('mouseenter', () => {
        preview.accentId = 'chess';
        preview.chessColor = sw.dataset.color;
        renderStripCanvas();
      });
      sw.addEventListener('mouseleave', () => {
        preview.accentId = null;
        preview.chessColor = null;
        renderStripCanvas();
      });
    });

    // Hover live-preview for Polka Dots color swatches
    if (polkaColorSwatches) {
      polkaColorSwatches.querySelectorAll('.mini-swatch[data-color]').forEach((sw) => {
        sw.addEventListener('mouseenter', () => {
          preview.accentId = 'polkadot';
          preview.polkaColor = sw.dataset.color;
          renderStripCanvas();
        });
        sw.addEventListener('mouseleave', () => {
          preview.accentId = null;
          preview.polkaColor = null;
          renderStripCanvas();
        });
      });
    }
  }

  accentSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-accent]');
    if (!btn) return;
    const picked = btn.dataset.accent;
    if (picked === 'chess') {
      chessChipWrap.classList.toggle('open', state.accentId === 'chess' ? !chessChipWrap.classList.contains('open') : true);
      if (polkaChipWrap) polkaChipWrap.classList.remove('open');
    } else if (picked === 'polkadot') {
      if (polkaChipWrap) {
        polkaChipWrap.classList.toggle('open', state.accentId === 'polkadot' ? !polkaChipWrap.classList.contains('open') : true);
      }
      chessChipWrap.classList.remove('open');
    } else {
      chessChipWrap.classList.remove('open');
      if (polkaChipWrap) polkaChipWrap.classList.remove('open');
    }
    preview.accentId = null;
    preview.chessColor = null;
    preview.polkaColor = null;
    state.accentId = picked;
    accentSelector.querySelectorAll('.choice-chip').forEach((b) => b.classList.toggle('active', b === btn));
    renderStripCanvas();
    saveSession();
  });

  chessColorSwatches.addEventListener('click', (e) => {
    const sw = e.target.closest('.mini-swatch[data-color]');
    if (!sw) return;
    e.stopPropagation();
    selectChessColor(sw.dataset.color);
    chessChipWrap.classList.remove('open');
  });

  chessCustomColor.addEventListener('input', (e) => {
    selectChessColor(e.target.value);
  });

  if (polkaColorSwatches) {
    polkaColorSwatches.addEventListener('click', (e) => {
      const sw = e.target.closest('.mini-swatch[data-color]');
      if (!sw) return;
      e.stopPropagation();
      selectPolkaColor(sw.dataset.color);
      polkaChipWrap.classList.remove('open');
    });
  }

  if (polkaCustomColor) {
    polkaCustomColor.addEventListener('input', (e) => {
      selectPolkaColor(e.target.value);
    });
  }

  document.addEventListener('click', (e) => {
    if (chessChipWrap && !chessChipWrap.contains(e.target)) {
      chessChipWrap.classList.remove('open');
    }
    if (polkaChipWrap && !polkaChipWrap.contains(e.target)) {
      polkaChipWrap.classList.remove('open');
    }
  });

  // Hover live-preview for Stickers (desktop pointer only)
  if (canHover) {
    stickerSelector.querySelectorAll('[data-sticker]').forEach((btn) => {
      btn.addEventListener('mouseenter', () => {
        preview.stickerId = btn.dataset.sticker;
        renderStripCanvas();
      });
      btn.addEventListener('mouseleave', () => {
        preview.stickerId = null;
        renderStripCanvas();
      });
    });
  }

  stickerSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sticker]');
    if (!btn) return;
    preview.stickerId = null;
    state.stickerId = btn.dataset.sticker;
    stickerSelector.querySelectorAll('.choice-chip').forEach((b) => b.classList.toggle('active', b === btn));
    renderStripCanvas();
    saveSession();
  });

  captionInput.addEventListener('input', () => {
    state.caption = captionInput.value;
    renderStripCanvas();
    saveSession();
  });

  dateStampToggle.addEventListener('change', () => {
    state.showDate = dateStampToggle.checked;
    renderStripCanvas();
    saveSession();
  });

  downloadBtn.addEventListener('click', downloadStrip);
  saveGalleryBtn.addEventListener('click', saveCurrentStripToGallery);
  printBtn.addEventListener('click', () => window.print());

  uploadTriggerBtn.addEventListener('click', () => photoUploadInput.click());
  fallbackUploadBtn.addEventListener('click', () => {
    state.mode = 'upload';
    state.photoPool = state.photoPool.filter(Boolean);
    goToStep(3);
  });
  photoUploadInput.addEventListener('change', (e) => {
    handleFileUpload(e.target.files);
    e.target.value = '';
  });

  retryCameraBtn.addEventListener('click', initCamera);
  demoModeBtn.addEventListener('click', startDemoMode);

  galleryToggleBtn.addEventListener('click', () => toggleGallery(true));
  closeGalleryBtn.addEventListener('click', () => toggleGallery(false));
  galleryBackdrop.addEventListener('click', () => toggleGallery(false));
  if (closeSaveModalBtn) closeSaveModalBtn.addEventListener('click', closeSaveModal);
  if (saveModalBackdrop) saveModalBackdrop.addEventListener('click', closeSaveModal);

  // Keyboard shortcut: Space to start booth on camera capture step
  window.addEventListener('keydown', (e) => {
    if (
      e.code === 'Space' &&
      state.step === 3 &&
      state.mode === 'camera' &&
      document.activeElement !== captionInput &&
      !state.isCapturing
    ) {
      e.preventDefault();
      startBoothSession();
    } else if (e.key === 'Escape') {
      toggleGallery(false);
      closeSaveModal();
    }
  });

  // --- INIT ---
  syncChessColorUI();
  syncPolkaColorUI();
  renderFiltersUI();
  renderFramesUI();
  applyViewfinderFilter();
  loadGalleryFromStorage();
  restoreSession().then((restored) => {
    if (!restored) goToStep(0);
  });
})();
