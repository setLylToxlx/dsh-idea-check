import {parentPort} from 'node:worker_threads';
import {createSearch} from './online.mjs';
const run = createSearch();
parentPort.on('message', async input => {
  try { parentPort.postMessage({result:await run(input)}); }
  catch (e) { parentPort.postMessage({error:e.message}); }
});
