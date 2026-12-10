/** Entry point: title screen → the chosen variant of the game (src/variants), which takes it from there. */
import { runDay, seatLunch } from '../sim/day';
import { createWorld } from '../sim/generate';
import { VARIANTS, variantById } from '../variants';
import { titleSpots } from './places';
import { SchoolScene } from './scene';
import { wireButtonSounds } from './sfx';
import { titleScreen } from './title';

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

/** Which variant to play: ?variant= in the address, else the one picked last time, else the default. */
const VARIANT_KEY = 'variant';
function firstVariant(): string {
  return new URLSearchParams(location.search).get('variant') ?? localStorage.getItem(VARIANT_KEY) ?? VARIANTS[0].id;
}

async function start() {
  const scene = backdrop();
  let entry = variantById(firstVariant());
  for (;;) {
    document.body.className = 'title';
    const variant = await entry.load();
    const choice = await titleScreen(ui, await variant.saved(), { variants: VARIANTS, current: entry.id });
    if (typeof choice === 'object') {
      entry = variantById(choice.variant);
      localStorage.setItem(VARIANT_KEY, entry.id);
      continue;
    }
    if ((await variant.play(ui, scene, choice)) === 'played') return;
  }
}

void start();
