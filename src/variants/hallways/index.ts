/** Hallways as the shared title screen plays it: saving, choosing who you are, and the game. */
import './style.css';
import { createWorld } from './world/create';
import { HallwaysGame } from './play/game';
import { loadGame } from './play/save';
import { chooseSetup } from './play/setup';
import type { Variant } from '../variant';

export const variant: Variant = {
  saved: async () => loadGame()?.label ?? null,

  async play(ui, _scene, start) {
    const saved = start === 'continue' ? loadGame() : null;
    if (saved) {
      await new HallwaysGame(ui, saved.world).run();
      return 'played';
    }
    // There's no tutorial yet: "tutorial" starts a new game like "new".
    document.body.className = 'hallways';
    const you = await chooseSetup(ui);
    if (!you) return 'back';
    await new HallwaysGame(ui, createWorld(Math.floor(Math.random() * 1e9), you)).run();
    return 'played';
  },
};
