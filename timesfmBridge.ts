import { spawn, ChildProcessWithoutNullStreams } from 'child_process';
import path from 'path';
import readline from 'readline';

export interface TimesFmForecastOutput {
  device: string;
  selectedMode: 'close_only' | 'close+vol+rng';
  testPredictions: number[];
  futurePredictions: number[];
  futureLower: number[];
  futureUpper: number[];
}

interface PendingRequest {
  resolve: (value: TimesFmForecastOutput | null) => void;
  timer: ReturnType<typeof setTimeout>;
}

let workerProcess: ChildProcessWithoutNullStreams | null = null;
let workerReady = false;
let nextRequestId = 1;
const pending = new Map<number, PendingRequest>();

function cleanupWorker(reason: string) {
  workerReady = false;
  workerProcess = null;
  for (const [id, req] of pending.entries()) {
    clearTimeout(req.timer);
    req.resolve(null);
    pending.delete(id);
  }
  if (reason) {
    console.warn(`[TimesFM 3.0] Worker stopped: ${reason}`);
  }
}

function ensureWorker(): ChildProcessWithoutNullStreams | null {
  if (workerProcess && !workerProcess.killed) {
    return workerProcess;
  }

  const pythonBin = process.env.TIMESFM_PYTHON_PATH || 'python';
  const scriptPath = path.resolve(process.cwd(), 'timesfm_worker.py');

  try {
    const proc = spawn(pythonBin, ['-u', scriptPath], {
      cwd: process.cwd(),
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        HF_HUB_DISABLE_SYMLINKS_WARNING: '1',
      },
    });

    workerProcess = proc;
    workerReady = false;

    const rl = readline.createInterface({ input: proc.stdout });
    rl.on('line', (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      try {
        const msg = JSON.parse(trimmed);
        if (msg.ready) {
          workerReady = true;
          console.log(`[TimesFM 3.0] Worker ready on device: ${msg.device}`);
          return;
        }
        const id = Number(msg.id);
        const entry = pending.get(id);
        if (!entry) return;
        clearTimeout(entry.timer);
        pending.delete(id);

        if (msg.ok) {
          entry.resolve({
            device: String(msg.device || 'cpu'),
            selectedMode: msg.selectedMode === 'close+vol+rng' ? 'close+vol+rng' : 'close_only',
            testPredictions: Array.isArray(msg.testPredictions) ? msg.testPredictions : [],
            futurePredictions: Array.isArray(msg.futurePredictions) ? msg.futurePredictions : [],
            futureLower: Array.isArray(msg.futureLower) ? msg.futureLower : [],
            futureUpper: Array.isArray(msg.futureUpper) ? msg.futureUpper : [],
          });
        } else {
          console.warn('[TimesFM 3.0] Inference error:', msg.error);
          entry.resolve(null);
        }
      } catch (err) {
        console.warn('[TimesFM 3.0] Failed to parse worker output:', trimmed, err);
      }
    });

    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString().trim();
      if (text && !text.includes('UserWarning')) {
        console.warn(`[TimesFM 3.0 stderr] ${text}`);
      }
    });

    proc.on('error', (err) => {
      cleanupWorker(err.message);
    });

    proc.on('exit', (code, signal) => {
      cleanupWorker(`exit code=${code}, signal=${signal}`);
    });

    return proc;
  } catch (err: any) {
    console.warn('[TimesFM 3.0] Could not spawn Python worker:', err?.message || err);
    return null;
  }
}

export async function runTimesFm3Forecast(params: {
  trainPrices: number[];
  testHorizon: number;
  testActuals?: number[];
  fullPrices: number[];
  futureHorizon: number;
  trainCovariates?: number[][];
  fullCovariates?: number[][];
}): Promise<TimesFmForecastOutput | null> {
  if (process.env.DISABLE_TIMESFM === 'true') {
    return null;
  }

  const proc = ensureWorker();
  if (!proc || !proc.stdin.writable) {
    return null;
  }

  const id = nextRequestId++;
  const timeoutMs = workerReady ? 25000 : 60000;

  return new Promise<TimesFmForecastOutput | null>((resolve) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      console.warn(`[TimesFM 3.0] Request ${id} timed out after ${timeoutMs}ms`);
      resolve(null);
    }, timeoutMs);

    pending.set(id, { resolve, timer });

    try {
      const payload = JSON.stringify({
        id,
        train: params.trainPrices,
        testHorizon: params.testHorizon,
        testActuals: params.testActuals,
        full: params.fullPrices,
        futureHorizon: params.futureHorizon,
        trainCovariates: params.trainCovariates,
        fullCovariates: params.fullCovariates,
      });
      proc.stdin.write(payload + '\n');
    } catch (err: any) {
      clearTimeout(timer);
      pending.delete(id);
      console.warn('[TimesFM 3.0] Failed writing to worker stdin:', err?.message || err);
      resolve(null);
    }
  });
}
