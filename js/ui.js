import { DIFFICULTIES, DEFAULT_DIFFICULTY, PART_PAR } from './config.js';

const RECORD_PREFIX = 'wwwk.secondOpinion.v1.';

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}

function starCount(row) {
  return row.stars ?? row.awards?.filter(Boolean).length ?? 0;
}

function notes(row) {
  const { finding, objection, objective } = row.proc ?? row;
  const block = node('span', 'notes');
  if (finding) block.append(node('span', 'finding', finding));
  if (objection) block.append(node('span', 'objection', `Kieran: “${objection}”`));
  const awards = node('span', 'awards');
  const titles = ['Clean', objective || 'Signature', 'Under par'];
  titles.forEach((title, i) => {
    const earned = row.awards?.[i] ?? (i < starCount(row));
    const star = node('span', earned ? 'earned' : '', `${earned ? '★' : '☆'} ${title}`);
    star.setAttribute('aria-label', `${title}: ${earned ? 'earned' : 'missed'}`);
    awards.append(star);
  });
  block.append(awards);
  return block;
}

// The same filing entry can be reopened in the clipboard and the final report.
function filedCase(row, report = false) {
  const details = node('details');
  const summary = node('summary');
  const count = starCount(row);
  const result = node('span', 'result', '★'.repeat(count) + '☆'.repeat(3 - count));
  result.setAttribute('aria-label', `${count} of 3 stars`);
  summary.append(node('strong', '', row.name), result);
  if (report) summary.append(node('span', 'points', row.points.toLocaleString()));
  const content = node('div', 'file-entry');
  content.append(node('span', 'complaint', `Complaint: ${row.ailment}`), notes(row));
  details.append(summary, content);
  return details;
}

