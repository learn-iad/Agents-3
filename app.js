(function () {
  const STORAGE_KEY = 'agents-leash-v2';
  const CHAR_BOSS_SVG = 'characters/boss.svg';
  const CHAR_ROBOT_SVG = 'characters/robot.svg';
  const ADVANCE_MS = 2000;

  const els = {
    bossFigure: document.getElementById('bossFigure'),
    maxFigure: document.getElementById('maxFigure'),
    phaseIntro: document.getElementById('phaseIntro'),
    phaseDesk: document.getElementById('phaseDesk'),
    phaseFinish: document.getElementById('phaseFinish'),
    desktop: document.getElementById('desktop'),
    maxPeek: document.getElementById('maxPeek'),
    maxHelp: document.getElementById('maxHelp'),
    maxHelpText: document.getElementById('maxHelpText'),
    bossOverlay: document.getElementById('bossOverlay'),
    bossText: document.getElementById('bossText'),
    btnMissionStart: document.getElementById('btnMissionStart'),
    agentWindow: document.getElementById('agentWindow'),
    leashKicker: document.getElementById('leashKicker'),
    leashIntent: document.getElementById('leashIntent'),
    leashWhy: document.getElementById('leashWhy'),
    leashDock: document.getElementById('leashDock'),
    hoursModal: document.getElementById('hoursModal'),
    hoursFigure: document.getElementById('hoursFigure'),
    hoursDetail: document.getElementById('hoursDetail'),
    decoWindow: document.getElementById('decoWindow'),
    decoWindowTitle: document.getElementById('decoWindowTitle'),
    decoWindowBody: document.getElementById('decoWindowBody'),
    distractionModal: document.getElementById('distractionModal'),
    distractionText: document.getElementById('distractionText'),
    xpValue: document.getElementById('xpValue'),
    levelName: document.getElementById('levelName'),
    missionNum: document.getElementById('missionNum'),
    missionTotal: document.getElementById('missionTotal'),
    menubarClock: document.getElementById('menubarClock'),
    toast: document.getElementById('toast'),
    confetti: document.getElementById('confetti'),
    finishSummary: document.getElementById('finishSummary'),
    finishMaxLine: document.getElementById('finishMaxLine'),
    brandBadge: document.getElementById('brandBadge'),
    brandBadgeBar: document.getElementById('brandBadgeBar'),
    brandBadgeText: document.getElementById('brandBadgeText'),
    pageTitle: document.getElementById('pageTitle'),
    pageSubtitle: document.getElementById('pageSubtitle'),
  };

  let state = loadState();
  let missionIndex = 0;
  let inputLocked = true;
  let missionActive = false;
  let hintLevel = 0;
  let intentMissed = false;
  let distractionClicks = 0;
  let distractionShown = false;
  let toastTimer = null;
  let typeTimer = null;
  let advanceTimer = null;

  function totalTasks() {
    return MISSIONS.length;
  }

  function loadState() {
    const base = { xp: 0, missionIndex: 0, cleanCount: 0, completed: false };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const saved = { ...base, ...JSON.parse(raw) };
      saved.xp = Math.min(saved.xp || 0, EXERCISE_META.maxXp);
      saved.missionIndex = Math.min(saved.missionIndex || 0, MISSIONS.length);
      return saved;
    } catch (_) {
      return base;
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function getLevel(xp) {
    let name = LEVELS[0].name;
    for (const level of LEVELS) {
      if (xp >= level.minXp) name = level.name;
    }
    return name;
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2400);
  }

  function getCourseProgressPct() {
    if (state.completed) return 100;
    const ratio = EXERCISE_META.maxXp > 0 ? Math.min(1, state.xp / EXERCISE_META.maxXp) : 0;
    return Math.min(100, Math.round(ratio * 100));
  }

  function updateCourseBadge() {
    if (!els.brandBadge) return;
    const pct = getCourseProgressPct();
    const tasksDone = state.completed ? MISSIONS.length : Math.min(missionIndex, MISSIONS.length);
    const prev = Number(els.brandBadge.dataset.pct || 0);
    if (els.brandBadgeText) els.brandBadgeText.textContent = `${pct}%`;
    els.brandBadge.dataset.pct = String(pct);
    els.brandBadge.style.setProperty('--badge-pct', String(pct));
    els.brandBadge.setAttribute('aria-valuenow', String(pct));
    els.brandBadge.title = `Прогресс: ${pct}% · задачи ${tasksDone} / ${MISSIONS.length} · ${state.xp} XP`;
    if (els.brandBadgeBar) els.brandBadgeBar.style.width = `${pct}%`;
    if (pct > prev) {
      els.brandBadge.classList.remove('is-updated');
      void els.brandBadge.offsetWidth;
      els.brandBadge.classList.add('is-updated');
    }
  }

  function updateHud() {
    if (els.xpValue) els.xpValue.textContent = String(state.xp);
    if (els.levelName) els.levelName.textContent = getLevel(state.xp);
    const shownMission = state.completed ? MISSIONS.length : Math.min(missionIndex + 1, MISSIONS.length);
    if (els.missionNum) els.missionNum.textContent = String(shownMission);
    if (els.missionTotal) els.missionTotal.textContent = String(MISSIONS.length);
    updateCourseBadge();
    if (els.pageTitle) els.pageTitle.textContent = EXERCISE_META.title;
    if (els.pageSubtitle) els.pageSubtitle.textContent = EXERCISE_META.subtitle;
  }

  function addXp(amount) {
    if (!amount) return;
    state.xp = Math.min(EXERCISE_META.maxXp, state.xp + amount);
    saveState();
    updateHud();
    showToast(`+${amount} XP`);
  }

  const ICON_SVG = {
    pc: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="8" width="36" height="24" rx="2" fill="#5b9bd5"/><rect x="18" y="34" width="12" height="4" fill="#8fa3b8"/><rect x="12" y="38" width="24" height="3" rx="1" fill="#c8d2dc"/></svg>',
    trash: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M16 14h16l-1.5 26h-13z" fill="#9aa5b1"/><rect x="14" y="10" width="20" height="4" rx="1" fill="#b8c2cc"/></svg>',
    folder: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 16h14l4 4h14v22H8z" fill="#f4c542"/><path d="M8 16h14l4 4h14v4H8z" fill="#e8b020"/></svg>',
  };

  function renderWinDesktop() {
    els.desktop.querySelectorAll('.win-icon').forEach((node) => node.remove());
    DESKTOP_DECOYS.forEach((item, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'win-icon';
      btn.dataset.deco = item.id;
      btn.style.setProperty('--row', String(Math.floor(i / 2)));
      btn.style.setProperty('--col', String(i % 2));
      btn.innerHTML = `${ICON_SVG[item.type] || ICON_SVG.folder}<span>${item.label}</span>`;
      btn.addEventListener('click', () => onDecoClick(item));
      els.desktop.appendChild(btn);
    });
  }

  function lockChoices(lock) {
    inputLocked = lock;
    els.leashDock?.querySelectorAll('.leash-btn').forEach((btn) => {
      btn.disabled = lock;
    });
  }

  function isBossPresent() {
    return !!(els.bossOverlay && !els.bossOverlay.hidden);
  }

  function openDecoWindow(item) {
    const texts = {
      pc: 'Рабочие файлы на месте. Как поручить задачу — три кнопки внизу экрана.',
      trash: 'Корзина пуста. Способ поручения выбирается кнопками внизу экрана.',
      folder: `Папка «${item.label}». Сначала решите, отдавать ли задачу агенту.`,
    };
    if (!els.decoWindow) return;
    els.decoWindowTitle.textContent = item.label;
    els.decoWindowBody.textContent = texts[item.type] || texts.folder;
    els.decoWindow.hidden = false;
    els.decoWindow.classList.add('is-open');
  }

  function closeDecoWindow() {
    els.decoWindow?.classList.remove('is-open');
    if (els.decoWindow) els.decoWindow.hidden = true;
  }

  function onDecoClick(item) {
    if (isBossPresent()) return;
    if (!missionActive) {
      openDecoWindow(item);
      showToast('Сначала выслушайте начальника');
      return;
    }
    distractionClicks += 1;
    openDecoWindow(item);
    if (distractionClicks >= DISTRACTION.maxClicks) showDistractionModal();
  }

  function showDistractionModal() {
    if (distractionShown || !missionActive || isBossPresent()) return;
    distractionShown = true;
    if (els.distractionText) els.distractionText.textContent = DISTRACTION.message;
    if (els.distractionModal) {
      els.distractionModal.hidden = false;
      els.distractionModal.classList.add('is-open');
    }
    closeDecoWindow();
  }

  function closeDistractionModal() {
    distractionShown = false;
    distractionClicks = 0;
    if (els.distractionModal) {
      els.distractionModal.hidden = true;
      els.distractionModal.classList.remove('is-open');
    }
    if (missionActive) {
      showToast('Три кнопки внизу экрана');
      els.maxPeek?.classList.add('is-pulse');
    }
  }

  function typeBossLine(fullText, onDone) {
    clearInterval(typeTimer);
    els.bossText.textContent = '';
    els.bossOverlay?.classList.add('is-speaking');
    if (els.btnMissionStart) els.btnMissionStart.disabled = true;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      els.bossText.textContent = fullText;
      els.bossOverlay?.classList.remove('is-speaking');
      if (els.btnMissionStart) els.btnMissionStart.disabled = false;
      onDone?.();
      return;
    }
    let i = 0;
    typeTimer = setInterval(() => {
      i += 1;
      els.bossText.textContent = fullText.slice(0, i);
      if (i >= fullText.length) {
        clearInterval(typeTimer);
        els.bossOverlay?.classList.remove('is-speaking');
        if (els.btnMissionStart) els.btnMissionStart.disabled = false;
        onDone?.();
      }
    }, 18);
  }

  function currentMission() {
    return MISSIONS[missionIndex];
  }

  function isHoursOpen() {
    return !!(els.hoursModal && !els.hoursModal.hidden);
  }

  function showHoursModal(mission) {
    lockChoices(true);
    if (els.hoursFigure) els.hoursFigure.textContent = `Вы могли сэкономить ${mission.savedHours}.`;
    if (els.hoursDetail) els.hoursDetail.textContent = mission.hoursDetail || '';
    if (els.hoursModal) {
      els.hoursModal.hidden = false;
      els.hoursModal.classList.add('is-open');
    }
  }

  function closeHoursModal() {
    if (!els.hoursModal || els.hoursModal.hidden) return;
    els.hoursModal.hidden = true;
    els.hoursModal.classList.remove('is-open');
    els.leashDock?.querySelectorAll('.leash-btn').forEach((btn) => btn.classList.remove('is-wrong'));
    if (missionActive && !isBossPresent()) {
      lockChoices(false);
      showMaxHelp(ROBOT_LINES.wrong, true);
    }
  }

  function openAgent() {
    if (!els.agentWindow) return;
    els.agentWindow.hidden = false;
    requestAnimationFrame(() => els.agentWindow.classList.add('is-open'));
  }

  function closeAgent() {
    els.agentWindow?.classList.remove('is-open');
    if (els.agentWindow) els.agentWindow.hidden = true;
  }

  function showTask() {
    const mission = currentMission();
    if (!mission) return;
    hintLevel = 0;
    intentMissed = false;
    hideMaxHelp();
    closeDecoWindow();
    closeHoursModal();
    if (els.leashKicker) els.leashKicker.textContent = 'Как поручить';
    if (els.leashIntent) els.leashIntent.textContent = mission.boss;
    if (els.leashWhy) {
      els.leashWhy.hidden = true;
      els.leashWhy.textContent = '';
    }
    els.leashDock?.querySelectorAll('.leash-btn').forEach((btn) => {
      btn.classList.remove('is-correct', 'is-wrong');
    });
    openAgent();
    lockChoices(false);
    updateHud();
  }

  function showBossMission() {
    const mission = currentMission();
    if (!mission) {
      finishGame();
      return;
    }
    missionActive = false;
    hintLevel = 0;
    distractionClicks = 0;
    closeHoursModal();
    closeDistractionModal();
    hideMaxHelp();
    closeAgent();
    closeDecoWindow();
    lockChoices(true);
    els.maxPeek?.classList.remove('is-pulse', 'is-happy', 'is-wrong');
    document.body.classList.add('boss-active');
    if (els.bossOverlay) {
      els.bossOverlay.hidden = false;
      void els.bossOverlay.offsetWidth;
      els.bossOverlay.classList.add('is-visible');
    }
    typeBossLine(mission.boss);
    updateHud();
  }

  function beginWorkAfterBoss() {
    if (missionActive) return;
    if (els.bossOverlay) {
      els.bossOverlay.classList.remove('is-visible');
      setTimeout(() => {
        if (els.bossOverlay) els.bossOverlay.hidden = true;
      }, 450);
    }
    document.body.classList.remove('boss-active');
    missionActive = true;
    distractionClicks = 0;
    showTask();
    showMaxHelp(ROBOT_LINES.peek, true);
  }

  function onChoice(choice, btn) {
    if (inputLocked || !missionActive || isBossPresent() || isHoursOpen()) return;
    const mission = currentMission();
    if (!mission) return;
    hideMaxHelp();
    closeDecoWindow();

    if (choice === mission.correct) {
      lockChoices(true);
      btn.classList.add('is-correct');
      els.maxPeek?.classList.add('is-happy');
      if (!intentMissed) state.cleanCount = (state.cleanCount || 0) + 1;
      if (els.leashWhy) {
        els.leashWhy.hidden = false;
        els.leashWhy.textContent = mission.why;
      }
      addXp(EXERCISE_META.stepXp);
      clearTimeout(advanceTimer);
      advanceTimer = setTimeout(afterCorrect, ADVANCE_MS);
      return;
    }

    intentMissed = true;
    btn.classList.add('is-wrong');
    els.maxPeek?.classList.add('is-wrong');
    if (choice === 'self' && mission.savedHours) {
      showHoursModal(mission);
      return;
    }
    showToast(mission.miss?.[choice] || 'Так эту задачу не поручают');
    showMaxHelp(ROBOT_LINES.wrong, true);
    setTimeout(() => {
      btn.classList.remove('is-wrong');
      els.maxPeek?.classList.remove('is-wrong');
    }, 700);
  }

  function afterCorrect() {
    els.maxPeek?.classList.remove('is-happy', 'is-pulse');
    missionIndex += 1;
    state.missionIndex = missionIndex;
    saveState();
    updateHud();
    if (missionIndex >= MISSIONS.length) {
      finishGame();
      return;
    }
    fireConfetti();
    closeAgent();
    lockChoices(true);
    showBossMission();
  }

  function showMaxHelp(text, autoHide) {
    if (!els.maxHelp || !els.maxHelpText) return;
    els.maxHelpText.textContent = text;
    els.maxHelp.hidden = false;
    els.maxPeek?.classList.add('is-offering');
    els.maxPeek?.setAttribute('aria-expanded', 'true');
    clearTimeout(showMaxHelp._t);
    if (autoHide) showMaxHelp._t = setTimeout(hideMaxHelp, 5500);
  }

  function hideMaxHelp() {
    if (els.maxHelp) els.maxHelp.hidden = true;
    els.maxPeek?.classList.remove('is-offering');
    els.maxPeek?.setAttribute('aria-expanded', 'false');
  }

  function onMaxPeekClick() {
    if (isBossPresent() || isHoursOpen() || inputLocked || !missionActive) return;
    const mission = currentMission();
    if (!mission?.nudges?.length) {
      showMaxHelp(ROBOT_LINES.peek);
      return;
    }
    const idx = Math.min(hintLevel, mission.nudges.length - 1);
    showMaxHelp(mission.nudges[idx]);
    hintLevel += 1;
    els.maxPeek?.classList.add('is-talking');
    setTimeout(() => els.maxPeek?.classList.remove('is-talking'), 600);
  }

  function startDesk() {
    els.phaseIntro.hidden = true;
    document.body.classList.remove('intro-open');
    els.phaseDesk.hidden = false;
    if (els.phaseFinish) els.phaseFinish.hidden = true;
    renderWinDesktop();
    updateClock();
  }

  function updateClock() {
    const d = new Date();
    const h = String(d.getHours()).padStart(2, '0');
    const m = String(d.getMinutes()).padStart(2, '0');
    if (els.menubarClock) els.menubarClock.textContent = `${h}:${m}`;
  }

  function finishGame() {
    state.completed = true;
    missionActive = false;
    inputLocked = true;
    closeAgent();
    saveState();
    updateHud();
    els.phaseDesk.hidden = true;
    document.body.classList.remove('boss-active');
    if (els.bossOverlay) {
      els.bossOverlay.hidden = true;
      els.bossOverlay.classList.remove('is-visible');
    }
    els.phaseFinish.hidden = false;
    const clean = state.cleanCount || 0;
    els.finishSummary.textContent = `Вы набрали ${state.xp} из ${EXERCISE_META.maxXp} XP. С первой попытки: ${clean} из ${totalTasks()}. Уровень: ${getLevel(state.xp)}.`;
    els.finishMaxLine.textContent = ROBOT_LINES.finish;
    fireConfetti();
  }

  function fireConfetti() {
    const canvas = els.confetti;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const pieces = Array.from({ length: 60 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 80,
      r: 3 + Math.random() * 4,
      c: ['#3dffa8', '#d4af37', '#6157e7', '#21a038'][Math.floor(Math.random() * 4)],
      vy: 2 + Math.random() * 3,
      vx: -2 + Math.random() * 4,
    }));
    let frame = 0;
    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.y += p.vy;
        p.x += p.vx;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      frame += 1;
      if (frame < 90) requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    draw();
  }

  async function inlineSvg(container, url) {
    if (!container) return;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      container.innerHTML = await res.text();
    } catch (_) {
      container.innerHTML = `<img src="${url}" alt="">`;
    }
  }

  function loadCharacters() {
    return Promise.all([
      inlineSvg(els.bossFigure, CHAR_BOSS_SVG),
      inlineSvg(els.maxFigure, CHAR_ROBOT_SVG),
    ]);
  }

  function resetRun() {
    clearTimeout(advanceTimer);
    state = { xp: 0, missionIndex: 0, cleanCount: 0, completed: false };
    missionIndex = 0;
    saveState();
    updateHud();
  }

  function bootstrap() {
    updateHud();
    loadCharacters();
    setInterval(updateClock, 30000);

    els.brandBadge?.addEventListener('click', () => {
      const pct = getCourseProgressPct();
      const tasksDone = state.completed ? MISSIONS.length : Math.min(missionIndex, MISSIONS.length);
      showToast(`Курс: ${pct}% · задачи ${tasksDone} / ${MISSIONS.length}`);
    });

    els.btnMissionStart?.addEventListener('click', beginWorkAfterBoss);
    document.getElementById('btnHoursOk')?.addEventListener('click', (event) => {
      event.preventDefault();
      closeHoursModal();
    });
    els.hoursModal?.addEventListener('click', (event) => {
      if (event.target === els.hoursModal) closeHoursModal();
    });
    els.maxPeek?.addEventListener('click', onMaxPeekClick);
    els.leashDock?.querySelectorAll('.leash-btn').forEach((btn) => {
      btn.addEventListener('click', () => onChoice(btn.dataset.choice, btn));
    });
    document.getElementById('btnDistractionOk')?.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      closeDistractionModal();
    });
    els.distractionModal?.addEventListener('click', (event) => {
      if (event.target === els.distractionModal) closeDistractionModal();
    });

    document.getElementById('btnStart')?.addEventListener('click', () => {
      resetRun();
      startDesk();
      showBossMission();
    });

    document.getElementById('btnRetry')?.addEventListener('click', () => {
      localStorage.removeItem(STORAGE_KEY);
      location.reload();
    });

    if (!state.completed) {
      document.body.classList.add('intro-open');
      els.phaseDesk.hidden = false;
      renderWinDesktop();
      updateClock();
      lockChoices(true);
    } else {
      els.phaseIntro.hidden = true;
      document.body.classList.remove('intro-open');
      els.phaseFinish.hidden = false;
      els.finishSummary.textContent = `Вы набрали ${state.xp} из ${EXERCISE_META.maxXp} XP. С первой попытки: ${state.cleanCount || 0} из ${totalTasks()}. Уровень: ${getLevel(state.xp)}.`;
      els.finishMaxLine.textContent = ROBOT_LINES.finish;
    }
  }

  bootstrap();
})();
