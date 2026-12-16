// One short-lived decoder for the two cached stage assets.
let worker;
const jobs = new Map();

function finish(kind, error, result) {
  const job = jobs.get(kind);
  if (!job) return;
  jobs.delete(kind);
  clearTimeout(job.timer);
  if (error) job.reject(new Error(error));
  else job.resolve(result);
  if (!jobs.size) {
    worker.terminate();
    worker = null;
  }
}

export function decodeAsset(kind, url) {
  return new Promise((resolve, reject) => {
    if (!worker) {
      worker = new Worker(new URL('./assetWorker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => finish(data.kind, data.error, data.result);
      worker.onerror = worker.onmessageerror = event => {
        for (const key of jobs.keys()) finish(key, event.message || 'Decoder unavailable');
      };
    }
    if (jobs.has(kind)) return reject(new Error('Duplicate decoder request'));
    const job = { resolve, reject };
    jobs.set(kind, job);
    fetch(url).then(response => {
      if (!response.ok) throw Error('Asset HTTP ' + response.status);
      return response.arrayBuffer();
    }).then(bytes => {
      if (jobs.get(kind) !== job) return;
      job.timer = setTimeout(() => finish(kind, 'Decoder timeout'), 15000);
      worker.postMessage({ kind, bytes }, [bytes]);
    }).catch(error => {
      if (jobs.get(kind) === job) finish(kind, error.message);
    });
  });
}
