/**
 * Things you choose to do, as opposed to scenes the storyteller deals (docs/design/knowing.md): asking a
 * friend for help with what they're good at, and trying out for a team. Each is a short scene built for the
 * person and skill you picked, so it shows odds, reasons and dice like every other scene.
 */
import { LEVEL } from '../cards/rules';
import { bond, isFriend } from '../cards/world';
import { ACTIVITIES, type Ability } from '../sim/content';
import { bond as bondFx, energy, grades, hangout, join, skillUp } from './fx';
import { KNOWING, daysWith, goodAt, skillNote, type Discovery } from './knowing';
import { likes, skill } from './mods';
import type { ModRule, SceneTemplate } from './types';
import type { World } from '../cards/types';

const SKILL_WORDS: Record<Ability, string> = { humor: 'being funnier', athletics: 'sports', academics: 'schoolwork', arts: 'art and music', style: 'your style', tech: 'tech' };

/** Who you could ask for help, and with what: people you know (Acquaintance or closer) who you think are good at something you're worse at. */
export function helpers(w: World, d: Discovery, you: number): { id: number; ability: Ability; sure: boolean }[] {
  const out: { id: number; ability: Ability; sure: boolean }[] = [];
  for (const [id] of d.days) {
    if (id === you || bond(w, you, id) < LEVEL.acquaintances || !skillNote(w, d, id)) continue;
    const sure = daysWith(d, id) >= KNOWING.skillKnownAfter;
    const ability = sure ? goodAt(w, id) : d.skillGuess.get(id)!;
    if (w.people[you].abilities[ability] < 5) out.push({ id, ability, sure });
  }
  return out.sort((a, b) => bond(w, you, b.id) - bond(w, you, a.id));
}

/** Their level at it: 5 +1 ("they're great at it"). */
const theyreGreat =
  (ability: Ability): ModRule =>
  (ctx) =>
    ctx.w.people[ctx.cast.helper].abilities[ability] >= 5 ? [{ d: 1, why: 'they’re great at it' }] : [];

/**
 * Ask someone for help with what they're good at. How likely they are to help depends on how close you are;
 * if they help, you get better at it yourself (and with schoolwork, your grades go up), and asking brings
 * you closer. If they're not actually good at it, you find out.
 */
export function helpScene(w: World, you: number, helper: number, ability: Ability): SceneTemplate {
  const able = w.people[helper].abilities[ability] > w.people[you].abilities[ability] && goodAt(w, helper) === ability;
  const gain = ability === 'academics' ? [skillUp(ability), grades(1)] : [skillUp(ability)];
  return {
    id: `help-${helper}-${ability}`,
    title: `Asking for help with ${SKILL_WORDS[ability]}`,
    teaches: 'Asking someone for help builds the friendship, and how likely they are to say yes depends on how close you are.',
    places: ['evening'],
    cast: () => ({ helper }),
    start: 'ask',
    beats: {
      ask: {
        text: able
          ? `You text {helper}: could {helper.he} help you with ${SKILL_WORDS[ability]} sometime?`
          : `You text {helper} about ${SKILL_WORDS[ability]}. “Me? Honestly, I’m not that into it,” {helper.he} writes back. Not {helper.his} thing after all.`,
        options: able
          ? [
              {
                move: 'ask',
                label: 'Ask',
                roll: [likes('helper'), theyreGreat(ability)],
                hit: {
                  text: `“Sure, come over tomorrow.” {helper} spends an hour showing you how {helper.he} does it. It clicks. You’re better at ${SKILL_WORDS[ability]} now, and you two have a thing.`,
                  fx: [...gain, bondFx('you', 'helper', 2), hangout('helper')],
                },
                mixed: {
                  text: `“I’ve only got a few minutes, but okay.” {helper} sends you some tips and a video. It helps a little.`,
                  fx: [...(ability === 'academics' ? [grades(1)] : []), bondFx('you', 'helper', 1)],
                },
                miss: {
                  text: '“Ah, sorry, I’m swamped this week.” Fair enough. Maybe another time.',
                  fx: [],
                },
              },
              { move: 'withdraw', label: 'Never mind', hit: { text: 'You delete the text before sending it.', fx: [] } },
            ]
          : [{ move: 'withdraw', label: 'Okay', hit: { text: 'At least now you know.', fx: [] } }],
      },
    },
  };
}

/** Teams you could try out for: not on one yet, the right team for you, and at least decent at its skill. */
export function tryouts(w: World, you: number): (typeof ACTIVITIES)[number][] {
  const me = w.people[you];
  if (me.activity) return [];
  return ACTIVITIES.filter((a) => (!a.gender || a.gender === me.gender) && me.abilities[a.ability] >= 2);
}

/** A friend already on the team vouches for you: +1. */
const vouched =
  (activity: string): ModRule =>
  (ctx) => {
    const friend = ctx.w.people.find((p) => p.activity === activity && isFriend(ctx.w, ctx.you, p.id));
    return friend ? [{ d: 1, why: `${friend.name.split(' ')[0]}, a friend on the team, vouches for you` }] : [];
  };

/** Try out (or sign up) for a team: rolled on the skill it needs, plus a friend on the team. */
export function tryoutScene(activity: string): SceneTemplate {
  const def = ACTIVITIES.find((a) => a.id === activity)!;
  return {
    id: `tryout-${activity}`,
    title: def.tryout ? `Tryouts: ${def.name}` : `Signing up: ${def.name}`,
    teaches: 'Getting onto a team takes skill, and friends already on it help you in.',
    places: ['evening'],
    cast: () => ({}),
    start: 'go',
    beats: {
      go: {
        text: def.tryout ? `Tryouts for ${def.name} are after school. Everyone’s watching everyone.` : `${def.name} meets after school. You go along to see what it’s like.`,
        options: [
          {
            move: 'approach',
            label: def.tryout ? 'Give it everything' : 'Join in',
            cost: 1,
            roll: [skill(def.ability), vouched(activity)],
            hit: { text: `You’re in. Practice is Monday to Thursday.`, fx: [join(activity)] },
            mixed: { text: `You’re in, just. You’ll be on the edge of things for a while.`, fx: [join(activity), energy(-1)] },
            miss: { text: def.tryout ? 'Not this time. The list goes up and your name isn’t on it. You could try again next week.' : 'It’s not clicking yet. You could come back next week.', fx: [energy(-1)] },
          },
          { move: 'withdraw', label: 'Maybe next week', hit: { text: 'You go home instead.', fx: [] } },
        ],
      },
    },
  };
}
