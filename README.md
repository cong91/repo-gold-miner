# TrendLab (Repo Gold Miner)

TrendLab đã migrate từ JSON storage sang **PostgreSQL** cho toàn bộ pipeline:
- scan runs
- hot repos
- viability scores
- blueprints

## 1) PostgreSQL schema

Schema gồm 4 bảng chính:
- `scan_runs`
- `repos`
- `viability_scores`
- `blueprints`

Schema được khởi tạo tự động khi chạy CLI (`initTrendLabDb`) hoặc web API (`ensureTrendlabSchema`).

## 2) JSON → PostgreSQL migration

Dùng script migration để import dữ liệu lịch sử từ thư mục `output/`:

```bash
npm run migrate:json-to-db
# hoặc custom output dir
npm run migrate:json-to-db -- --output-dir=/path/to/output
```

Script sẽ:
1. Init schema
2. Import `output/hot-repos-report.json`
3. Import `output/viability-report.json`
4. Import `output/saas-blueprints/*.md`

## 3) Chạy pipeline bằng DB

```bash
# scan
npx tsx src/index.ts --mode=scan --limit=30

# score
npx tsx src/index.ts --mode=score

# all
npx tsx src/index.ts --mode=all --limit=30

# blueprint
npx tsx src/index.ts --mode=blueprint
```

Pipeline sẽ read/write chính vào Postgres.
JSON output vẫn được giữ lại như backup/export artifact.

## 4) Docker compose (Postgres + Web)

```bash
docker compose up -d
```

Services:
- `trendlab-postgres` (PostgreSQL 16-alpine)
- `trendlab-web` (Next.js web app)
- `cloudflared-trendlab` (optional public tunnel)

DB URL mặc định trong Docker network:

```env
DATABASE_URL=postgresql://trendlab:trendlab@trendlab-postgres:5432/trendlab
```

## 5) Environment

Copy `.env.example` sang `.env` và cấu hình token/DB nếu cần.

```bash
cp .env.example .env
```

Các biến quan trọng:
- `DATABASE_URL`
- `TRENDLAB_DATABASE_URL`
- `GITHUB_TOKEN`
