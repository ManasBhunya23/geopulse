# 🌏 GeoPulse
### Demographic & Geopolitical Intelligence Platform

A data-driven web platform that combines population dynamics, economic health, and geopolitical factors to tell the story of a region's future — starting with India at state-level, expanding globally.

---

## 🗂 Project Structure

```
geopulse/
├── config/
│   └── settings.py          # Central config — paths, weights, API keys
├── data/
│   ├── raw/                 # Downloaded source files (not in git)
│   ├── processed/           # Cleaned, merged DataFrames
│   └── narratives/          # AI-generated narrative JSONs
├── notebooks/
│   └── 01_eda_india_population.ipynb
├── src/
│   ├── ingest/
│   │   ├── owid.py          # Our World in Data fetcher
│   │   └── world_bank.py    # World Bank API fetcher
│   ├── transform/           # Cleaning and merging scripts
│   ├── scoring/
│   │   ├── rsi.py           # Regional Sustainability Index calculator
│   │   └── narratives.py    # Claude API narrative generator
│   ├── api/                 # FastAPI backend (Phase 2)
│   └── utils/
│       ├── logger.py        # Shared logger
│       └── helpers.py       # Shared utility functions
├── tests/                   # Unit tests
├── logs/                    # Runtime logs (not in git)
├── .env.example             # Copy to .env and fill in keys
├── .gitignore
└── requirements.txt
```

---

## 🚀 Getting Started

```bash
# 1. Clone the repo
git clone https://github.com/yourusername/geopulse.git
cd geopulse

# 2. Create a virtual environment
python -m venv venv
source venv/bin/activate      # Mac/Linux
venv\Scripts\activate         # Windows

# 3. Install dependencies
pip install -r requirements.txt

# 4. Set up environment variables
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY

# 5. Run your first notebook
jupyter notebook notebooks/01_eda_india_population.ipynb
```

---

## 📊 The Regional Sustainability Index (RSI)

The RSI is a 0–100 composite score built from four dimensions:

| Dimension      | Weight | Key Metrics                                      |
|----------------|--------|--------------------------------------------------|
| Population     | 35%    | TFR, birth/death rate, migration, age structure  |
| Economic       | 30%    | GDP, per capita income, employment, inflation    |
| Social         | 20%    | Literacy, healthcare, urbanization               |
| Geopolitical   | 15%    | Stability, alliances, diaspora, conflict exposure|

**Score Bands:** 75–100 Thriving · 50–74 Stable · 25–49 At Risk · 0–24 Critical

---

## 🗓 Build Phases

- **Phase 1** — India state-level MVP (maps, charts, RSI, AI narratives)
- **Phase 2** — Global country expansion + comparator tool
- **Phase 3** — Predictive projections + scenario builder + public API

---

## 📡 Data Sources

- [Our World in Data](https://ourworldindata.org) — Global population, health, economy
- [NFHS-5](https://rchiips.org/nfhs/) — India state-level social & health data
- [World Bank Open Data](https://data.worldbank.org) — Economic indicators via API
- [Sample Registration System](https://registrargeneral.gov.in) — Annual India fertility/mortality
- [UN Population Division](https://population.un.org) — Country projections to 2100
