/* Direkita 3D landing page interactivity, breath pacer, flow controller, and newsletter */
(function (root) {
  'use strict';

  // Newsletter configuration (works on GitHub Pages without a backend server).
  // Subscribers are forwarded to pt.direkita@gmail.com via FormSubmit.
  // To switch to MailerLite / Brevo / Buttondown later, replace NEWSLETTER_CONFIG.endpoint.
  const NEWSLETTER_CONFIG = {
    ownerEmail: 'pt.direkita@gmail.com',
    endpoint: 'https://formsubmit.co/ajax/pt.direkita@gmail.com',
    subject: 'New Direkita 3D Weekly Newsletter Subscriber'
  };

  const POSES = root.PranaPoses.POSES;
  const YogaStage3D = root.PranaEngine.YogaStage3D;

  const els = {
    canvas: document.getElementById('yogaCanvas'),
    perfText: document.getElementById('perfText'),
    stageHint: document.getElementById('stageHint'),
    posePills: document.getElementById('posePills'),
    prevPoseBtn: document.getElementById('prevPoseBtn'),
    nextPoseBtn: document.getElementById('nextPoseBtn'),
    autoFlowBtn: document.getElementById('autoFlowBtn'),
    autoFlowLabel: document.getElementById('autoFlowLabel'),
    flowStatusBar: document.getElementById('flowStatusBar'),
    flowStatusText: document.getElementById('flowStatusText'),
    flowProgressFill: document.getElementById('flowProgressFill'),
    flowStopBtn: document.getElementById('flowStopBtn'),
    poseSanskrit: document.getElementById('poseSanskrit'),
    poseName: document.getElementById('poseName'),
    poseLevel: document.getElementById('poseLevel'),
    poseTagline: document.getElementById('poseTagline'),
    poseFocus: document.getElementById('poseFocus'),
    poseHold: document.getElementById('poseHold'),
    poseCues: document.getElementById('poseCues'),
    breathRing: document.getElementById('breathRing'),
    breathCount: document.getElementById('breathCount'),
    breathPhase: document.getElementById('breathPhase'),
    breathPattern: document.getElementById('breathPattern'),
    breathToggle: document.getElementById('breathToggle'),
    btnGuides: document.getElementById('btnGuides'),
    btnSpin: document.getElementById('btnSpin'),
    btnZoomIn: document.getElementById('btnZoomIn'),
    btnZoomOut: document.getElementById('btnZoomOut'),
    themeToggle: document.getElementById('themeToggle'),
    themeLabel: document.getElementById('themeLabel'),
    libraryGrid: document.getElementById('libraryGrid'),
    bankChips: document.getElementById('bankChips'),
    queueList: document.getElementById('queueList'),
    queueCount: document.getElementById('queueCount'),
    queueDuration: document.getElementById('queueDuration'),
    clearQueueBtn: document.getElementById('clearQueueBtn'),
    playCustomFlowBtn: document.getElementById('playCustomFlowBtn'),
    signupForm: document.getElementById('signupForm'),
    emailInput: document.getElementById('emailInput'),
    signupSubmitBtn: document.getElementById('signupSubmitBtn'),
    formFeedback: document.getElementById('formFeedback')
  };

  let activeIndex = 0;
  let activeFilter = 'all';
  let breathEnabled = true;
  let breathStartMs = performance.now();

  // Flow playback state
  const DEFAULT_QUEUE = [0, 1, 2, 6]; // Tree -> Warrior II -> Downward Dog -> Lotus
  let customQueue = DEFAULT_QUEUE.slice();
  let flowHoldSec = 6;
  let flowActive = false;
  let flowSequence = [];
  let flowStep = 0;
  let flowStepStartMs = 0;

  // Boot 3D studio engine
  const stage = new YogaStage3D(els.canvas, {
    onStats: (stats) => {
      const mode = stats.webgl ? 'WebGL' : '2D Safe';
      const trisK = (stats.tris / 1000).toFixed(1);
      els.perfText.textContent = `${stats.fps} FPS · ~${trisK}k tris · 0 KB models · ${mode}`;
    }
  });

  // Fade hint after first interaction
  els.canvas.addEventListener('pointerdown', () => {
    els.stageHint.classList.add('faded');
  }, { once: true });

  /* Build Pose Dock Pills */
  function renderPosePills() {
    els.posePills.innerHTML = '';
    POSES.forEach((pose, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      btn.className = 'pose-pill' + (idx === activeIndex ? ' active' : '');
      btn.setAttribute('aria-selected', idx === activeIndex ? 'true' : 'false');
      btn.textContent = pose.name;
      btn.addEventListener('click', () => {
        stopFlow();
        selectPose(idx);
      });
      els.posePills.appendChild(btn);
    });
  }

  /* Update Inspector Card & Stage */
  function selectPose(index, keepCamera) {
    activeIndex = ((index % POSES.length) + POSES.length) % POSES.length;
    const pose = POSES[activeIndex];
    stage.setPose(activeIndex, !keepCamera);
    breathStartMs = performance.now();

    els.poseSanskrit.textContent = pose.sanskrit;
    els.poseName.textContent = pose.name;
    els.poseLevel.textContent = pose.level;
    els.poseTagline.textContent = pose.tagline;
    els.poseFocus.textContent = pose.focusArea;
    els.poseHold.textContent = `${pose.durationSec} seconds`;
    els.breathPattern.textContent = `${pose.breath.inhale}s inhale · ${pose.breath.hold}s hold · ${pose.breath.exhale}s exhale`;

    els.poseCues.innerHTML = '';
    pose.cues.forEach((cue) => {
      const li = document.createElement('li');
      li.textContent = cue;
      els.poseCues.appendChild(li);
    });

    // Sync active dock pill
    const pills = els.posePills.querySelectorAll('.pose-pill');
    pills.forEach((pill, i) => {
      const isAct = i === activeIndex;
      pill.classList.toggle('active', isAct);
      pill.setAttribute('aria-selected', isAct ? 'true' : 'false');
      if (isAct) {
        pill.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
      }
    });

    // Highlight active card in library
    els.libraryGrid.querySelectorAll('.pose-card').forEach((card) => {
      card.classList.toggle('is-current', Number(card.dataset.index) === activeIndex);
    });
  }

  /* Guided Breathing Loop Synced Directly to 3D Ribcage & Aura */
  function tickBreathAndFlow(now) {
    requestAnimationFrame(tickBreathAndFlow);

    // 1. Breathing pacer
    const pose = POSES[activeIndex];
    const b = pose.breath;
    const totalSec = b.inhale + b.hold + b.exhale;

    if (breathEnabled) {
      const elapsed = ((now - breathStartMs) * 0.001) % totalSec;
      let phaseVal = 0;
      let phaseLabel = 'Inhale softly';
      let secRemain = 1;

      if (elapsed < b.inhale) {
        const t = elapsed / b.inhale;
        phaseVal = 0.5 - 0.5 * Math.cos(t * Math.PI);
        phaseLabel = 'Inhale deeply';
        secRemain = Math.ceil(b.inhale - elapsed);
      } else if (elapsed < b.inhale + b.hold) {
        phaseVal = 1;
        phaseLabel = 'Hold with ease';
        secRemain = Math.ceil(b.inhale + b.hold - elapsed);
      } else {
        const t = (elapsed - b.inhale - b.hold) / b.exhale;
        phaseVal = 0.5 + 0.5 * Math.cos(t * Math.PI);
        phaseLabel = 'Exhale slowly';
        secRemain = Math.ceil(totalSec - elapsed);
      }

      stage.setBreathPhase(phaseVal);
      const scale = 0.72 + phaseVal * 0.34;
      els.breathRing.style.transform = `scale(${scale.toFixed(3)})`;
      els.breathPhase.textContent = phaseLabel;
      els.breathCount.textContent = String(secRemain);
    }

    // 2. Flow sequence progression
    if (flowActive && flowSequence.length > 0) {
      const stepElapsed = (now - flowStepStartMs) * 0.001;
      const pct = Math.min((stepElapsed / flowHoldSec) * 100, 100);
      els.flowProgressFill.style.width = `${pct.toFixed(1)}%`;
      if (stepElapsed >= flowHoldSec) {
        flowStep = (flowStep + 1) % flowSequence.length;
        flowStepStartMs = now;
        selectPose(flowSequence[flowStep]);
        updateFlowLabel();
      }
    }
  }

  function updateFlowLabel() {
    const pose = POSES[flowSequence[flowStep]];
    els.flowStatusText.textContent = `Flow ${flowStep + 1}/${flowSequence.length}: ${pose.name}`;
  }

  function startFlow(sequenceIndices) {
    flowSequence = sequenceIndices && sequenceIndices.length ? sequenceIndices.slice() : POSES.map((_, i) => i);
    flowStep = 0;
    flowActive = true;
    flowStepStartMs = performance.now();
    selectPose(flowSequence[0]);
    updateFlowLabel();
    els.flowStatusBar.classList.remove('hidden');
    els.autoFlowBtn.setAttribute('aria-pressed', 'true');
    els.autoFlowLabel.textContent = 'Playing';
  }

  function stopFlow() {
    if (!flowActive) return;
    flowActive = false;
    els.flowStatusBar.classList.add('hidden');
    els.autoFlowBtn.setAttribute('aria-pressed', 'false');
    els.autoFlowLabel.textContent = 'Flow';
  }

  /* Toolbar Controls */
  els.prevPoseBtn.addEventListener('click', () => { stopFlow(); selectPose(activeIndex - 1); });
  els.nextPoseBtn.addEventListener('click', () => { stopFlow(); selectPose(activeIndex + 1); });

  els.autoFlowBtn.addEventListener('click', () => {
    if (flowActive) stopFlow();
    else startFlow(POSES.map((_, i) => i));
  });
  els.flowStopBtn.addEventListener('click', stopFlow);

  // Camera presets
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-view]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      stage.setCameraView(btn.dataset.view);
    });
  });

  // Alignment guides & Orbit spin
  els.btnGuides.addEventListener('click', () => {
    const next = els.btnGuides.getAttribute('aria-pressed') !== 'true';
    els.btnGuides.setAttribute('aria-pressed', String(next));
    stage.setAlignment(next);
  });

  els.btnSpin.addEventListener('click', () => {
    const next = els.btnSpin.getAttribute('aria-pressed') !== 'true';
    els.btnSpin.setAttribute('aria-pressed', String(next));
    stage.setAutoRotate(next);
  });

  els.btnZoomIn.addEventListener('click', () => stage.zoomBy(-0.35));
  els.btnZoomOut.addEventListener('click', () => stage.zoomBy(0.35));

  // Material finishes
  document.querySelectorAll('.swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.swatch').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      stage.setMaterial(btn.dataset.mat);
    });
  });

  // Breath toggle
  els.breathToggle.addEventListener('click', () => {
    breathEnabled = !breathEnabled;
    els.breathToggle.setAttribute('aria-pressed', String(breathEnabled));
    els.breathToggle.textContent = breathEnabled ? 'Pause' : 'Resume';
    if (breathEnabled) {
      breathStartMs = performance.now();
    } else {
      els.breathPhase.textContent = 'Paused';
    }
  });

  // Keyboard navigation
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'ArrowRight') { stopFlow(); selectPose(activeIndex + 1); }
    else if (e.key === 'ArrowLeft') { stopFlow(); selectPose(activeIndex - 1); }
  });

  // Theme Toggle (Daylight Linen <-> Evening Dusk)
  function applyTheme(isDark) {
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
    els.themeLabel.textContent = isDark ? 'Daylight' : 'Dusk';
    stage.setDarkMode(isDark);
  }

  els.themeToggle.addEventListener('click', () => {
    const isDark = document.documentElement.dataset.theme !== 'dark';
    applyTheme(isDark);
  });

  /* Posture Library Cards */
  function renderLibrary() {
    els.libraryGrid.innerHTML = '';
    POSES.forEach((pose, idx) => {
      if (activeFilter !== 'all' && pose.category !== activeFilter) return;
      const card = document.createElement('article');
      card.className = 'pose-card' + (idx === activeIndex ? ' is-current' : '');
      card.dataset.index = String(idx);

      const rgb = pose.chakraColor.map((c) => Math.round(c * 255)).join(',');
      card.innerHTML = `
        <div>
          <div class="pose-card-top">
            <span class="sanskrit">${pose.sanskrit}</span>
            <span class="pose-card-dot" style="background: rgb(${rgb})" aria-hidden="true"></span>
          </div>
          <h3>${pose.name}</h3>
          <p>${pose.tagline}</p>
        </div>
        <div class="pose-card-foot">
          <span>${pose.level} &middot; ${pose.durationSec}s</span>
          <button type="button" class="inspect-btn">Inspect in 3D &rarr;</button>
        </div>
      `;

      card.querySelector('.inspect-btn').addEventListener('click', () => {
        stopFlow();
        selectPose(idx);
        document.getElementById('studio').scrollIntoView({ behavior: 'smooth' });
      });

      els.libraryGrid.appendChild(card);
    });
  }

  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeFilter = btn.dataset.filter;
      renderLibrary();
    });
  });

  /* Custom Flow Builder */
  function renderBankChips() {
    els.bankChips.innerHTML = '';
    POSES.forEach((pose, idx) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'bank-chip';
      chip.innerHTML = `<span>+</span> ${pose.name}`;
      chip.addEventListener('click', () => {
        if (customQueue.length < 8) {
          customQueue.push(idx);
          renderQueue();
        }
      });
      els.bankChips.appendChild(chip);
    });
  }

  function renderQueue() {
    els.queueList.innerHTML = '';
    customQueue.forEach((poseIdx, pos) => {
      const pose = POSES[poseIdx];
      const li = document.createElement('li');
      li.className = 'queue-item';
      li.innerHTML = `
        <span class="queue-num">${pos + 1}</span>
        <span>${pose.name}</span>
        <button type="button" class="queue-remove" aria-label="Remove ${pose.name}">&times;</button>
      `;
      li.querySelector('.queue-remove').addEventListener('click', () => {
        customQueue.splice(pos, 1);
        renderQueue();
      });
      els.queueList.appendChild(li);
    });
    els.queueCount.textContent = String(customQueue.length);
    els.queueDuration.textContent = `Total preview: ${customQueue.length * flowHoldSec}s`;
    els.playCustomFlowBtn.disabled = customQueue.length === 0;
  }

  document.querySelectorAll('.pace-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.pace-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      flowHoldSec = Number(btn.dataset.sec) || 6;
      renderQueue();
    });
  });

  els.clearQueueBtn.addEventListener('click', () => {
    customQueue = DEFAULT_QUEUE.slice();
    renderQueue();
  });

  els.playCustomFlowBtn.addEventListener('click', () => {
    if (!customQueue.length) return;
    startFlow(customQueue);
    document.getElementById('studio').scrollIntoView({ behavior: 'smooth' });
  });

  /* Newsletter Form (real submission to pt.direkita@gmail.com via FormSubmit AJAX) */
  els.signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const honey = els.signupForm.querySelector('input[name="_honey"]');
    if (honey && honey.value) return;

    const val = els.emailInput.value.trim();
    if (!val || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
      els.formFeedback.textContent = 'Please enter a valid email address.';
      return;
    }

    // Save locally as a backup log on the browser
    try {
      const saved = JSON.parse(localStorage.getItem('direkita3d_subscribers') || '[]');
      if (!saved.includes(val)) {
        saved.push(val);
        localStorage.setItem('direkita3d_subscribers', JSON.stringify(saved));
      }
    } catch (_) {}

    if (window.location.protocol === 'file:') {
      els.formFeedback.textContent = 'Preview mode (file://): deploy to GitHub Pages so submissions forward live to pt.direkita@gmail.com.';
      els.emailInput.value = '';
      return;
    }

    els.signupSubmitBtn.disabled = true;
    els.signupSubmitBtn.textContent = 'Sending...';
    els.formFeedback.textContent = 'Registering your email for Direkita 3D weekly sequences...';

    try {
      const res = await fetch(NEWSLETTER_CONFIG.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          email: val,
          source: 'Direkita 3D Landing Page',
          _subject: NEWSLETTER_CONFIG.subject,
          _template: 'table'
        })
      });

      if (!res.ok) throw new Error('Submission failed');
      els.formFeedback.textContent = 'Welcome to Direkita 3D — you are subscribed for our Sunday 3D sequences!';
      els.emailInput.value = '';
    } catch (_) {
      els.formFeedback.textContent = `Could not reach newsletter server. Please email ${NEWSLETTER_CONFIG.ownerEmail} directly to join.`;
    } finally {
      els.signupSubmitBtn.disabled = false;
      els.signupSubmitBtn.textContent = 'Join Free';
    }
  });

  /* Initial Render */
  renderPosePills();
  renderLibrary();
  renderBankChips();
  renderQueue();
  selectPose(0);
  requestAnimationFrame(tickBreathAndFlow);
})(window);
