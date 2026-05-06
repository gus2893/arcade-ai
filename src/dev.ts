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
  document.body.innerHTML = `<pre style="color:#f87171;padding:1rem">${e}</pre>`;
  throw e;
}

canvas.width = def.scenes[0]!.width;
canvas.height = def.scenes[0]!.height;

const state = loadGame(def);
runGame(state, canvas);
