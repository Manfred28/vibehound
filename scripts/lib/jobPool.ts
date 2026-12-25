/** Spreads seeded jobs over child processes. Results come back in job order. */
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

export function runJobs<Job extends object, Result>(worker: string, jobs: Job[]): Promise<Result[]> {
  const results: Result[] = new Array(jobs.length);
  const workerPath = fileURLToPath(new URL(`./${worker}`, import.meta.url));
  const workers = Math.min(jobs.length, 8, availableParallelism());
  let next = 0;

  const drain = () =>
    new Promise<void>((resolve, reject) => {
      const child = fork(workerPath);
      let current = -1;
      const feed = () => {
        if (next >= jobs.length) {
          current = -1;
          child.disconnect();
          return;
        }
        current = next;
        next += 1;
        child.send(jobs[current]);
      };
      child.on('message', (result: Result) => {
        results[current] = result;
        feed();
      });
      child.on('error', reject);
      child.on('exit', (code) => {
        if (current < 0 && code === 0) resolve();
        else reject(new Error(`${worker} died (exit ${code}) on ${JSON.stringify(jobs[current])}`));
      });
      feed();
    });

  return Promise.all(Array.from({ length: workers }, drain)).then(() => results);
}
