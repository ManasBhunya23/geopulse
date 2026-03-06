// ── projections.js ──────────────────────────────────────────────────
// Loads india_tfr_final_projections.json and renders:
//   1. Interactive D3 time series chart per state
//   2. All-states sortable table
//   3. Hero stats

// ── State ────────────────────────────────────────────────────────────
let allStates    = [];
let currentState = null;
let currentModel = 'Polynomial';
let showCI       = true;
let showMilestone= true;
let sortCol      = 'yr_severe';
let sortAsc      = true;

// Model data loaded from all three CSVs (if available) — fallback to JSON
let linearData   = {};
let polyData     = {};
let expData      = {};

// ── Constants ────────────────────────────────────────────────────────
const REPLACEMENT = 2.1;
const SEVERE      = 1.5;
const FLOOR       = 0.8;

const MODEL_COLORS = {
  Polynomial:  '#C84B31',
  Linear:      '#2563A8',
  Exponential: '#1A6B3C',
};

// ── Load data ────────────────────────────────────────────────────────
async function loadData() {
  try {
    const res  = await fetch('./india_tfr_final_projections.json');
    if (!res.ok) throw new Error('india_tfr_final_projections.json not found');
    const text = await res.text();
    const data = JSON.parse(text.replace(/\bNaN\b/g, 'null'));

    allStates = data.states;

    // Populate state selector
    const sel = document.getElementById('state-select');
    allStates
      .slice()
      .sort((a,b) => a.state.localeCompare(b.state))
      .forEach(s => {
        const opt = document.createElement('option');
        opt.value = s.state;
        opt.textContent = s.state.replace(' (Ut)', ' ·UT');
        sel.appendChild(opt);
      });

    // Default to Kerala — it has the recovery story
    sel.value = 'Kerala';
    currentState = allStates.find(s => s.state === 'Kerala') || allStates[0];

    buildHeroStats();
    buildTable();
    drawChart();

  } catch(err) {
    console.error(err);
    document.getElementById('proj-chart').innerHTML =
      `<div style="padding:3rem;font-family:monospace;font-size:0.8rem;color:#C84B31">
        ⚠ ${err.message}<br/><br/>
        Make sure india_tfr_final_projections.json is in Geopulse_Website/
      </div>`;
  }
}

// ── Hero stats ───────────────────────────────────────────────────────
function buildHeroStats() {
  const severe2030 = allStates.filter(s =>
    s.yr_severe !== null && s.yr_severe <= 2030).length;

  const recovering = allStates.filter(s =>
    s.proj_2026 !== null && s.nfhs5 !== null && s.proj_2026 > s.nfhs5).length;

  const above2026 = allStates.filter(s =>
    s.proj_2026 !== null && s.proj_2026 >= REPLACEMENT).length;

  const bihar = allStates.find(s => s.state === 'Bihar');

  document.getElementById('stat-severe').textContent     = severe2030;
  document.getElementById('stat-recovering').textContent = recovering;
  document.getElementById('stat-above').textContent      = above2026;
  document.getElementById('stat-bihar').textContent      = bihar ? bihar.proj_2026.toFixed(2) : '—';
}

