# TNGA Engine Test Bench — MERN Full-Stack Analytics

Full-stack MERN (**MongoDB, Express.js, React, Node.js**) application that ingests week-wise Excel reports from your server's mounted folder (`4.testing report/<machineId>/`), parses both raw `FTP` telemetry and formatted `PERFORMANCE TEST REPORT` blocks, stores normalized runs in MongoDB, and visualizes **RPM vs Power / Energy / Thermal / Pressure** curves with interactive engineering explanations.

## Folder Structure

```text
├── 4.testing report/           # Mounted server folder (configurable via MOUNTED_REPORT_DIR)
│   ├── 101/                    # Machine 101 weekly Excel reports (W40..W44)
│   ├── 102/                    # Machine 102 weekly Excel reports (W40..W44)
│   └── 103/                    # Machine 103 weekly Excel reports (W40..W44)
├── server/                     # Node.js + Express + Mongoose + Excel Parser + Chokidar Watcher
│   ├── src/
│   │   ├── config/db.js
│   │   ├── models/TestReport.js
│   │   ├── routes/reportRoutes.js
│   │   ├── services/excelParser.js
│   │   ├── services/reportRepository.js
│   │   └── services/reportSyncService.js
│   └── .env
└── client/                     # React + Vite + Tailwind CSS + Recharts Dashboard
```

## Quick Start

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```
2. **Generate sample mounted Excel data (optional if your `4.testing report/` is already mounted):**
   ```bash
   node server/src/scripts/generateSampleMountedData.js
   ```
3. **Configure your ports & mounted folder path in the root `.env` (copy from `.env.example`):**
   ```env
   HOST=0.0.0.0
   PORT=8150
   MONGO_HOST=10.82.126.73
   MONGO_PORT=27017
   MONGO_DB=test_bench_data
   MONGO_URI=mongodb://10.82.126.73:27017/test_bench_data
   CLIENT_PORT=3031
   CLIENT_PREVIEW_PORT=3060
   API_PROXY_TARGET=http://127.0.0.1:8150
   MOUNTED_REPORT_DIR=/mnt/testbench_data
   SYNC_INTERVAL_HOURS=4
   PRUNE_MISSING_FILES=false
   AUTO_WATCH=true
   VITE_DASHBOARD_REFRESH_MS=60000
   ```
   - On startup, all historical/existing Excel files in `MOUNTED_REPORT_DIR` (including nested subfolders inside each machine directory) are ingested into MongoDB (`TestReport` & `EngineCodeTarget` collections).
   - Scheduled sync runs automatically every **4 hours** (`SYNC_INTERVAL_HOURS=4`) to ingest new/updated Excel files into MongoDB while preserving historical records (`PRUNE_MISSING_FILES=false`).
   - The React dashboard automatically refreshes from MongoDB every 60 seconds (`VITE_DASHBOARD_REFRESH_MS=60000`).
4. **Start Backend & Frontend:**
   - **Single production server (port `8150` — serves both API & built UI):**
     ```bash
     npm run build:client
     npm start
     ```
   - **Or run backend (`:8150`) + Vite dev (`:3031`) together in one command:**
     ```bash
     npm run dev
     ```
   - **Or run backend (`:8150`) + Vite preview (`:3060`) together in one command:**
     ```bash
     npm run build:client
     npm run preview
     ```