export function createUI() {
  const $ = (id) => document.getElementById(id);
  const title = $('title');
  const play = $('play');
  const hud = $('hud');
  const blood = $('blood');
  const score = $('score');
  const chartToggle = $('chart-toggle');
  const patientChart = $('patient-chart');
  const patientList = $('patient-list');
  const stepper = $('stepper');
  const hint = $('hint');
  const tooltip = $('tooltip');
  const stamp = $('stamp');
  const finale = $('finale');
  const pause = $('pause-modal');
  const recovery = $('recovery');
  const chart = $('chart');
  const diffButtons = [...$('diff-picker').querySelectorAll('[data-diff]')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let currentDiff = DEFAULT_DIFFICULTY;
  let targetScore = 0;
  let displayedScore = 0;
  let scoreRaf = 0;
  let lastBlood = -1;
  let onStart, onAgain, onZoom, onMute, onDifficulty, onPause, onResume, onRestart;
  let onQuit, onVolume, onChartPick, onRecovery, onSkip, onRoute;

  $('start').addEventListener('click', () => onStart?.());
  $('again').addEventListener('click', () => onAgain?.());
  $('chart-title').addEventListener('click', () => onQuit?.());
  $('zoomout').addEventListener('click', () => onZoom?.());
  $('mute').addEventListener('click', () => onMute?.());
  $('pause-btn').addEventListener('click', () => onPause?.());
  $('resume-btn').addEventListener('click', () => onResume?.());
  $('restart-btn').addEventListener('click', () => onRestart?.());
  $('quit-btn').addEventListener('click', () => onQuit?.());
  $('retry').addEventListener('click', () => onRecovery?.(true));
  $('end-run').addEventListener('click', () => onRecovery?.(false));
  stamp.addEventListener('click', () => onSkip?.());
  finale.addEventListener('click', () => onSkip?.());
  for (const btn of $('routes').querySelectorAll('button')) {
    btn.addEventListener('click', () => onRoute?.(btn.dataset.route));
  }
  // Modal state belongs to the game, including Escape and mobile back.
  recovery.addEventListener('cancel', (event) => event.preventDefault());
  pause.addEventListener('cancel', (event) => {
    event.preventDefault();
    onResume?.();
  });
  $('vol-slider').addEventListener('input', (event) => {
    const val = Number(event.target.value);
    $('vol-label').textContent = `${val}%`;
    onVolume?.(val / 100);
  });
  chartToggle.addEventListener('click', () => showFile(patientChart.hidden));

  title.addEventListener('keydown', (event) => {
    // A focused button gets its native Enter click, not the global shortcut too.
    if (event.key === 'Enter' && event.target.matches('button')) event.stopPropagation();
  });
  diffButtons.forEach((btn, i) => {
    btn.addEventListener('click', () => selectDifficulty(btn.dataset.diff));
    btn.addEventListener('keydown', (event) => {
      const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[event.key];
      if (!delta) return;
      event.preventDefault();
      const next = diffButtons[(i + delta + diffButtons.length) % diffButtons.length];
      selectDifficulty(next.dataset.diff);
      next.focus();
    });
  });

  function selectDifficulty(id) {
    if (!DIFFICULTIES[id]) return;
    currentDiff = id;
    for (const btn of diffButtons) {
      const active = btn.dataset.diff === id;
      btn.setAttribute('aria-checked', String(active));
      btn.tabIndex = active ? 0 : -1;
    }
    $('diff-desc').textContent = DIFFICULTIES[id].subtitle;
    paintRecords(id);
    onDifficulty?.(id);
  }

  function paintRecords(id = currentDiff) {
    const { best, fastest, stars } = readRecords(id);
    const bits = [];
    if (best) bits.push(`Best ${best.toLocaleString()}`);
    if (fastest) bits.push(`Fastest ${formatClock(fastest / 1000)}`);
    if (stars) bits.push(`★ ${stars}/24`);
    $('records').textContent = bits.join(' · ') || 'No successful operations on file.';
  }

  function showFile(visible) {
    patientChart.hidden = !visible;
    chartToggle.setAttribute('aria-expanded', String(visible));
  }

  function updatePatientChart(cavities, activeId) {
    const overview = activeId == null;
    chartToggle.hidden = !overview;
    showFile(overview && title.hidden && chart.hidden && stamp.hidden && finale.hidden);
    if (!overview) return;

    // Keep the live choices above past paperwork, even on a short screen.
    const pending = cavities.filter(c => !c.done).sort((a, b) => a.proc.round - b.proc.round);
    const available = pending.filter(c => !c.locked);
    const current = available[0] ?? pending[0];
    $('round').textContent = current?.id === 'head' ? 'Finale' : current ? `Round ${current.proc.round}` : 'Closed';
    $('round-title').textContent = current?.proc.roundTitle ?? 'All cases filed';
    $('round-action').textContent = current?.resume ? 'Resume your unfinished case.' :
      available.length > 1 ? 'Choose a case. Any order.' :
      available.length ? 'Select the remaining case.' : 'Awaiting sign-off.';

    patientList.replaceChildren();
    for (const c of available) {
      const li = node('li', c.resume ? 'resume' : 'available');
      const btn = node('button');
      btn.type = 'button';
      const par = PART_PAR[c.id] * DIFFICULTIES[currentDiff].parMult;
      btn.title = `★ Clean handling · ★ ${c.proc.objective} · ★ ${Number(par.toFixed(2))}s`;
      btn.addEventListener('click', () => onChartPick?.(c.id));
      const info = node('span');
      info.append(node('strong', '', c.name), node('span', 'complaint', c.ailment));
      btn.append(info, node('span', 'pick', c.resume ? 'Resume →' : 'Open →'));
      li.append(btn);
      patientList.append(li);
    }
    for (const c of cavities.filter(c => c.done)) {
      const li = node('li', 'done');
      li.append(filedCase(c));
      patientList.append(li);
    }
    for (const c of pending.filter(c => c.locked)) {
      const li = node('li', 'locked');
      const status = c.id === 'head' ? 'Finale' : `R${c.proc.round}`;
      li.append(node('span', '', c.name), node('small', '', `Locked · ${status}`));
      patientList.append(li);
    }
    patientList.scrollTop = 0;
  }

  function setStep(stepName, cavity) {
    stepper.hidden = !stepName || !cavity;
    if (stepper.hidden) return;
    $('step-part').textContent = cavity.name;
    const { steps } = cavity.proc;
    const current = steps.indexOf(stepName);
    const pills = steps.map((step, i) => {
      const li = node('li', i === current ? 'active' : '', step[0].toUpperCase() + step.slice(1));
      li.dataset.step = step;
      if (i === current) li.setAttribute('aria-current', 'step');
      if (i < current) li.className = 'done';
      return li;
    });
    $('step-pills').replaceChildren(...pills);
  }

  function animateScore() {
    const diff = targetScore - displayedScore;
    const step = Math.max(12, Math.ceil(Math.abs(diff) * 0.18));
    displayedScore = Math.abs(diff) <= step ? targetScore : displayedScore + Math.sign(diff) * step;
    score.textContent = displayedScore.toLocaleString();
    scoreRaf = displayedScore === targetScore ? 0 : requestAnimationFrame(animateScore);
  }

  function showStamp(cavity, meta = {}) {
    showFile(false);
    $('stamp-part').textContent = cavity.name;
    $('stamp-notes').replaceChildren(notes(cavity));
    const bits = [`${meta.stars ?? starCount(cavity)}/3 ★`];
    if (meta.pts != null) bits.push(`+${meta.pts.toLocaleString()} pts`);
    if (meta.streak >= 2) bits.push(`${meta.streak} clean${meta.streakMult ? ` ×${meta.streakMult}` : ''}`);
    $('stamp-bonus').textContent = bits.join(' · ');
    stamp.hidden = false;
  }

  function showChart(data) {
    showFile(false);
    play.hidden = true;
    stamp.hidden = finale.hidden = true;
    $('chart-diff').textContent = data.difficulty || 'Doctor';
    $('chart-headline').textContent = data.headline;
    $('chart-sub').textContent = data.sub;
    $('chart-seal').classList.toggle('fail', !data.won);
    $('chart-grade').textContent = data.rankGrade || '—';
    $('chart-rank').textContent = data.rank;
    const list = $('chart-list');
    list.replaceChildren();
    data.rows.forEach((row, i) => {
      const li = node('li', row.done ? 'done' : 'pending');
      if (row.done) li.append(filedCase(row, true));
      else li.append(node('span', '', row.name), node('small', '', 'Unresolved'));
      li.style.setProperty('--row', i);
      list.append(li);
    });
    const stats = $('chart-stats');
    stats.replaceChildren();
    for (const [label, value] of data.stats) {
      const total = label === 'Total';
      const text = total && data.total != null ? data.total.toLocaleString() : value;
      stats.append(node('dt', total ? 'total' : '', label), node('dd', total ? 'total' : '', text));
    }
    // CSS handles the entire reveal; leaving the report cancels it synchronously.
    chart.hidden = false;
    chart.scrollTop = 0;
    $('again').focus({ preventScroll: true });
  }

  selectDifficulty(DEFAULT_DIFFICULTY);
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
    onRecovery(fn) { onRecovery = fn; },
    onSkip(fn) { onSkip = fn; },
    onRoute(fn) { onRoute = fn; },
    paintRecords, updatePatientChart, setStep, showStamp, showChart,
    showTitle(diffId = currentDiff) {
      selectDifficulty(diffId);
      title.hidden = false;
      title.scrollTop = 0;
      play.hidden = chart.hidden = hud.hidden = true;
      stamp.hidden = finale.hidden = tooltip.hidden = true;
      $('routes').hidden = $('zoomout').hidden = hint.hidden = stepper.hidden = true;
      pause.close();
      recovery.close();
      showFile(false);
      $('vignette').style.background = '';
      lastBlood = -1;
    },
    hideTitle() {
      title.hidden = true;
      play.hidden = hud.hidden = false;
    },
    setPaused(paused) {
      if (paused) pause.showModal();
      else pause.close();
    },
    setRecovery(cavity, reason = '') {
      if (!cavity) {
        recovery.close();
        return;
      }
      $('incident-part').textContent = cavity.name;
      $('incident').textContent = reason;
      recovery.showModal();
    },
    setCoverUsed(used) {
      $('cover').textContent = used ? 'Used' : '1 left';
      $('cover').classList.toggle('used', used);
    },
    setRoutes(cavity) { $('routes').hidden = !cavity; },
    setFinale(visible) {
      if (visible) {
        showFile(false);
        stamp.hidden = true;
      }
      finale.hidden = !visible;
    },
    setTimer(seconds) {
      const value = formatClock(seconds);
      if ($('timer').textContent !== value) $('timer').textContent = value;
    },
    setBlood(amount) {
      const clamped = Math.max(0, Math.min(100, amount));
      if (clamped === lastBlood) return;
      lastBlood = clamped;
      $('blood-fill').style.width = `${clamped}%`;
      $('blood-pct').textContent = `${Math.round(clamped)}%`;
      blood.classList.toggle('danger', clamped >= 70);
      blood.setAttribute('aria-valuenow', String(Math.round(clamped)));
      const t = clamped / 100;
      const edge = `rgba(${Math.round(30 + t * 96)}, ${Math.round(46 - t * 32)}, ${Math.round(40 - t * 26)}, ${0.16 + t * 0.52})`;
      $('vignette').style.background = `radial-gradient(ellipse at center, transparent ${50 - t * 18}%, ${edge} 100%)`;
    },
    flashBlood() {
      blood.classList.remove('flash');
      void blood.offsetWidth;
      blood.classList.add('flash');
    },
    setHint(text) { if (hint.textContent !== text) hint.textContent = text; },
    setCleared(n) {
      if ($('cleared').textContent !== `${n}/8`) $('cleared').textContent = `${n}/8`;
    },
    setScore(n) {
      if (targetScore === n) return;
      targetScore = n;
      if (n === 0 || reducedMotion.matches) {
        cancelAnimationFrame(scoreRaf);
        scoreRaf = 0;
        displayedScore = n;
        score.textContent = n.toLocaleString();
      } else if (!scoreRaf) animateScore();
    },
    setStreak(streak) {
      const pill = $('streak-pill');
      pill.hidden = streak < 2;
      if (streak >= 2) pill.textContent = `${streak} clean · ×${1 + Math.min(3, streak - 1) * 0.25}`;
    },
    setMuted(muted) {
      $('mute').textContent = muted ? 'Muted' : 'Sound';
      $('mute').setAttribute('aria-pressed', String(muted));
    },
    setZoomVisible(show) { $('zoomout').hidden = !show; },
    setHintVisible(show) { hint.hidden = !show; },
    showTooltip(text, x, y) {
      if (tooltip.textContent !== text) tooltip.textContent = text;
      tooltip.hidden = false;
      tooltip.style.left = `${x}px`;
      tooltip.style.top = `${y}px`;
    },
    hideTooltip() { tooltip.hidden = true; },
    hideStamp() { stamp.hidden = true; },
    hideChart() {
      chart.hidden = true;
      play.hidden = !title.hidden;
    },
  };
}

export function readRecords(diffId = DEFAULT_DIFFICULTY) {
  try {
    const record = JSON.parse(localStorage.getItem(RECORD_PREFIX + diffId));
    return {
      best: Number(record?.best) || 0,
      fastest: Number(record?.fastest) || 0,
      stars: Number(record?.stars) || 0,
    };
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

export function rankFor(total, coverUsed = false) {
  if (!coverUsed && total >= 17000) return { grade: 'S', title: 'Chief of Psychosomatic Medicine' };
  if (total >= 11500) return { grade: 'A', title: 'Board Certified' };
  if (total >= 8000) return { grade: 'B', title: 'Shaky Intern' };
  return { grade: 'C', title: 'WebMD Graduate' };
}
