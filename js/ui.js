import { DIFFICULTIES, DEFAULT_DIFFICULTY } from './config.js';

const BEST_KEY = 'wwwk.bestScore';
const FAST_KEY = 'wwwk.fastestMs';
const RECORD_PREFIX = 'wwwk.rec.';

export function createUI() {
  const $ = (id) => document.getElementById(id);
  const title = $('title');
  const hud = $('hud');
  const timer = $('timer');
  const blood = $('blood');
  const bloodFill = $('blood-fill');
  const bloodPct = $('blood-pct');
  const vignette = $('vignette');
  const cleared = $('cleared');
  const scoreEl = $('score');
  const streakPill = $('streak-pill');
  const streakText = $('streak-text');
  const mute = $('mute');
  const pauseBtn = $('pause-btn');
  const chartToggle = $('chart-toggle');
  const patientChart = $('patient-chart');
  const patientList = $('patient-list');
  const stepper = $('stepper');
  const stepPart = $('step-part');
  const stepTwist = $('step-twist');
  const stepPills = Array.from(stepper.querySelectorAll('li'));
  const coachHint = $('coach-hint');
  const coachText = $('coach-text');
  const zoomout = $('zoomout');
  const hint = $('hint');
  const tooltip = $('tooltip');
  const stamp = $('stamp');
  const stampPart = $('stamp-part');
  const stampAilment = $('stamp-ailment');
  const stampStars = $('stamp-stars');
  const stampDx = $('stamp-dx');
  const stampBonus = $('stamp-bonus');
  const pauseModal = $('pause-modal');
  const volSlider = $('vol-slider');
  const volLabel = $('vol-label');
  const chart = $('chart');
  const chartDiff = $('chart-diff');
  const chartHeadline = $('chart-headline');
  const chartSeal = $('chart-seal');
  const chartGrade = $('chart-grade');
  const chartSub = $('chart-sub');
  const chartList = $('chart-list');
  const chartStats = $('chart-stats');
  const chartRank = $('chart-rank');
  const records = $('records');
  const diffPicker = $('diff-picker');
  const diffDesc = $('diff-desc');
  const diffButtons = Array.from(diffPicker.querySelectorAll('.diff-btn'));

  let currentDiff = DEFAULT_DIFFICULTY;
  let chartOpen = true;
  let displayedScore = 0;
  let targetScore = 0;
  let scoreRaf = null;
  let coachTimer = null;
  const seenHints = new Set();

  let onStart = () => {};
  let onAgain = () => {};
  let onZoom = () => {};
  let onMute = () => {};
  let onDifficulty = () => {};
  let onPause = () => {};
  let onResume = () => {};
  let onRestart = () => {};
  let onQuit = () => {};
  let onVolume = () => {};
  let onChartPick = () => {};

  $('start').addEventListener('click', () => onStart());
  $('again').addEventListener('click', () => onAgain());
  $('chart-title').addEventListener('click', () => {
    chart.hidden = true;
    onQuit();
  });
  zoomout.addEventListener('click', () => onZoom());
  mute.addEventListener('click', () => onMute());
  pauseBtn.addEventListener('click', () => onPause());
  $('resume-btn').addEventListener('click', () => onResume());
  $('restart-btn').addEventListener('click', () => onRestart());
  $('quit-btn').addEventListener('click', () => onQuit());

  volSlider.addEventListener('input', () => {
    const val = Number(volSlider.value) || 0;
    volLabel.textContent = `${val}%`;
    onVolume(val / 100);
  });

  chartToggle.addEventListener('click', () => {
    chartOpen = !chartOpen;
    patientChart.hidden = !chartOpen;
    chartToggle.setAttribute('aria-expanded', chartOpen ? 'true' : 'false');
  });

  for (const btn of diffButtons) {
    btn.addEventListener('click', () => {
      selectDifficulty(btn.dataset.diff);
    });
  }

  function selectDifficulty(id) {
    if (!DIFFICULTIES[id]) return;
    currentDiff = id;
    for (const btn of diffButtons) {
      const active = btn.dataset.diff === id;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    }
    diffDesc.textContent = DIFFICULTIES[id].subtitle;
    paintRecords(id);
    onDifficulty(id);
  }

  function paintRecords(diffId = currentDiff) {
    const { best, fastest, stars } = readRecords(diffId);
    if (!best && !fastest && !stars) {
      records.textContent = 'No operations on file for this tier yet.';
      return;
    }
    const bits = [];
    if (best) bits.push(`Best ${best.toLocaleString()}`);
    if (fastest) bits.push(`Fastest ${formatClock(fastest / 1000)}`);
    if (stars) bits.push(`★ ${stars}/24`);
    records.textContent = bits.join('  ·  ');
  }

  function showOnceHint(key, text) {
    if (seenHints.has(key)) return;
    seenHints.add(key);
    coachText.textContent = text;
    coachHint.hidden = false;
    if (coachTimer) clearTimeout(coachTimer);
    coachTimer = setTimeout(() => {
      coachHint.hidden = true;
    }, 4500);
  }

  function animateScore() {
    if (displayedScore === targetScore) {
      scoreRaf = null;
      return;
    }
    const diff = targetScore - displayedScore;
    const step = Math.sign(diff) * Math.max(12, Math.ceil(Math.abs(diff) * 0.18));
    if (Math.abs(diff) <= Math.abs(step)) displayedScore = targetScore;
    else displayedScore += step;
    scoreEl.textContent = displayedScore.toLocaleString();
    scoreRaf = requestAnimationFrame(animateScore);
  }

  function starsMarkup(n) {
    let html = '';
    for (let i = 0; i < 3; i += 1) {
      html += i < n ? '<span>★</span>' : '<span class="star-off">★</span>';
    }
    return html;
  }

  paintRecords(currentDiff);
  $('start').focus();

  return {
    onStart(fn) { onStart = fn; },
    onAgain(fn) { onAgain = fn; },
    onZoom(fn) { onZoom = fn; },
    onMute(fn) { onMute = fn; },
    onDifficulty(fn) { onDifficulty = fn; },
    onPause(fn) { onPause = fn; },
    onResume(fn) { onResume = fn; },
    onRestart(fn) { onRestart = fn; },
    onQuit(fn) { onQuit = fn; },
    onVolume(fn) { onVolume = fn; },
    onChartPick(fn) { onChartPick = fn; },
    paintRecords,
    showTitle(diffId = currentDiff) {
      selectDifficulty(diffId);
      title.hidden = false;
      hud.hidden = true;
      patientChart.hidden = true;
      stepper.hidden = true;
      coachHint.hidden = true;
      pauseModal.hidden = true;
      zoomout.hidden = true;
      hint.hidden = true;
    },
    hideTitle() {
      title.hidden = true;
      hud.hidden = false;
      patientChart.hidden = !chartOpen;
    },
    setPaused(isPaused) {
      pauseModal.hidden = !isPaused;
      if (isPaused) $('resume-btn').focus();
    },
    setTimer(seconds) {
      timer.textContent = formatClock(seconds);
    },
    setBlood(amount) {
      const clamped = Math.max(0, Math.min(100, amount));
      bloodFill.style.width = `${clamped}%`;
      bloodPct.textContent = `${Math.round(clamped)}%`;
      blood.classList.toggle('danger', clamped >= 70);
      blood.setAttribute('aria-valuenow', String(Math.round(clamped)));
      const t = clamped / 100;
      const inner = 50 - t * 18;
      const alpha = (0.16 + t * 0.52).toFixed(3);
      const red = Math.round(30 + t * 96);
      const green = Math.round(46 - t * 32);
      const blue = Math.round(40 - t * 26);
      vignette.style.background = `radial-gradient(ellipse at center, transparent ${inner}%, rgba(${red}, ${green}, ${blue}, ${alpha}) 100%)`;
    },
    flashBlood() {
      blood.classList.remove('flash');
      void blood.offsetWidth;
      blood.classList.add('flash');
    },
    setHint(text) { hint.textContent = text; },
    setCleared(n) { cleared.textContent = `${n}/8`; },
    setScore(n) {
      if (n === 0) {
        displayedScore = 0;
        targetScore = 0;
        scoreEl.textContent = '0';
        return;
      }
      if (n !== targetScore) {
        targetScore = n;
        scoreEl.classList.remove('pop');
        void scoreEl.offsetWidth;
        scoreEl.classList.add('pop');
        if (!scoreRaf) scoreRaf = requestAnimationFrame(animateScore);
      }
    },
    setStreak(streak) {
      if (streak >= 2) {
        const mult = (1 + Math.min(3, streak - 1) * 0.25).toFixed(2).replace(/\.00$/, '');
        streakText.textContent = `${streak} CLEAN · x${mult}`;
        streakPill.hidden = false;
      } else {
        streakPill.hidden = true;
      }
    },
    setStep(stepName, cavity = null) {
      if (!stepName || !cavity) {
        stepper.hidden = true;
        return;
      }
      stepper.hidden = false;
      stepPart.textContent = `${cavity.name} — ${cavity.ailment}`;
      if (stepName === 'extract' && cavity.twist && cavity.twist.label) {
        stepTwist.textContent = cavity.twist.label;
        stepTwist.hidden = false;
      } else {
        stepTwist.hidden = true;
      }
      const order = ['cut', 'extract', 'stitch'];
      const curIdx = order.indexOf(stepName);
      stepPills.forEach((li, idx) => {
        li.classList.toggle('active', idx === curIdx);
        li.classList.toggle('done', idx < curIdx);
      });

      if (stepName === 'cut') {
        showOnceHint('cut', 'Hold on either glowing ring and trace along the dashed line.');
      } else if (stepName === 'extract') {
        showOnceHint('extract', 'Grab the object and ease it into the glowing mint tray — avoid the metal!');
      } else if (stepName === 'stitch') {
        showOnceHint('stitch', 'Drag across the glowing zigzag dots to pull the wound closed.');
      }
    },
    updatePatientChart(cavities, activeId) {
      patientList.replaceChildren();
      for (const c of cavities) {
        const li = document.createElement('li');
        if (c.done) li.className = 'done';
        else if (c.locked) li.className = 'locked';
        else if (c.id === activeId) li.className = 'active';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.disabled = c.done || c.locked;
        btn.addEventListener('click', () => onChartPick(c.id));

        const left = document.createElement('span');
        left.className = 'pc-left';

        const icon = document.createElement('span');
        icon.className = 'pc-icon';
        if (c.done) {
          icon.classList.add('done');
          icon.textContent = '✓';
        } else if (c.locked) {
          icon.classList.add('locked');
          icon.textContent = '×';
        } else if (c.stage === 'open' || c.stage === 'extracted') {
          icon.classList.add('open');
          icon.textContent = '!';
        } else {
          icon.textContent = '○';
        }

        const label = document.createElement('span');
        label.textContent = c.name;
        left.append(icon, label);

        const right = document.createElement('span');
        right.className = 'pc-stars';
        if (c.done) {
          right.textContent = '★'.repeat(c.stars || 0) + '☆'.repeat(3 - (c.stars || 0));
        } else if (c.locked) {
          right.textContent = 'Locked';
          right.style.color = '#a8998c';
        }

        btn.append(left, right);
        li.appendChild(btn);
        patientList.appendChild(li);
      }
    },
    setMuted(muted) {
      mute.textContent = muted ? 'Muted' : 'Sound';
      mute.setAttribute('aria-pressed', muted ? 'true' : 'false');
    },
    setZoomVisible(show) { zoomout.hidden = !show; },
    setHintVisible(show) { hint.hidden = !show; },
    showTooltip(text, x, y) {
      tooltip.hidden = false;
      tooltip.textContent = text;
      tooltip.style.left = `${x}px`;
      tooltip.style.top = `${y}px`;
    },
    hideTooltip() { tooltip.hidden = true; },
    showStamp(cavity, meta = {}) {
      stampPart.textContent = cavity.name;
      stampAilment.textContent = cavity.ailment;
      stampStars.innerHTML = starsMarkup(meta.stars ?? cavity.stars ?? 0);
      stampDx.textContent = `Diagnosis: ${cavity.diagnosis}`;
      if (meta.streak >= 2) {
        stampBonus.textContent = `Clean Streak x${meta.streakMult.toFixed(2).replace(/\.00$/, '')} · +${meta.pts}`;
        stampBonus.hidden = false;
      } else if (meta.pts) {
        stampBonus.textContent = `+${meta.pts} pts`;
        stampBonus.hidden = false;
      } else {
        stampBonus.hidden = true;
      }
      stamp.hidden = false;
      stamp.style.animation = 'none';
      void stamp.offsetWidth;
      stamp.style.animation = '';
    },
    hideStamp() { stamp.hidden = true; },
    showChart(data) {
      patientChart.hidden = true;
      stepper.hidden = true;
      coachHint.hidden = true;
      chartDiff.textContent = data.difficulty || 'Doctor';
      chartHeadline.textContent = data.headline;
      chartSub.textContent = data.sub;
      chartSeal.hidden = true;
      chartSeal.classList.toggle('fail', !data.won);
      chartGrade.textContent = data.rankGrade || '—';

      chartList.replaceChildren();
      const rowEls = [];
      for (const row of data.rows) {
        const li = document.createElement('li');
        if (!row.done) li.className = 'pending';
        const left = document.createElement('span');
        const mark = document.createElement('span');
        mark.className = 'mark';
        mark.textContent = row.done ? '✓' : '–';
        left.append(mark, document.createTextNode(`${row.name} — ${row.ailment}`));

        const right = document.createElement('span');
        right.className = 'row-right';
        if (row.done) {
          const starsEl = document.createElement('span');
          starsEl.className = 'row-stars';
          starsEl.textContent = '★'.repeat(row.stars || 0) + '☆'.repeat(3 - (row.stars || 0));
          const ptsEl = document.createElement('span');
          ptsEl.textContent = String(row.points);
          right.append(starsEl, ptsEl);
        }
        li.append(left, right);
        chartList.appendChild(li);
        rowEls.push(li);
      }

      chartStats.replaceChildren();
      let totalDd = null;
      for (const [label, value] of data.stats) {
        const dt = document.createElement('dt');
        dt.textContent = label;
        const dd = document.createElement('dd');
        if (label === 'Total') {
          dd.textContent = '0';
          totalDd = dd;
        } else {
          dd.textContent = value;
        }
        chartStats.append(dt, dd);
      }
      chartRank.textContent = '';
      chart.hidden = false;
      $('again').focus();

      // Stagger row reveals, count up final total, then slam the rank stamp
      rowEls.forEach((li, i) => {
        setTimeout(() => li.classList.add('shown'), 70 + i * 75);
      });

      const finalTotal = Number(data.total) || 0;
      const countStart = 70 + rowEls.length * 75;
      setTimeout(() => {
        const t0 = performance.now();
        const dur = 520;
        function tickTotal(now) {
          const u = Math.min(1, (now - t0) / dur);
          const eased = 1 - Math.pow(1 - u, 3);
          if (totalDd) totalDd.textContent = Math.round(finalTotal * eased).toLocaleString();
          if (u < 1) requestAnimationFrame(tickTotal);
          else {
            chartRank.textContent = data.rank;
            chartSeal.hidden = false;
            chartSeal.style.animation = 'none';
            void chartSeal.offsetWidth;
            chartSeal.style.animation = '';
          }
        }
        requestAnimationFrame(tickTotal);
      }, countStart);
    },
    hideChart() {
      chart.hidden = true;
      patientChart.hidden = !chartOpen;
    },
  };
}

