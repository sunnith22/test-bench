import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import chokidar from 'chokidar';
import { parseTestReportFile } from './excelParser.js';
import { reportRepository } from './reportRepository.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '../../..');

const SUPPORTED_EXTS = new Set(['.xlsx', '.xls', '.csv']);

let syncState = {
  mountedDir: '',
  lastSyncAt: null,
  isSyncing: false,
  totalFiles: 0,
  parsedCount: 0,
  machines: [],
  errors: [],
  watching: false,
};

let watcher = null;
let syncDebounceTimer = null;

export function getMountedDirPath() {
  const configured = process.env.MOUNTED_REPORT_DIR;
  if (!configured) {
    throw new Error('MOUNTED_REPORT_DIR must be defined in .env');
  }
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(PROJECT_ROOT, configured);
}

export function getSyncStatus() {
  return syncState;
}

export async function syncMountedFolder() {
  const mountedDir = getMountedDirPath();
  syncState.mountedDir = mountedDir;

  if (syncState.isSyncing) {
    return syncState;
  }

  syncState.isSyncing = true;
  const errors = [];
  const validPaths = [];
  const machinesFound = new Set();
  let parsedCount = 0;

  try {
    if (!fs.existsSync(mountedDir)) {
      fs.mkdirSync(mountedDir, { recursive: true });
    }

    const entries = fs.readdirSync(mountedDir, { withFileTypes: true });
    const machineDirs = entries.filter((e) => e.isDirectory() && !e.name.startsWith('.'));

    for (const dirEntry of machineDirs) {
      const machineId = dirEntry.name;
      machinesFound.add(machineId);
      const machinePath = path.join(mountedDir, machineId);
      const files = fs.readdirSync(machinePath, { withFileTypes: true });

      for (const f of files) {
        if (!f.isFile()) continue;
        if (f.name.startsWith('~$') || f.name.startsWith('.')) continue;
        const ext = path.extname(f.name).toLowerCase();
        if (!SUPPORTED_EXTS.has(ext)) continue;

        const fullPath = path.resolve(machinePath, f.name);
        validPaths.push(fullPath);

        try {
          const parsed = parseTestReportFile(fullPath, machineId);
          if (parsed.points.length === 0) {
            errors.push({ file: fullPath, error: 'No RPM performance data rows detected' });
            continue;
          }
          await reportRepository.upsertByFilePath(parsed);
          parsedCount += 1;
        } catch (err) {
          errors.push({ file: fullPath, error: err.message });
        }
      }
    }

    await reportRepository.pruneMissingPaths(validPaths);

    syncState = {
      ...syncState,
      mountedDir,
      lastSyncAt: new Date().toISOString(),
      isSyncing: false,
      totalFiles: validPaths.length,
      parsedCount,
      machines: Array.from(machinesFound).sort(),
      errors,
    };

    console.log(
      `[Sync] Scanned ${mountedDir}: ${parsedCount}/${validPaths.length} files across machines [${syncState.machines.join(', ')}]`
    );
  } catch (err) {
    syncState.isSyncing = false;
    syncState.errors = [{ file: mountedDir, error: err.message }];
    console.error('[Sync] Failed:', err);
  }

  return syncState;
}

export function startFolderWatcher() {
  if (process.env.AUTO_WATCH === 'false') return;
  const mountedDir = getMountedDirPath();
  if (!fs.existsSync(mountedDir)) {
    fs.mkdirSync(mountedDir, { recursive: true });
  }

  if (watcher) {
    watcher.close();
  }

  watcher = chokidar.watch(mountedDir, {
    ignored: /(^|[/\\])\..|~\$/,
    persistent: true,
    ignoreInitial: true,
    followSymlinks: false,
    depth: 2,
    awaitWriteFinish: {
      stabilityThreshold: 800,
      pollInterval: 200,
    },
  });

  const scheduleSync = (eventName, targetPath) => {
    console.log(`[Watcher] ${eventName}: ${targetPath}`);
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = setTimeout(() => {
      syncMountedFolder();
    }, 600);
  };

  watcher
    .on('add', (p) => scheduleSync('File added', p))
    .on('change', (p) => scheduleSync('File modified', p))
    .on('unlink', (p) => scheduleSync('File removed', p))
    .on('addDir', (p) => scheduleSync('Machine folder added', p))
    .on('error', (err) => {
      console.warn(`[Watcher] Non-fatal watcher error (${err.message}); manual/HTTP sync remains active.`);
      syncState.watching = false;
    });

  syncState.watching = true;
  console.log(`[Watcher] Monitoring mounted folder: ${mountedDir}`);
}
