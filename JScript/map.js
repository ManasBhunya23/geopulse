// ── State data store ────────────────────────────────────────────────
let stateData = {};
let projData  = {};        // keyed by state name from india_tfr_final_projections.json
let currentMetric = 'rsi';

// ── RSI color scale ──────────────────────────────────────────────────
function getRSIColor(rsi) {
  if (rsi === null || rsi === undefined) return '#D4CEBC';
  if (rsi >= 65) return '#1A6B3C';
  if (rsi >= 57) return '#C9960C';
  if (rsi >= 48) return '#C05E1A';
  return '#C84B31';
}

function getTFRColor(tfr) {
  if (tfr === null || tfr === undefined) return '#D4CEBC';
  const scale = d3.scaleSequential()
    .domain([1.0, 3.2])
    .interpolator(d3.interpolateRdYlGn);
  return scale(tfr);
}

function getGDPColor(gdp) {
  if (gdp === null || gdp === undefined) return '#D4CEBC';
  const scale = d3.scaleSequential()
    .domain([50000, 520000])
    .interpolator(d3.interpolateBlues);
  return scale(gdp);
}

function getColor(d, metric) {
  const name = d.properties.NAME_1 || d.properties.name || '';
  const state = stateData[name] || stateData[normalizeStateName(name)];
  if (!state) return '#D4CEBC';
  if (metric === 'rsi') return getRSIColor(state.rsi);
  if (metric === 'tfr') return getTFRColor(state.tfr_nfhs5);
  if (metric === 'gdp') return getGDPColor(state.gdp_per_capita);
  return '#D4CEBC';
}

// ── Name normalizer ──────────────────────────────────────────────────
function normalizeStateName(name) {
  if (!name) return '';
  const map = {
    'Jammu and Kashmir'      : 'Jammu And Kashmir (Ut)',
    'Jammu & Kashmir'        : 'Jammu And Kashmir (Ut)',
    'Uttaranchal'            : 'Uttarakhand',
    'Orissa'                 : 'Odisha',
    'Pondicherry'            : 'Puducherry (Ut)',
    'Andaman and Nicobar'    : 'Andaman And Nicobar (Ut)',
    'Dadra and Nagar Haveli' : 'Dadra Nagar Haveli & Daman Diu (Ut)',
    'Daman and Diu'          : 'Dadra Nagar Haveli & Daman Diu (Ut)',
    'NCT of Delhi'           : 'Delhi (Ut)',
    'Delhi'                  : 'Delhi (Ut)',
    'Arunanchal Pradesh'     : 'Arunachal Pradesh',
  };
  return map[name] || name;
}

// ── Format helpers ───────────────────────────────────────────────────
function fmtPop(n)    { if (!n) return '—'; if (n >= 1e7) return (n/1e7).toFixed(1)+'Cr'; return (n/1e5).toFixed(1)+'L'; }
function fmtGDP(n)    { if (!n) return '—'; return '₹' + (n/1000).toFixed(0) + 'K'; }
function fmtTFR(n)    { if (!n) return '—'; return n.toFixed(2); }
function fmtChange(n) { if (n === null || n === undefined) return '—'; return (n >= 0 ? '+' : '') + n.toFixed(2); }

// ── Loader helpers ───────────────────────────────────────────────────
function showLoader() {
  document.querySelectorAll('.loading-msg').forEach(el => {
    el.style.display = 'flex';
    el.innerHTML = `
      <div class="map-loader">
        <div class="map-loader-spinner"></div>
        <div class="map-loader-text">Loading map data…</div>
      </div>`;
  });
}

function hideLoader() {
  document.querySelectorAll('.loading-msg').forEach(el => {
    el.style.display = 'none';
  });
}

function showError(msg) {
  document.querySelectorAll('.loading-msg').forEach(el => {
    el.style.display = 'flex';
    el.innerHTML = `
      <div class="map-loader">
        <div class="map-loader-icon">⚠</div>
        <div class="map-loader-text" style="color:#C84B31">${msg}</div>
      </div>`;
  });
}

