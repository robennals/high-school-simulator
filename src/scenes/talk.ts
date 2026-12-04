/**
 * Talking to someone (docs/design/scenes.md): the core of each day. You see each person on their own line —
 * where they are on the ladder, their manner, what they're into, how they feel about you, and your chemistry
 * if you know it — and choose who to talk to. Then you pick how: each way does something different, and its
 * odds come from the same things you saw on their line.
 */
import { LEVEL } from '../cards/rules';
import type { World } from '../cards/types';
import { bond, isFriend } from '../cards/world';
import { crowds } from './crowds';
import { bond as bondFx, energy, respect, win } from './fx';
import { chemistrySign, type Discovery } from './knowing';
import { into, likes, loud, mannerOf, rank, room, skill, type Manner } from './mods';
import { shortName } from './names';
import type { SceneTemplate } from './types';

/** What anyone can see about a person, plus what you know of them. */
export interface PersonLine {
  id: number;
  name: string;
  /** Place on the ladder (1 is the top), and how many they outrank. */
  place: number;
  outranks: number;
  manner: Manner;
  /** Loud (loves a laugh), quiet, or neither. */
  energy: 'loud' | 'quiet' | '';
  /** What they're visibly into: the things they love first. */
  into: string[];
  /** How they feel about you, in a few words. */
  toYou: 'your friend' | 'likes you' | 'knows you' | 'stranger' | 'dislikes you';
  /** Your chemistry, as far as you know: ? until you've spent time together. */
  chemistry: string;
  /** "leads Ethan's crowd" when they lead the crowd they're in. */
  leads: boolean;
}

const placeOf = (w: World, id: number) => [...w.rank].filter((r) => r >= w.rank[id]).length;

export function personLine(w: World, d: Discovery, you: number, id: number): PersonLine {
  const p = w.people[id];
  const b = bond(w, you, id);
  const c = crowds(w);
  return {
    id,
    name: shortName(w, id),
    place: placeOf(w, id),
    outranks: w.rank[id],
    manner: mannerOf({ w }, id),
    energy: p.personality.E === 1 ? 'loud' : p.personality.E === -1 ? 'quiet' : '',
    into: [...p.interests].sort((x, y) => y[1] - x[1]).map(([i]) => i).slice(0, 2),
    toYou: b >= LEVEL.friends ? 'your friend' : b >= LEVEL.friendly ? 'likes you' : b <= LEVEL.cool ? 'dislikes you' : b >= LEVEL.acquaintances ? 'knows you' : 'stranger',
    chemistry: chemistrySign(w, d, you, id),
    leads: c.of[id] >= 0 && c.leader.get(c.of[id]) === id,
  };
}

/** Where someone is on the ladder: "#34", or "—" while they don't outrank anybody yet. */
export const placeText = (p: PersonLine) => (p.outranks ? `#${p.place}` : '—');

/** A person's line as text: "Maya · #34 · warm, loud · into anime · stranger · ?". */
export function lineText(p: PersonLine): string {
  return [`${p.leads ? '★' : ''}${p.name}`, placeText(p), [p.manner, p.energy].filter(Boolean).join(', '), p.into.length ? `into ${p.into.join(', ')}` : '', p.toYou, p.chemistry].filter(Boolean).join(' · ');
}

/**
 * Talking with someone: ask about what they're into (closer), crack a joke (liked and respected, or less
 * respected if it flops), ask them how things work here (closer, harder with someone far above you), or
 * take them down a peg (a status contest). The odds use what was on their line.
 */
export function talkScene(w: World, you: number, them: number): SceneTemplate {
  const theirs = [...w.people[them].interests].sort((x, y) => y[1] - x[1]).map(([i]) => i);
  const topic = theirs.find((i) => w.people[you].interests.has(i)) ?? theirs[0] ?? 'the weekend';
  return {
    id: `talk-${them}`,
    title: `Talking with ${shortName(w, them)}`,
    teaches: 'Getting on with someone is easier when you talk about what they care about; status moves win standing and cost liking.',
    places: ['hallway', 'class', 'lunch', 'practice'],
    cast: () => ({ them }),
    start: 'talk',
    beats: {
      talk: {
        text: 'You end up next to {them}.',
        options: [
          {
            move: 'listen',
            label: `Ask {them} about ${topic}`,
            roll: [into('them', topic), likes('them')],
            hit: { text: `{them} lights up and talks about ${topic} for ten minutes. You actually get it.`, fx: [bondFx('you', 'them', 2)] },
            mixed: { text: `{them} tells you a bit about ${topic}. It’s fine.`, fx: [bondFx('you', 'them', 1)] },
            miss: { text: '{them} gives a short answer and looks at {them.his} phone.', fx: [energy(-1)] },
          },
          {
            move: 'joke',
            label: 'Crack a joke',
            cost: 1,
            roll: [skill('humor'), loud('them')],
            hit: { text: '{them} laughs out loud, and so does everyone near you.', fx: [bondFx('you', 'them', 1), respect('watchers', 'you', 1)] },
            mixed: { text: '{them} smiles. Close enough.', fx: [bondFx('you', 'them', 1)] },
            miss: { text: 'Nobody laughs. {them} looks away politely.', fx: [respect('watchers', 'you', -1), energy(-1)] },
          },
          {
            move: 'ask',
            label: 'Ask {them} how things work around here',
            roll: [likes('them'), rank('them')],
            hit: { text: '{them} gives you the real rundown: which teachers to avoid, where not to sit.', fx: [bondFx('you', 'them', 2)] },
            mixed: { text: '“Uh, you’ll figure it out.” A couple of tips, anyway.', fx: [bondFx('you', 'them', 1)] },
            miss: { text: '{them} shrugs and turns back to {them.his} friends.', fx: [energy(-1)] },
          },
          {
            move: 'assert',
            label: 'Take {them} down a peg',
            cost: 1,
            when: (ctx) => !isFriend(ctx.w, ctx.you, them),
            roll: [rank('them'), room('them')],
            hit: { text: 'You get the last word, and people notice. {them} doesn’t love it.', fx: [win('you', 'them'), bondFx('you', 'them', -1)] },
            mixed: { text: 'It’s a draw. {them} gives you a look.', fx: [bondFx('you', 'them', -1)] },
            miss: { text: '{them} turns it right back on you, and gets the laugh.', fx: [win('them', 'you'), bondFx('you', 'them', -1), energy(-1)] },
          },
          {
            move: 'withdraw',
            label: 'Just listen to the conversation',
            hit: { text: 'You mostly listen. You learn a bit about {them}, and nobody minds you being there.', fx: [] },
          },
        ],
      },
    },
  };
}
