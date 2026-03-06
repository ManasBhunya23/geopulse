"""
update_rsi_projections.py
─────────────────────────
Run this from inside your Geopulse_Website folder:

    cd "C:\GeoPulse\Geopulse_Website"
    python update_rsi_projections.py

What it does:
    Reads  → india_states_final.json
    Reads  → india_tfr_final_projections.json
    Writes → india_states_projected.json

Fields added per state:
    proj_tfr_2026   : projected TFR at NFHS-6 (~2026)
    proj_momentum   : proj_2026 minus current nfhs5 TFR
    yr_replacement  : year TFR hits 2.1 (null if already below)
    yr_severe       : year TFR hits 1.5 (null if never projected)
    best_model      : winning regression model
"""

import json, os

RSI_FILE  = 'india_states_final.json'
PROJ_FILE = 'india_tfr_final_projections.json'
OUT_FILE  = 'india_states_projected.json'

for f in [RSI_FILE, PROJ_FILE]:
    if not os.path.exists(f):
        print(f'❌ Not found: {f}')
        print('   Run this script from inside Geopulse_Website/')
        exit(1)

with open(RSI_FILE, encoding='utf-8') as f:
    rsi_data = json.loads(f.read().replace('NaN','null').replace('Infinity','null'))

with open(PROJ_FILE, encoding='utf-8') as f:
    proj_data = json.load(f)

proj_lookup = {s['state']: s for s in proj_data['states']}

print(f'RSI states   : {len(rsi_data["states"])}')
print(f'Proj states  : {len(proj_lookup)}')

updated, not_found = 0, []

for state in rsi_data['states']:
    name = state['state']
    proj = proj_lookup.get(name)
    if proj is None:
        not_found.append(name)
        continue
    current_tfr = state.get('tfr_nfhs5') or state.get('tfr') or 2.0
    state['proj_tfr_2026']  = proj.get('proj_2026')
    state['yr_replacement'] = proj.get('yr_replacement')
    state['yr_severe']      = proj.get('yr_severe')
    state['best_model']     = proj.get('model', proj.get('best_model', 'Polynomial'))
    state['proj_momentum']  = round(proj['proj_2026'] - current_tfr, 3) if proj.get('proj_2026') else None
    updated += 1

print(f'✅ Updated  : {updated} states')
if not_found:
    print(f'⚠  No match : {", ".join(not_found)}')

with open(OUT_FILE, 'w', encoding='utf-8') as f:
    json.dump(rsi_data, f, indent=2, ensure_ascii=False)

print(f'✅ Saved    : {OUT_FILE}')
