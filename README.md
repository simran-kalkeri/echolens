# EchoLens

**Customer feedback intelligence with traceable, evidence-backed AI insights.**

EchoLens turns app reviews, support conversations and survey responses into product insights. Teams drowning in unstructured feedback struggle to see which problems recur, how sentiment is moving and which issues are suddenly growing. EchoLens answers those questions with a reproducible ML pipeline, an interactive dashboard and a live AI analyst whose answers cite the customer feedback they rely on.

**Project site: [simran-kalkeri.github.io/echolens](https://simran-kalkeri.github.io/echolens/)**. It walks through six real spikes the pipeline caught, with the analyst's cited summaries, and links to the [live dashboard](https://simran-kalkeri.github.io/echolens/app/) and the [API on Render](https://echolens-api-0ok3.onrender.com/docs).

The deployed dataset contains **207,552 processed feedback records across six workspaces** (Spotify, Apple, Amazon, Uber, Delta Air Lines and Xbox). Source data is historical; survey examples are synthetic and labelled as such.

## Badges

[![Backend checks](https://github.com/simran-kalkeri/echolens/actions/workflows/backend-checks.yml/badge.svg)](https://github.com/simran-kalkeri/echolens/actions/workflows/backend-checks.yml)
[![Deploy site and dashboard to GitHub Pages](https://github.com/simran-kalkeri/echolens/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/simran-kalkeri/echolens/actions/workflows/deploy-pages.yml)
[![Frontend version](https://img.shields.io/badge/web-v0.1.0-blue)](web/package.json)
[![License](https://img.shields.io/badge/license-not%20chosen-lightgrey)](#license)
![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Apache Spark](https://img.shields.io/badge/Apache%20Spark-4.0-E25A1C?logo=apachespark&logoColor=white)
![DuckDB](https://img.shields.io/badge/DuckDB-Parquet-FFF000?logo=duckdb&logoColor=black)

## Table of Contents

- [Features](#features)
  - [Results](#results)
- [Demo / Screenshots](#demo--screenshots)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Installation & Setup](#installation--setup)
- [Usage](#usage)
- [API Documentation](#api-documentation)
  - [Guardrails and usage limits](#guardrails-and-usage-limits)
- [Testing](#testing)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [Roadmap / Future Improvements](#roadmap--future-improvements)
- [License](#license)
- [Contact / Author](#contact--author)

## Features

- **Spark data pipeline:** unifies Spotify app reviews, Twitter customer-support conversations and synthetic surveys into one validated schema, then cleans text, redacts PII, drops non-English or trivial items and removes exact and MinHash-LSH near duplicates.
- **Distilled feedback enrichment:** a Groq LLM teacher (`gpt-oss-120b` / `gpt-oss-20b`) labels a sample of about 3,600 items; a multi-task ModernBERT student trained on a Kaggle T4 GPU then predicts sentiment, intent, urgency and sentiment for 14 aspect categories across the whole corpus. Only 1.7% of the corpus needed an LLM call.
- **Theme discovery:** bge-small embeddings, UMAP and HDBSCAN per workspace produce 291 themes, keyed by c-TF-IDF terms and named by an LLM under fixed aspect categories.
- **Emerging-issue detection:** Poisson z-score spikes per theme (z >= 4 against a 14-day baseline) plus newly emerging themes, with severity scoring. The recorded run produced 164 alerts.
- **Search:** BM25, dense, hybrid (reciprocal rank fusion) and cross-encoder-reranked retrieval over the feedback.
- **Live AI analyst:** a tool-calling agent retrieves evidence and metrics, streams an answer with `[#id]` citations, drops unknown citation IDs and scores each claim's support with an LLM judge.
- **Nine dashboard views:** Overview, Themes, Emerging Issues, AI Analyst, Feedback Explorer, Knowledge Graph (Sigma.js), Embedding Galaxy (3D, React Three Fiber), Pipeline (React Flow DAG with replay) and Evaluation.
- **Works without a backend:** leaving `NEXT_PUBLIC_API_URL` unset serves deterministic mock data and a simulated analyst from `web/lib/mock/`.
- **Reproducible evaluation:** baselines for every model and regression floors in `eval/thresholds.json`.

### Results

Selected results from the recorded run (2026-11-24). The full tables are in the [evaluation report](docs/EVALUATION.md).

| Metric | Result | Baseline |
| --- | --- | --- |
| Student sentiment macro-F1 | 0.817 | 0.696 (TF-IDF + logistic regression) |
| Student intent macro-F1 | 0.624 | 0.582 (TF-IDF + logistic regression) |
| Student urgency macro-F1 | 0.497 | 0.439 (TF-IDF + logistic regression) |
| Aspect-sentiment joint F1 | 0.558 | 0.471 (TF-IDF + logistic regression) |
| SemEval-2014 restaurant aspect-category F1 (human labels) | 0.849 | |
| Hybrid + reranker Recall@10 | 0.493 | 0.467 (dense only) |
| Incident recall on injected spikes | 0.667 | 0.633 (2x-mean threshold) |
| Insight groundedness (claims supported by cited feedback) | 0.686 | original target 0.80 |
| Student throughput (T4 GPU) | 520.9 items/s | |

Limitations worth knowing:

- Classification scores mostly measure agreement with teacher labels (n = 599 test items). The SemEval-2014 benchmark is the separate, human-labelled check.
- Retrieval scores describe the full hybrid pipeline. The free hosted API uses BM25 (Recall@10 0.353 in the same benchmark).
- Insight groundedness missed the original 0.80 target. Regression floors are maintenance checks, not guarantees of answer quality.
- Feedback comes from historical [Spotify reviews](https://www.kaggle.com/datasets/mfaaris/spotify-app-reviews-2022) and [customer support on Twitter](https://www.kaggle.com/datasets/thoughtvector/customer-support-on-twitter), plus labelled synthetic surveys. This is not a real-time ingestion service.

## Demo / Screenshots

**Live demo:** [simran-kalkeri.github.io/echolens/app](https://simran-kalkeri.github.io/echolens/app/)

| Resource | Link |
| --- | --- |
| Project site (GitHub Pages) | https://simran-kalkeri.github.io/echolens/ |
| Dashboard (GitHub Pages) | https://simran-kalkeri.github.io/echolens/app/ |
| API readiness (Render) | https://echolens-api-0ok3.onrender.com/api/ready |
| Swagger UI | https://echolens-api-0ok3.onrender.com/docs |
| OpenAPI schema | https://echolens-api-0ok3.onrender.com/openapi.json |

The API runs on Render's Free plan and can take about a minute to wake after inactivity. Try Spotify, open a theme to inspect its evidence, then ask the analyst something like "Why are users complaining about shuffle?"

> **Screenshots:** dashboard screenshots are not in the repo yet. Add overview, theme explorer and analyst screenshots under `docs/screenshots/` and embed them here.

### Architecture

![EchoLens high-level architecture](architectures/exports/01-high-level-architecture.png)

Detailed diagrams (editable Excalidraw sources in [`architectures/`](architectures/README.md)):

- [Spark data pipeline](architectures/exports/02-low-level-spark-data-pipeline.png)
- [ML distillation and themes](architectures/exports/03-low-level-ml-distillation-and-themes.png)
- [Trend and emerging-issue detection](architectures/exports/04-low-level-trend-and-emerging-issue-detection.png)
- [Retrieval and AI analyst](architectures/exports/05-low-level-retrieval-and-ai-analyst.png)
- [Serving, API and frontend](architectures/exports/06-low-level-serving-api-and-frontend.png)
- [Workflow orchestration](architectures/exports/07-workflow-orchestration.png)

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | Next.js 15 (App Router, static export), React 19, TypeScript, Tailwind CSS 4, Radix UI, TanStack Query, Zustand, ECharts, Sigma.js + graphology, React Three Fiber, React Flow, GSAP |
| Backend | Python 3.11, FastAPI, Uvicorn, Pydantic, HTTPX, Server-Sent Events |
| Database | DuckDB views over Parquet gold tables, precomputed JSON serving artifacts, NumPy embedding shards |
| ML / AI | PySpark 4, ModernBERT (multi-task student), bge-small-en-v1.5 via fastembed, UMAP, HDBSCAN, bm25s, MS MARCO MiniLM cross-encoder, scikit-learn, NetworkX, Groq (`gpt-oss-120b`, `gpt-oss-20b`) |
| Tools & DevOps | Docker, Docker Compose, GitHub Actions, GitHub Pages, Render Blueprint, Kaggle GPU kernels, Excalidraw |

## Project Structure

```text
echolens/
├── api/                  # FastAPI app (main.py), DuckDB store, analyst quotas and body limit
├── analyst/              # Groq client, tool-calling agent, citation and claim checks
├── retrieval/            # Index build and BM25 / dense / hybrid / reranked search
├── pipeline/
│   ├── cli.py            # Single entry point for every pipeline step
│   ├── spark_jobs/       # ingest (bronze/silver), gold analytics, trends
│   └── build_serving.py  # Graph, galaxy, insight and pipeline JSON
├── ml/
│   ├── labeling/         # Synthetic surveys and Groq teacher labelling
│   ├── kaggle/           # Kaggle GPU job: student training, embeddings, clustering
│   └── themes/           # LLM theme naming and NPMI coherence
├── eval/                 # Evaluation runner, trend injection, regression thresholds
├── tests/                # API contract, guardrail, citation and regression tests
├── web/                  # Next.js dashboard (app/, components/, lib/ incl. mock data)
├── site/                 # Static project site served at /echolens/ (data.js from scripts/)
├── scripts/              # build_site_data.py: refreshes the project site's numbers
├── data/                 # Shipped gold/theme tables, search shards, serving JSON, labels, run logs, LLM cache
├── architectures/        # Excalidraw diagrams, PNG/SVG exports, generator scripts
├── docs/                 # API contract (TypeScript) and evaluation report
├── infra/                # api, web and spark Dockerfiles
├── .github/workflows/    # backend-checks.yml, deploy-pages.yml
├── docker-compose.yml    # Local serving stack (api + web, spark batch profile)
├── render.yaml           # Render Free-plan backend blueprint
└── requirements-*.txt    # api-base (BM25), api (+ embeddings/reranker), pipeline
```

The prebuilt artifacts in `data/` let a fresh clone serve the dashboard without rerunning ingestion or training. Raw datasets, bronze/silver tables, model checkpoints and full Kaggle outputs are git-ignored and rebuilt by the pipeline.

## Installation & Setup

### Prerequisites

- Python 3.11
- Node.js 22 and npm (the web README says Node 20+ works)
- A Groq API key, only for the live analyst; browsing the data needs none
- Docker, optional, for the container setup and the Spark jobs
- Kaggle credentials and GPU quota, only to rebuild the ML pipeline

### 1. Clone

```bash
git clone https://github.com/simran-kalkeri/echolens.git
cd echolens
```

### 2. Backend

```bash
python3.11 -m venv .venv
source .venv/bin/activate          # Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install -r requirements-api-base.txt pytest
cp .env.example .env
```

### Environment variables

Root `.env` (read by `api/main.py`, `api/store.py`, `analyst/llm.py`, `retrieval/search.py`):

| Variable | Purpose | Default in code |
| --- | --- | --- |
| `GROQ_API_KEY` | Enables the live analyst | unset (analyst returns 503) |
| `GROQ_MODEL`, `GROQ_FAST_MODEL` | Analyst models | `openai/gpt-oss-120b`, `openai/gpt-oss-20b` |
| `RETRIEVAL_METHOD` | `bm25`, `dense`, `hybrid` or `hybrid_rerank` | `hybrid_rerank` |
| `RETRIEVAL_CACHE_SIZE` | Workspace indexes kept in memory | `1` |
| `ECHOLENS_LOW_MEMORY` | `true` for the low-memory DuckDB profile | unset |
| `DUCKDB_MEMORY_LIMIT`, `DUCKDB_THREADS` | DuckDB resource limits | unset |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins | GitHub Pages origin plus localhost:3000 |
| `ANALYST_PER_IP_LIMIT`, `ANALYST_DAILY_LIMIT` | Analyst quotas | `3`, `20` |
| `ANALYST_TIMEOUT_SECONDS`, `ANALYST_MAX_CALLS` | Per-request LLM budget | `90`, `6` |

Pipeline-only variables: `GROQ_TEACHER_MODEL`, `SPARK_TMP`, and `ECHOLENS_IN` / `ECHOLENS_OUT` / `ECHOLENS_SMOKE` for the Kaggle job.

For the lightweight profile used in CI and on Render, set `RETRIEVAL_METHOD=bm25`, `ECHOLENS_LOW_MEMORY=true`, `DUCKDB_MEMORY_LIMIT=96MB` and `DUCKDB_THREADS=1`. Keep `.env` out of Git.

Start the API from the repository root:

```bash
uvicorn api.main:app --host 0.0.0.0 --port 8000
```

Interactive docs: http://localhost:8000/docs

### 3. Frontend

```bash
cd web
npm ci
cp .env.example .env.local         # sets NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev                        # http://localhost:3000
```

Leave `NEXT_PUBLIC_API_URL` unset to use the built-in mock data. Never put a Groq key in a `NEXT_PUBLIC_*` variable.

### Optional setups

- **Docker:** with the root `.env` in place, run `docker compose up --build`. The dashboard is on port 3000 and the API on 8000. The default API image preloads the embedding and reranking models at build time.
- **Full retrieval:** `pip install -r requirements-api.txt` and set `RETRIEVAL_METHOD=hybrid_rerank`. Models download on first use outside the prewarmed image.
- **Pipeline rebuild:** install `requirements-pipeline.txt`, configure Kaggle access, build the Spark image, then run the pipeline (see [Usage](#usage)).

## Usage

### Dashboard

1. Pick a workspace and review its sentiment, themes and alerts.
2. Open a theme or citation to read the supporting feedback.
3. Search and filter in the Feedback Explorer.
4. Ask the analyst a product question and check its citations and claim-support score.

### Pipeline

```bash
docker build -t echolens-spark -f infra/spark.Dockerfile infra
python -m pipeline.cli all         # or one step at a time:
python -m pipeline.cli ingest      # Spark (Docker): bronze + silver
python -m pipeline.cli label       # Groq teacher labels
python -m pipeline.cli kaggle      # Kaggle GPU job: student model, embeddings, clustering
python -m pipeline.cli themes      # LLM theme naming + NPMI
python -m pipeline.cli gold        # Spark (Docker): analytics, trends, graph edges
python -m pipeline.cli serving     # search index + graph/galaxy/insights/pipeline JSON
python -m pipeline.cli eval        # trend injection + full evaluation report
```

### Regenerating the architecture diagrams

```bash
python architectures/_build/diagrams.py         # writes the *.excalidraw files
python architectures/_build/render_server.py    # then open http://localhost:8765/_build/render.html
```

### API from the command line

```bash
API_BASE=https://echolens-api-0ok3.onrender.com   # or http://localhost:8000
curl --fail "$API_BASE/api/health"
curl --fail "$API_BASE/api/feedback?ws=spotify&q=shuffle&sentiment=negative&page_size=5"
```

## API Documentation

Full request and response schemas are in [Swagger UI](https://echolens-api-0ok3.onrender.com/docs). The shared frontend types live in [`docs/api-contract.ts`](docs/api-contract.ts). `ws` must be one of `spotify`, `apple`, `amazon`, `uber`, `delta`, `xbox`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Process health |
| GET | `/api/ready` | Dataset readiness, record count, analyst and search configuration |
| GET | `/api/workspaces` | Workspaces with sources, record counts and date range |
| GET | `/api/overview?ws=` | KPIs, sentiment trend, theme stream, channel/intent/urgency mix, aspect sentiment, top movers |
| GET | `/api/themes?ws=` | Aspect to theme taxonomy with trends |
| GET | `/api/themes/{theme_id}?ws=` | Theme detail, related themes, evidence, cited summary |
| GET | `/api/alerts?ws=` | Up to 40 emerging issues with series and evidence |
| GET | `/api/feedback?ws=` | Search (`q`) plus `aspect`, `sentiment`, `intent`, `urgency`, `source`, `theme` filters; `page`, `page_size` (max 100) |
| GET | `/api/graph?ws=` | Knowledge graph |
| GET | `/api/galaxy?ws=` | Precomputed 3D embedding layout |
| GET | `/api/insights?ws=` | Precomputed insight cards with citations |
| GET | `/api/pipeline` | Recorded pipeline run |
| GET | `/api/eval` | Recorded evaluation results |
| POST | `/api/analyst/ask` | Live analyst, streamed as Server-Sent Events |

**Health**

```http
GET /api/health
```

```json
{"ok": true}
```

**Readiness** (fields from `api/main.py`)

```json
{"ok": true, "feedback_count": 207552, "analyst_configured": true, "search_method": "bm25"}
```

**Feedback search** returns `{"items": [...], "total": <int>, "page": <int>, "page_size": <int>}`.

**Analyst**

```bash
curl --no-buffer "$API_BASE/api/analyst/ask" \
  -H "Content-Type: application/json" \
  -d '{"ws":"spotify","question":"Why are users complaining about shuffle?"}'
```

The response is `text/event-stream`:

```text
data: {"type":"status","text":"Planning analysis"}

data: {"type":"token","text":"Users "}
```

The final event carries `answer`, `citations`, `claims` and `groundedness`. A streamed `error` event means the answer is incomplete. Validation, quota and configuration problems return an HTTP error before streaming starts.

### Guardrails and usage limits

Defaults for the public analyst (`api/limits.py`, `render.yaml`):

| Control | Behaviour |
| --- | --- |
| Credentials | The Groq key stays server-side (Render secret or ignored local `.env`), never in Git, the Docker context or frontend config. |
| Per-client quota | 3 admitted questions per rolling 15 minutes per client IP. |
| Global quota | 20 admitted questions per rolling 24 hours across all clients. |
| Concurrency | One active analyst request. Quota and busy rejections return HTTP 429 with `Retry-After`. |
| Input validation | Questions must be non-empty and at most 800 characters; request bodies are capped at 4 KiB; workspace IDs are validated. |
| LLM budget | 90-second deadline and at most 6 LLM calls shared across generation, retries, fallbacks and claim verification. |
| Tool use | At most 3 tool rounds over scoped, read-only feedback tools. |
| CORS | The hosted API allows `https://simran-kalkeri.github.io`. |
| Errors | Unknown citation IDs are removed; public stream errors hide internal exception details. |

Counters are in memory and reset on restart. The API is public, so direct HTTP clients are not stopped by CORS; the Groq account limits remain the spending boundary. Claim verification measures support, not factual accuracy.

## Testing

Backend (15 tests: real-data API contracts, citation utilities, regression metrics, request validation, quotas, concurrency, CORS and the LLM budget):

```bash
pip install -r requirements-api-base.txt pytest
python -m pytest -q tests
```

Frontend, from `web/`:

```bash
npm run lint
npm run build
```

The [Backend checks](https://github.com/simran-kalkeri/echolens/actions/workflows/backend-checks.yml) workflow runs the test suite, builds the lightweight API image and smoke-tests `/api/ready`, `/api/workspaces`, `/api/overview` and `/api/feedback` inside a container capped at 512 MB. The deployment validation used about 183 MiB after the smoke test.

Model quality is checked separately with `python -m pipeline.cli eval`, which regenerates [docs/EVALUATION.md](docs/EVALUATION.md) against `eval/thresholds.json`.

## Deployment

### Backend: Render (Free plan)

1. Create a Render Blueprint from this repository; it reads the root `render.yaml`.
2. Enter `GROQ_API_KEY` as a secret when prompted.
3. The blueprint builds `infra/api.Dockerfile` with `requirements-api-base.txt`, skips model preloading, uses BM25 and the low-memory DuckDB profile, and health-checks `/api/ready`.
4. Confirm readiness and a cited analyst answer, then note the `https://<service>.onrender.com` URL.

The live backend is at https://echolens-api-0ok3.onrender.com. Free instances sleep when idle and have ephemeral storage.

### Frontend: GitHub Pages

1. In repository settings, set GitHub Pages to deploy from **GitHub Actions**.
2. Add a repository **variable** `NEXT_PUBLIC_API_URL` with the backend base URL (no `/api` suffix). It is public; never put a key here.
3. Run the [Deploy site and dashboard to GitHub Pages](https://github.com/simran-kalkeri/echolens/actions/workflows/deploy-pages.yml) workflow or push a change under `web/` or `site/` to `main`.

The workflow builds a static export of the dashboard with `GITHUB_PAGES=true`, then publishes the project site from `site/` at `/echolens/` and the dashboard from `web/out/` at `/echolens/app/`. The dashboard's base path in `web/next.config.ts` is `/echolens/app`; change it if the repository is renamed. Changing the API URL requires a rebuild. Old dashboard links such as `/echolens/themes/` are forwarded to `/echolens/app/themes/` by `site/404.html`.

The project site is plain HTML, CSS and JavaScript with no build step. Its numbers, incidents and cited messages come from `site/assets/data.js`, which `python scripts/build_site_data.py` regenerates from the committed `data/` artifacts.

### Docker

`docker compose up --build` runs the API (`infra/api.Dockerfile`) and the production Next.js server (`infra/web.Dockerfile`) together, which suits a single VM.

## Contributing

1. Open an issue to discuss larger changes or report a reproducible bug.
2. Fork the repo and create a focused branch from `main`.
3. Update tests and docs when behaviour changes, and run the backend tests and frontend lint/build.
4. Open a pull request against `main` describing the change, how you validated it and any trade-offs.

Keep credentials, raw datasets, model checkpoints, `node_modules` and build output out of commits.

## Roadmap / Future Improvements

- [ ] Persist analyst quotas across restarts and add optional authentication or bot protection.
- [ ] Improve claim grounding toward the original 0.80 target and expand human-labelled evaluation.
- [ ] Run the full hybrid + reranked search profile on a higher-memory deployment.
- [ ] Add ingestion connectors and a documented data-refresh workflow.
- [ ] Add dashboard screenshots and versioned releases.
- [ ] Choose and add a project license.

## License

No license has been chosen for this project yet, so all rights are reserved by the author. Open an issue if you'd like to use it.

Datasets, models and dependencies keep their own licenses from their publishers.

## Contact / Author

**Simran Kalkeri** — GitHub [@simran-kalkeri](https://github.com/simran-kalkeri) · [LinkedIn](https://www.linkedin.com/in/simran-kalkeri/)

Questions, bugs or ideas: [open an issue](https://github.com/simran-kalkeri/echolens/issues).
