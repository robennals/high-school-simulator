/** This variant as the shared title screen plays it: saving, the tutorial, making a character, and the game. */
import './style.css';
import { loadingScreen } from '../../game/title';
import { Coach, showWelcome } from '../../game/tutorial';
import { CardGame } from './play/game';
import { chooseProfile } from './play/profile';
import { loadGame } from './play/save';
import { CARD_TIPS, CARD_WELCOME } from './play/tips';
import type { Variant } from '../variant';

const nextFrame = () => new Promise((r) => setTimeout(r, 60));

export const variant: Variant = {
  saved: async () => (await loadGame().catch(() => null))?.label ?? null,

  async play(ui, scene, start) {
    const saved = start === 'continue' ? await loadGame().catch(() => null) : null;
    if (saved) {
      document.body.className = '';
      loadingScreen(ui, 'Opening your school…');
      await nextFrame();
      await new CardGame(ui, scene, { save: saved }, new Coach(false, CARD_TIPS)).run();
      return 'played';
    }
    // In the tutorial, a coach explains each thing the first time you meet it.
    const coach = new Coach(start === 'tutorial', CARD_TIPS);
    if (start === 'tutorial') await showWelcome(CARD_WELCOME);
    document.body.className = 'creating';
    const setup = await chooseProfile(ui, coach);
    if (!setup) {
      coach.dispose();
      return 'back';
    }
    document.body.className = '';
    loadingScreen(ui, 'Building your school…');
    await nextFrame();
    // ?npcs=table runs your conversations on the table rules: the others draw from their decks.
    const npcs = new URLSearchParams(location.search).get('npcs') === 'table' ? 'table' : 'ai';
    await new CardGame(ui, scene, { profile: setup, npcs }, coach).run();
    return 'played';
  },
};
