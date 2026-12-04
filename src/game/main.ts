/** Entry point: title screen → profile → loading → the game (on the card rules, src/play). */
import { runDay, seatLunch } from '../sim/day';
import { createWorld } from '../sim/generate';
import { chooseProfile } from '../play/profile';
import { CardGame } from '../play/game';
import { CARD_TIPS, CARD_WELCOME } from '../play/tips';
import { loadGame } from '../play/save';
import { titleSpots } from './places';
import { SchoolScene } from './scene';
import { wireButtonSounds } from './sfx';
import { loadingScreen, titleScreen } from './title';
import { Coach, showWelcome } from './tutorial';

const ui = document.getElementById('ui')!;
const sceneEl = document.getElementById('scene')!;
wireButtonSounds(ui);

/** A living school behind the title screen: a random school a few days in — lunch in the cafeteria, the teams out on the field. */
function backdrop(): SchoolScene {
  const world = createWorld({ students: 200, weeks: 1, seed: Math.floor(Math.random() * 1e9), follow: null, storyteller: false });
  for (let d = 0; d < 3; d++) runDay(world);
  const scene = new SchoolScene(sceneEl, Math.ceil(world.students.length / 7));
  scene.setSpots(world.students, titleSpots(world, scene.lunchSpots(seatLunch(world).tables)), -1);
  scene.setAttract(true);
  return scene;
}

const nextFrame = () => new Promise((r) => setTimeout(r, 60));

async function start() {
  const scene = backdrop();
  for (;;) {
    document.body.className = 'title';
    const saved = await loadGame().catch(() => null);
    const choice = await titleScreen(ui, saved?.label ?? null);
    if (choice === 'continue' && saved) {
      document.body.className = '';
      loadingScreen(ui, 'Opening your school…');
      await nextFrame();
      await new CardGame(ui, scene, { save: saved }, new Coach(false, CARD_TIPS)).run();
      return;
    }
    // In the tutorial, a coach explains each thing the first time you meet it.
    const coach = new Coach(choice === 'tutorial', CARD_TIPS);
    if (choice === 'tutorial') await showWelcome(CARD_WELCOME);
    document.body.className = 'creating';
    const setup = await chooseProfile(ui, coach);
    if (!setup) {
      coach.dispose();
      continue; // back to the title screen
    }
    document.body.className = '';
    loadingScreen(ui, 'Building your school…');
    await nextFrame();
    // ?npcs=table runs your conversations on the table rules: only you roll, the others draw from their decks.
    const npcs = new URLSearchParams(location.search).get('npcs') === 'table' ? 'table' : 'ai';
    const game = new CardGame(ui, scene, { profile: setup, npcs }, coach);
    await game.run();
    return;
  }
}

void start();
