import { validateGame, loadGame, runGame } from './index';
import helloGame from '../examples/hello.game.json';

const canvas = document.getElementById('canvas');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('dev: no #canvas element');

const def = validateGame(helloGame);
canvas.width = def.scenes[0]!.width;
canvas.height = def.scenes[0]!.height;

const state = loadGame(def);
runGame(state, canvas);