// ── Chart ─────────────────────────────────────────────────────────────
function drawChart() {
  const container = document.getElementById('proj-chart');
  container.innerHTML = '';

  const s = currentState;
  if (!s) return;

  const W = container.clientWidth  || 680;
  const H = 420;
  const margin = { top: 30, right: 60, bottom: 50, left: 52 };
  const iW = W - margin.left - margin.right;
  const iH = H - margin.top  - margin.bottom;

  const svg = d3.select('#proj-chart')
    .append('svg')
    .attr('viewBox', `0 0 ${W} ${H}`)
    .attr('preserveAspectRatio', 'xMidYMid meet');

  const g = svg.append('g')
    .attr('transform', `translate(${margin.left},${margin.top})`);

  // ── Data for current model ────────────────────────────────────────
  const obsYears = s.obs_years   || [2006, 2016, 2021];
  const obsTFR   = s.obs_tfr     || [s.nfhs3, s.nfhs4, s.nfhs5].filter(v => v != null);
  const projYears= s.proj_years  || [];
  const projCurve= s.proj_curve  || [];
  const ciLo     = s.ci_lo       || [];
  const ciHi     = s.ci_hi       || [];

  // Year extent
  const allYears = [...obsYears, ...projYears];
  const yMin = Math.max(FLOOR - 0.1, Math.min(...obsTFR, ...projCurve, ...ciLo) - 0.2);
  const yMax = Math.max(...obsTFR, ...projCurve, ...ciHi) + 0.35;

  // ── Scales ───────────────────────────────────────────────────────
  const xScale = d3.scaleLinear()
    .domain([2004, 2047])
    .range([0, iW]);

  const yScale = d3.scaleLinear()
    .domain([Math.max(FLOOR - 0.05, yMin), yMax])
    .range([iH, 0]);

  // ── Grid lines ───────────────────────────────────────────────────
  g.selectAll('.grid-y')
    .data(yScale.ticks(6))
    .join('line')
    .attr('class', 'grid-y')
    .attr('x1', 0).attr('x2', iW)
    .attr('y1', d => yScale(d)).attr('y2', d => yScale(d))
    .attr('stroke', '#D4CEBC').attr('stroke-width', 0.5).attr('opacity', 0.6);

  // ── Threshold lines ───────────────────────────────────────────────
  [
    { val: REPLACEMENT, color: '#C84B31', label: 'Replacement 2.1' },
    { val: SEVERE,      color: '#9333EA', label: 'Severe 1.5'       },
  ].forEach(t => {
    g.append('line')
      .attr('x1', 0).attr('x2', iW)
      .attr('y1', yScale(t.val)).attr('y2', yScale(t.val))
      .attr('stroke', t.color).attr('stroke-width', 1)
      .attr('stroke-dasharray', '4 3').attr('opacity', 0.5);
    g.append('text')
      .attr('x', iW + 4).attr('y', yScale(t.val) + 4)
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-size', 9).attr('fill', t.color).attr('opacity', 0.8)
      .text(t.val);
  });

  // ── NFHS-5 vertical line ─────────────────────────────────────────
  g.append('line')
    .attr('x1', xScale(2021)).attr('x2', xScale(2021))
    .attr('y1', 0).attr('y2', iH)
    .attr('stroke', '#6B7280').attr('stroke-width', 0.8)
    .attr('stroke-dasharray', '3 3').attr('opacity', 0.4);
  g.append('text')
    .attr('x', xScale(2021) + 4).attr('y', 14)
    .attr('font-family', 'JetBrains Mono, monospace')
    .attr('font-size', 8).attr('fill', '#6B7280').attr('opacity', 0.6)
    .text('NFHS-5');

  // ── NFHS-6 estimate line ──────────────────────────────────────────
  g.append('line')
    .attr('x1', xScale(2026)).attr('x2', xScale(2026))
    .attr('y1', 0).attr('y2', iH)
    .attr('stroke', '#6B7280').attr('stroke-width', 0.6)
    .attr('stroke-dasharray', '2 4').attr('opacity', 0.3);
  g.append('text')
    .attr('x', xScale(2026) + 4).attr('y', 14)
    .attr('font-family', 'JetBrains Mono, monospace')
    .attr('font-size', 8).attr('fill', '#6B7280').attr('opacity', 0.4)
    .text('est. 2026');

  const modelColor = MODEL_COLORS[currentModel] || '#C84B31';

  // ── CI band ───────────────────────────────────────────────────────
  if (showCI && ciLo.length > 0 && ciHi.length > 0) {
    const areaData = projYears.map((y, i) => ({ y, lo: ciLo[i], hi: ciHi[i] }))
      .filter(d => d.lo != null && d.hi != null);

    const area = d3.area()
      .x(d => xScale(d.y))
      .y0(d => yScale(Math.max(FLOOR - 0.05, d.lo)))
      .y1(d => yScale(d.hi))
      .curve(d3.curveCatmullRom);

    g.append('path')
      .datum(areaData)
      .attr('d', area)
      .attr('fill', modelColor)
      .attr('opacity', 0.12);
  }

  // ── Projection line (dashed, starts at 2021) ──────────────────────
  const futureData = projYears
    .map((y, i) => ({ y, v: projCurve[i] }))
    .filter(d => d.y >= 2021 && d.v != null);

  const lineGen = d3.line()
    .x(d => xScale(d.y))
    .y(d => yScale(d.v))
    .curve(d3.curveCatmullRom);

  g.append('path')
    .datum(futureData)
    .attr('d', lineGen)
    .attr('fill', 'none')
    .attr('stroke', modelColor)
    .attr('stroke-width', 2.5)
    .attr('stroke-dasharray', '6 3')
    .attr('opacity', 0.9);

  // Fit line through observed range
  const pastData = projYears
    .map((y, i) => ({ y, v: projCurve[i] }))
    .filter(d => d.y <= 2021 && d.v != null);

  g.append('path')
    .datum(pastData)
    .attr('d', lineGen)
    .attr('fill', 'none')
    .attr('stroke', modelColor)
    .attr('stroke-width', 1.8)
    .attr('opacity', 0.35);

  // ── 2026 projection diamond ───────────────────────────────────────
  const proj26idx = projYears.indexOf(2026);
  if (proj26idx !== -1 && projCurve[proj26idx] != null) {
    g.append('path')
      .attr('d', d3.symbol().type(d3.symbolDiamond).size(80)())
      .attr('transform', `translate(${xScale(2026)},${yScale(projCurve[proj26idx])})`)
      .attr('fill', modelColor)
      .attr('stroke', '#F7F4EE')
      .attr('stroke-width', 1.5);
  }

  // ── Milestone markers ─────────────────────────────────────────────
  if (showMilestone) {
    const milestones = [
      { yr: s.yr_replacement, color: '#C84B31', label: 'Replacement', tfr: REPLACEMENT },
      { yr: s.yr_severe,      color: '#9333EA', label: 'Severe',      tfr: SEVERE      },
    ];

    milestones.forEach(m => {
      if (!m.yr || m.yr > 2046) return;
      g.append('line')
        .attr('x1', xScale(m.yr)).attr('x2', xScale(m.yr))
        .attr('y1', 0).attr('y2', iH)
        .attr('stroke', m.color).attr('stroke-width', 1)
        .attr('stroke-dasharray', '3 3').attr('opacity', 0.5);
      g.append('circle')
        .attr('cx', xScale(m.yr))
        .attr('cy', yScale(m.tfr))
        .attr('r', 5)
        .attr('fill', m.color)
        .attr('stroke', '#F7F4EE')
        .attr('stroke-width', 1.5);
      g.append('text')
        .attr('x', xScale(m.yr) + 5)
        .attr('y', yScale(m.tfr) - 8)
        .attr('font-family', 'JetBrains Mono, monospace')
        .attr('font-size', 8).attr('fill', m.color)
        .text(`${m.label} ${m.yr}`);
    });
  }

  // ── Observed data points ──────────────────────────────────────────
  const obsPairs = obsYears.map((y, i) => ({ y, v: obsTFR[i] }))
    .filter(d => d.v != null);

  g.selectAll('.obs-dot')
    .data(obsPairs)
    .join('circle')
    .attr('class', 'obs-dot')
    .attr('cx', d => xScale(d.y))
    .attr('cy', d => yScale(d.v))
    .attr('r', 5)
    .attr('fill', '#0D1117')
    .attr('stroke', '#F7F4EE')
    .attr('stroke-width', 1.5)
    .append('title')
    .text(d => `${d.y}: TFR ${d.v}`);

  // ── NFHS round labels ─────────────────────────────────────────────
  const roundLabels = { 2006: 'NFHS-3', 2016: 'NFHS-4', 2021: 'NFHS-5' };
  obsPairs.forEach(d => {
    if (roundLabels[d.y]) {
      g.append('text')
        .attr('x', xScale(d.y))
        .attr('y', yScale(d.v) - 10)
        .attr('text-anchor', 'middle')
        .attr('font-family', 'JetBrains Mono, monospace')
        .attr('font-size', 7.5)
        .attr('fill', '#6B7280')
        .text(`${roundLabels[d.y]}: ${d.v}`);
    }
  });

  // ── Axes ─────────────────────────────────────────────────────────
  const xAxis = d3.axisBottom(xScale)
    .tickValues([2006, 2016, 2021, 2026, 2030, 2035, 2040, 2045])
    .tickFormat(d3.format('d'));

  const yAxis = d3.axisLeft(yScale).ticks(6);

  g.append('g')
    .attr('transform', `translate(0,${iH})`)
    .call(xAxis)
    .call(a => a.select('.domain').attr('stroke', '#D4CEBC'))
    .call(a => a.selectAll('text')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-size', 9).attr('fill', '#6B7280'));

  g.append('g')
    .call(yAxis)
    .call(a => a.select('.domain').attr('stroke', '#D4CEBC'))
    .call(a => a.selectAll('text')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-size', 9).attr('fill', '#6B7280'));

  // Axis labels
  g.append('text')
    .attr('x', iW / 2).attr('y', iH + 42)
    .attr('text-anchor', 'middle')
    .attr('font-family', 'DM Sans, sans-serif')
    .attr('font-size', 10).attr('fill', '#6B7280')
    .text('Year');

  g.append('text')
    .attr('transform', 'rotate(-90)')
    .attr('x', -iH / 2).attr('y', -38)
    .attr('text-anchor', 'middle')
    .attr('font-family', 'DM Sans, sans-serif')
    .attr('font-size', 10).attr('fill', '#6B7280')
    .text('Total Fertility Rate');

  // Model label top-right
  g.append('text')
    .attr('x', iW).attr('y', -10)
    .attr('text-anchor', 'end')
    .attr('font-family', 'JetBrains Mono, monospace')
    .attr('font-size', 9).attr('fill', modelColor).attr('font-weight', 600)
    .text(`${currentModel} Model`);

  updateInfoCard();
}

// ── Info card ─────────────────────────────────────────────────────────
function updateInfoCard() {
  const s = currentState;
  if (!s) return;

  document.getElementById('info-state-name').textContent =
    s.state.replace(' (Ut)', ' ·UT');
  document.getElementById('info-model-name').textContent =
    `${currentModel} Regression · RMSE ${s.best_rmse ?? '—'}`;
  document.getElementById('info-nfhs3').textContent  = s.nfhs3  ?? '—';
  document.getElementById('info-nfhs4').textContent  = s.nfhs4  ?? '—';
  document.getElementById('info-nfhs5').textContent  = s.nfhs5  ?? '—';
  document.getElementById('info-proj26').textContent = s.proj_2026 != null
    ? s.proj_2026.toFixed(3) : '—';

  document.getElementById('info-yr-rep').textContent = s.yr_replacement
    ? `${s.yr_replacement}` : 'Already below';
  document.getElementById('info-yr-sev').textContent = s.yr_severe
    ? `${s.yr_severe}` : (s.nfhs5 < SEVERE ? 'Already below' : 'Not projected');

  const rmseData = s.all_models || {};
  const rmseStr = Object.entries(rmseData)
    .map(([m, d]) => `${m}: ${d.rmse ?? '—'}`)
    .join('  ·  ');
  document.getElementById('info-rmse').textContent = `RMSE — ${rmseStr}`;

  // Momentum bar
  const momentum = s.proj_2026 != null && s.nfhs5 != null
    ? s.proj_2026 - s.nfhs5 : 0;
  const pct   = Math.min(100, Math.abs(momentum) * 100);
  const color = momentum > 0 ? '#4ADE80' : '#C84B31';
  const fill  = document.getElementById('momentum-fill');
  fill.style.width      = pct + '%';
  fill.style.background = color;
  document.getElementById('momentum-val').textContent =
    momentum > 0 ? `+${momentum.toFixed(3)} (rising)` :
    momentum < 0 ? `${momentum.toFixed(3)} (falling)` : 'No change';
}

// ── Table ─────────────────────────────────────────────────────────────
function buildTable() {
  const sortedStates = [...allStates].sort((a, b) => {
    if (sortCol === 'yr_severe') {
      const av = a.yr_severe ?? 9999;
      const bv = b.yr_severe ?? 9999;
      return sortAsc ? av - bv : bv - av;
    }
    if (sortCol === 'yr_replacement') {
      const av = a.yr_replacement ?? 9999;
      const bv = b.yr_replacement ?? 9999;
      return sortAsc ? av - bv : bv - av;
    }
    if (sortCol === 'state') {
      return sortAsc
        ? a.state.localeCompare(b.state)
        : b.state.localeCompare(a.state);
    }
    const av = a[sortCol] ?? (sortAsc ? 9999 : -9999);
    const bv = b[sortCol] ?? (sortAsc ? 9999 : -9999);
    return sortAsc ? av - bv : bv - av;
  });

  const tbody = document.getElementById('table-body');
  tbody.innerHTML = '';

  sortedStates.forEach((s, i) => {
    const tfr5 = s.nfhs5 ?? 0;
    const band = tfr5 >= 2.1 ? { label: 'Above',   bg: '#1A6B3C' }
               : tfr5 >= 1.8 ? { label: 'Near',     bg: '#C9960C' }
               : tfr5 >= 1.5 ? { label: 'Below',    bg: '#2563A8' }
               :                { label: 'Severe',   bg: '#C84B31' };

    const tr = document.createElement('tr');
    if (currentState && s.state === currentState.state) tr.classList.add('selected');

    tr.innerHTML = `
      <td class="col-mono">${i + 1}</td>
      <td class="col-state">${s.state.replace(' (Ut)', ' ·UT')}</td>
      <td class="col-mono">${s.nfhs5 ?? '—'}</td>
      <td class="col-mono">${s.proj_2026 != null ? s.proj_2026.toFixed(2) : '—'}</td>
      <td class="col-mono">${s.yr_severe ?? 'Not proj.'}</td>
      <td class="col-mono">${s.yr_replacement ?? 'Already'}</td>
      <td><span class="proj-model-tag">${s.model ?? s.best_model ?? '—'}</span></td>
      <td><span class="proj-band-pill" style="background:${band.bg}">${band.label}</span></td>
    `;

    tr.addEventListener('click', () => {
      currentState = s;
      document.getElementById('state-select').value = s.state;
      drawChart();
      buildTable();
      document.getElementById('explorer').scrollIntoView({ behavior: 'smooth' });
    });

    tbody.appendChild(tr);
  });
}

// ── Table header sort ─────────────────────────────────────────────────
document.querySelectorAll('.proj-table th[data-col]').forEach(th => {
  th.addEventListener('click', () => {
    const col = th.dataset.col;
    if (sortCol === col) {
      sortAsc = !sortAsc;
    } else {
      sortCol = col;
      sortAsc = true;
    }
    document.querySelectorAll('.proj-table th').forEach(h => h.classList.remove('active-sort'));
    th.classList.add('active-sort');
    th.textContent = th.textContent.replace(/ [↑↓]$/, '') +
      (sortAsc ? ' ↑' : ' ↓');
    buildTable();
  });
});

// ── State selector ────────────────────────────────────────────────────
document.getElementById('state-select').addEventListener('change', e => {
  currentState = allStates.find(s => s.state === e.target.value);
  drawChart();
  buildTable();
});

// ── Model toggle ──────────────────────────────────────────────────────
document.querySelectorAll('.proj-model-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.proj-model-btn')
      .forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentModel = btn.dataset.model;
    drawChart();
  });
});

// ── Option toggles ────────────────────────────────────────────────────
document.getElementById('toggle-ci').addEventListener('change', e => {
  showCI = e.target.checked;
  drawChart();
});

document.getElementById('toggle-milestones').addEventListener('change', e => {
  showMilestone = e.target.checked;
  drawChart();
});

// ── Redraw on resize ──────────────────────────────────────────────────
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(drawChart, 200);
});

// ── Init ──────────────────────────────────────────────────────────────
loadData().then(() => {
  const preselect = sessionStorage.getItem('geopulse_state');
  if (preselect) {
    sessionStorage.removeItem('geopulse_state');
    const match = allStates.find(s => s.state === preselect);
    if (match) {
      currentState = match;
      const sel = document.getElementById('state-select');
      if (sel) sel.value = preselect;
      drawChart();
      buildTable();
      document.getElementById('explorer')?.scrollIntoView({ behavior: 'smooth' });
    }
  }
});