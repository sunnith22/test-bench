import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const mode = process.argv[2] === 'preview' ? 'preview' : 'dev';
const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

const serverArgs = ['--prefix', 'server', 'run', mode === 'preview' ? 'start' : 'dev'];
const clientArgs = ['--prefix', 'client', 'run', mode];

console.log(`[Launcher] Starting backend (${serverArgs.join(' ')}) and frontend (${clientArgs.join(' ')})...`);

const serverProc = spawn(npmCmd, serverArgs, {
  cwd: ROOT_DIR,
  stdio: 'inherit',
  shell: isWindows,
});

const clientProc = spawn(npmCmd, clientArgs, {
  cwd: ROOT_DIR,
  stdio: 'inherit',
  shell: isWindows,
});

function shutdown(signal) {
  serverProc.kill(signal);
  clientProc.kill(signal);
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

serverProc.on('exit', (code) => {
  if (code !== 0 && code !== null) {
    console.error(`[Launcher] Backend exited with code ${code}`);
    clientProc.kill();
    process.exit(code);
  }
});

clientProc.on('exit', (code) => {
  if (code !== 0 && code !== null) {
    console.error(`[Launcher] Frontend exited with code ${code}`);
    serverProc.kill();
    process.exit(code);
  }
});