// ── Load data ────────────────────────────────────────────────────────
async function loadData() {
  showLoader();

  try {
    const [geoText, dataRes, projRes] = await Promise.all([
      fetch('./india.json').then(r => {
        if (!r.ok) throw new Error('india.json not found');
        return r.text();
      }),
      fetch('./india_states_final.json').then(r => {
        if (!r.ok) throw new Error('india_states_final.json not found');
        return r.text();
      }),
      fetch('./india_tfr_final_projections.json').then(r => r.text()).catch(() => null)
    ]);

    // Replace bare NaN tokens with null before JSON.parse
    const geo  = JSON.parse(geoText.replace(/\bNaN\b/g, 'null'));
    const data = JSON.parse(dataRes.replace(/\bNaN\b/g, 'null'));

    data.states.forEach(s => { stateData[s.state] = s; });

    // Index projection data by name (non-fatal if file missing)
    if (projRes) {
      try {
        const proj = JSON.parse(projRes.replace(/\bNaN\b/g, 'null'));
        proj.states.forEach(s => { projData[s.state] = s; });
      } catch(e) { console.warn('Projections JSON parse failed:', e); }
    }

    hideLoader();
    buildMaps(geo);
    buildRankings(data.states);

  } catch (err) {
    console.error(err);
    showError(err.message);
  }
}

// ── Build both maps ──────────────────────────────────────────────────
function buildMaps(geo) {
  buildMap('#main-map', geo, 580, 560, false);
  buildMap('#hero-map', geo, 440, 460, true);
}

function buildMap(selector, geo, width, height, isHero) {
  const container = document.querySelector(selector);
  container.innerHTML = '';

  const svg = d3.select(selector)
    .append('svg')
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('preserveAspectRatio', 'xMidYMid meet');

  const projection = d3.geoMercator().fitSize([width, height], geo);
  const path       = d3.geoPath().projection(projection);
  const tooltip    = document.getElementById('tooltip');

  svg.selectAll('path')
    .data(geo.features)
    .join('path')
    .attr('d', path)
    .attr('fill', d => getColor(d, isHero ? 'rsi' : currentMetric))
    .attr('stroke', isHero ? 'rgba(0,0,0,0.3)' : '#F7F4EE')
    .attr('stroke-width', isHero ? 0.4 : 0.8)
    .style('cursor', isHero ? 'default' : 'pointer')
    .on('mousemove', function(event, d) {
      const name  = d.properties.NAME_1 || d.properties.name || '';
      const state = stateData[name] || stateData[normalizeStateName(name)];
      if (!state) return;

      let val = '';
      if (currentMetric === 'rsi') val = `RSI: ${state.rsi?.toFixed(1) || '—'}  •  ${state.rsi_band || ''}`;
      if (currentMetric === 'tfr') val = `TFR: ${fmtTFR(state.tfr_nfhs5)}  •  Change: ${fmtChange(state.tfr_change)}`;
      if (currentMetric === 'gdp') val = `GDP: ${fmtGDP(state.gdp_per_capita)}`;

      document.getElementById('tt-name').textContent = state.state;
      document.getElementById('tt-val').textContent  = val;
      tooltip.classList.add('visible');
      tooltip.style.left = (event.clientX + 14) + 'px';
      tooltip.style.top  = (event.clientY - 40) + 'px';

      if (!isHero) {
        d3.select(this).attr('stroke', '#0D1117').attr('stroke-width', 1.5);
      }
    })
    .on('mouseleave', function() {
      tooltip.classList.remove('visible');
      if (!isHero) {
        d3.select(this).attr('stroke', '#F7F4EE').attr('stroke-width', 0.8);
      }
    })
    .on('click', function(event, d) {
      if (isHero) return;
      const name  = d.properties.NAME_1 || d.properties.name || '';
      const state = stateData[name] || stateData[normalizeStateName(name)];
      if (state) updateStateCard(state);
    });
}

// ── Metric toggle ────────────────────────────────────────────────────
function updateMapMetric(metric) {
  currentMetric = metric;
  d3.selectAll('#main-map path')
    .transition().duration(400)
    .attr('fill', d => getColor(d, metric));
}