export function readRecords(diffId = DEFAULT_DIFFICULTY) {
  try {
    const raw = localStorage.getItem(RECORD_PREFIX + diffId);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        best: Number(parsed.best) || 0,
        fastest: Number(parsed.fastest) || 0,
        stars: Number(parsed.stars) || 0,
      };
    }
    if (diffId === 'doctor') {
      return {
        best: Number(localStorage.getItem(BEST_KEY)) || 0,
        fastest: Number(localStorage.getItem(FAST_KEY)) || 0,
        stars: 0,
      };
    }
    return { best: 0, fastest: 0, stars: 0 };
  } catch {
    return { best: 0, fastest: 0, stars: 0 };
  }
}

export function saveWin(diffId, score, elapsedMs, stars = 0) {
  try {
    const prev = readRecords(diffId);
    const next = {
      best: Math.max(prev.best, score),
      fastest: (!prev.fastest || elapsedMs < prev.fastest) ? Math.round(elapsedMs) : prev.fastest,
      stars: Math.max(prev.stars, stars),
    };
    localStorage.setItem(RECORD_PREFIX + diffId, JSON.stringify(next));
  } catch {
    // Private mode and locked-down browsers can refuse storage.
  }
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function rankFor(total) {
  if (total >= 15000) return { grade: 'S', title: 'Chief of Psychosomatic Medicine' };
  if (total >= 11500) return { grade: 'A', title: 'Board Certified' };
  if (total >= 8000) return { grade: 'B', title: 'Shaky Intern' };
  return { grade: 'C', title: 'WebMD Graduate' };
}
