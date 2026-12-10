const BEST_KEY = 'wwwk.bestScore';
const FAST_KEY = 'wwwk.fastestMs';

export function createUI() {
  const $ = (id) => document.getElementById(id);
  const title = $('title');
  const hud = $('hud');
  const timer = $('timer');
  const blood = $('blood');
  const bloodFill = $('blood-fill');
  const vignette = $('vignette');
  const cleared = $('cleared');
  const score = $('score');
  const mute = $('mute');
  const zoomout = $('zoomout');
  const hint = $('hint');
  const tooltip = $('tooltip');
  const stamp = $('stamp');
  const stampPart = $('stamp-part');
  const stampAilment = $('stamp-ailment');
  const stampDx = $('stamp-dx');
  const chart = $('chart');
  const chartHeadline = $('chart-headline');
  const chartSub = $('chart-sub');
  const chartList = $('chart-list');
  const chartStats = $('chart-stats');
  const chartRank = $('chart-rank');
  const records = $('records');

  let onStart = () => {};
  let onAgain = () => {};
  let onZoom = () => {};
  let onMute = () => {};

  $('start').addEventListener('click', () => onStart());
  $('again').addEventListener('click', () => onAgain());
  zoomout.addEventListener('click', () => onZoom());
  mute.addEventListener('click', () => onMute());

  function paintRecords() {
    const { best, fastest } = readRecords();
    if (!best && !fastest) {
      records.textContent = 'No operations on file. The chart is blank.';
      return;
    }
    const bits = [];
    if (best) bits.push(`Best score ${best}`);
    if (fastest) bits.push(`Fastest cure ${formatClock(fastest / 1000)}`);
    records.textContent = bits.join('  ·  ');
  }

  paintRecords();
  $('start').focus();

  return {
    onStart(fn) { onStart = fn; },
    onAgain(fn) { onAgain = fn; },
    onZoom(fn) { onZoom = fn; },
    onMute(fn) { onMute = fn; },
    paintRecords,
    showTitle() {
      paintRecords();
      title.hidden = false;
      hud.hidden = true;
      zoomout.hidden = true;
      hint.hidden = true;
    },
    hideTitle() {
      title.hidden = true;
      hud.hidden = false;
    },
    setTimer(seconds) {
      timer.textContent = formatClock(seconds);
    },
    setBlood(amount) {
      const clamped = Math.max(0, Math.min(100, amount));
      bloodFill.style.width = `${clamped}%`;
      blood.classList.toggle('danger', clamped >= 70);
      blood.setAttribute('aria-valuenow', String(Math.round(clamped)));
      const t = clamped / 100;
      const inner = 50 - t * 18;
      const alpha = (0.18 + t * 0.5).toFixed(3);
      const red = Math.round(32 + t * 90);
      const green = Math.round(48 - t * 32);
      const blue = Math.round(42 - t * 26);
      vignette.style.background = `radial-gradient(ellipse at center, transparent ${inner}%, rgba(${red}, ${green}, ${blue}, ${alpha}) 100%)`;
    },
    flashBlood() {
      blood.classList.remove('flash');
      void blood.offsetWidth;
      blood.classList.add('flash');
    },
    setHint(text) { hint.textContent = text; },
    setCleared(n) { cleared.textContent = `${n}/8`; },
    setScore(n) { score.textContent = String(n); },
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
    showStamp(cavity) {
      stampPart.textContent = cavity.name;
      stampAilment.textContent = cavity.ailment;
      stampDx.textContent = `Diagnosis: ${cavity.diagnosis}`;
      stamp.hidden = false;
      stamp.style.animation = 'none';
      void stamp.offsetWidth;
      stamp.style.animation = '';
    },
    hideStamp() { stamp.hidden = true; },
    showChart(data) {
      chartHeadline.textContent = data.headline;
      chartSub.textContent = data.sub;
      chartList.replaceChildren();
      for (const row of data.rows) {
        const li = document.createElement('li');
        if (!row.done) li.className = 'pending';
        const left = document.createElement('span');
        const mark = document.createElement('span');
        mark.className = 'mark';
        mark.textContent = row.done ? '✓' : '–';
        left.append(mark, document.createTextNode(`${row.name} — ${row.ailment}`));
        const right = document.createElement('span');
        right.textContent = row.done ? String(row.points) : '';
        li.append(left, right);
        chartList.appendChild(li);
      }
      chartStats.replaceChildren();
      for (const [label, value] of data.stats) {
        const dt = document.createElement('dt');
        dt.textContent = label;
        const dd = document.createElement('dd');
        dd.textContent = value;
        chartStats.append(dt, dd);
      }
      chartRank.textContent = data.rank;
      chart.hidden = false;
      $('again').focus();
    },
    hideChart() { chart.hidden = true; },
  };
}

export function readRecords() {
  try {
    return {
      best: Number(localStorage.getItem(BEST_KEY)) || 0,
      fastest: Number(localStorage.getItem(FAST_KEY)) || 0,
    };
  } catch {
    return { best: 0, fastest: 0 };
  }
}

export function saveWin(score, elapsedMs) {
  try {
    const prev = readRecords();
    if (score > prev.best) localStorage.setItem(BEST_KEY, String(score));
    if (!prev.fastest || elapsedMs < prev.fastest) {
      localStorage.setItem(FAST_KEY, String(Math.round(elapsedMs)));
    }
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
  if (total >= 14000) return { grade: 'S', title: 'Chief of Psychosomatic Medicine' };
  if (total >= 11000) return { grade: 'A', title: 'Board Certified' };
  if (total >= 8000) return { grade: 'B', title: 'Shaky Intern' };
  return { grade: 'C', title: 'WebMD Graduate' };
}
