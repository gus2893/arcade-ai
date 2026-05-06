/** Dev-mode entry point. Loaded by index.html via Vite. */
import { validateGame, loadGame, runGame } from './index';
import helloGame from '../examples/hello.game.json';

const canvas = document.getElementById('canvas');
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('dev.ts: #canvas element not found or wrong type');
}

let def;
try {
  def = validateGame(helloGame);
} catch (e) {
  const pre = document.createElement('pre');
  pre.style.cssText = 'color:#f87171;padding:1rem';
  pre.textContent = String(e);
  document.body.appendChild(pre);
  throw e;
}

canvas.width = def.scenes[0]!.width;
canvas.height = def.scenes[0]!.height;

const state = loadGame(def);
try {
  await runGame(state, canvas);
} catch (e) {
  const pre = document.createElement('pre');
  pre.style.cssText = 'color:#f87171;padding:1rem';
  pre.textContent = String(e);
  document.body.appendChild(pre);
  throw e;
}