// ── State card ───────────────────────────────────────────────────────
function updateStateCard(s) {
  document.getElementById('card-name').textContent = s.state;
  document.getElementById('card-band').textContent = s.rsi_band || '';
  document.getElementById('card-rsi').textContent  = s.rsi?.toFixed(1) || '—';
  document.getElementById('card-rsi').style.color  = getRSIColor(s.rsi);
  document.getElementById('m-tfr').textContent     = fmtTFR(s.tfr_nfhs5);
  document.getElementById('m-change').textContent  = fmtChange(s.tfr_change);
  document.getElementById('m-gdp').textContent     = fmtGDP(s.gdp_per_capita);
  document.getElementById('m-pop').textContent     = fmtPop(s.population);

  [['pop', s.score_pop], ['econ', s.score_econ], ['soc', s.score_soc], ['geo', s.score_geo]]
    .forEach(([key, val]) => {
      const v = val ?? 0;
      document.getElementById(`bar-${key}`).style.width = v + '%';
      document.getElementById(`val-${key}`).textContent = v.toFixed(0);
    });

  // ── Projection data ───────────────────────────────────────────────
  const proj = projData[s.state];
  const projBlock = document.getElementById('card-proj-block');

  if (proj && projBlock) {
    const momentum = proj.proj_2026 != null && s.tfr_nfhs5 != null
      ? (proj.proj_2026 - s.tfr_nfhs5) : null;
    const momentumStr = momentum !== null
      ? (momentum >= 0 ? `▲ +${momentum.toFixed(2)}` : `▼ ${momentum.toFixed(2)}`)
      : '—';
    const momentumColor = momentum > 0 ? '#4ADE80' : momentum < 0 ? '#C84B31' : '#6B7280';

    projBlock.innerHTML = `
      <div class="proj-divider"></div>
      <div class="proj-row">
        <span class="proj-label">2026 Projection</span>
        <span class="proj-val">${proj.proj_2026?.toFixed(2) ?? '—'}</span>
      </div>
      <div class="proj-row">
        <span class="proj-label">Momentum</span>
        <span class="proj-val" style="color:${momentumColor};font-size:0.78rem">${momentumStr}</span>
      </div>
      <div class="proj-row">
        <span class="proj-label">Hits replacement</span>
        <span class="proj-val">${proj.yr_replacement ?? 'Already below'}</span>
      </div>
      <div class="proj-row">
        <span class="proj-label">Hits severe (&lt;1.5)</span>
        <span class="proj-val">${proj.yr_severe ?? '—'}</span>
      </div>
      <div class="proj-row">
        <span class="proj-label">Model</span>
        <span class="proj-val proj-model-tag">${proj.model ?? proj.best_model ?? '—'}</span>
      </div>
      <a class="proj-link" href="projections.html" onclick="sessionStorage.setItem('geopulse_state','${s.state}')">
        View full projection →
      </a>
    `;
    projBlock.style.display = 'block';
  } else if (projBlock) {
    projBlock.style.display = 'none';
  }
}

// ── Rankings ─────────────────────────────────────────────────────────
function buildRankings(states) {
  const sorted = [...states].sort((a, b) => (b.rsi || 0) - (a.rsi || 0));
  const top    = sorted.slice(0, 10);
  const bottom = sorted.slice(-10).reverse();

  function renderList(list, containerId) {
    const el = document.getElementById(containerId);
    list.forEach((s, i) => {
      const color = getRSIColor(s.rsi);
      const pct   = ((s.rsi || 0)).toFixed(0);
      const rank  = containerId === 'top-rankings' ? i + 1 : sorted.length - i;
      const row   = document.createElement('div');
      row.className = 'ranking-row';
      row.innerHTML = `
        <span class="ranking-num">${rank}</span>
        <span class="ranking-state">${s.state}</span>
        <div class="ranking-bar"><div class="ranking-bar-fill" style="width:${pct}%;background:${color}"></div></div>
        <span class="ranking-score" style="color:${color}">${s.rsi?.toFixed(1) || '—'}</span>
        <div class="band-dot" style="background:${color}"></div>
      `;
      row.addEventListener('click', () => updateStateCard(s));
      el.appendChild(row);
    });
  }

  renderList(top,    'top-rankings');
  renderList(bottom, 'bottom-rankings');
}

// ── Map toggle buttons ───────────────────────────────────────────────
document.querySelectorAll('.map-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.map-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    updateMapMetric(btn.dataset.metric);
  });
});

// ── Init ─────────────────────────────────────────────────────────────
loadData();
