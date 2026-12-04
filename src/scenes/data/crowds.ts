/**
 * Scenes about crowds (docs/design/crowds.md): the leader's call, a freeze-out, and splitting off. They
 * show how crowd leaders keep power (deciding plans, deciding who's in) and how they lose it (a coalition
 * that wins in front of the crowd, or a faction that leaves).
 */
import { backers, crowds } from '../crowds';
import { any, crowdHere } from '../cast';
import { bond, energy, respect, split, story, win } from '../fx';
import { likes, room } from '../mods';
import type { SceneTemplate } from '../types';

export const CROWD_SCENES: SceneTemplate[] = [
  {
    id: 'leaders-call',
    title: 'Friday plans',
    teaches: 'A crowd’s leader decides its plans; changing them works when the crowd is already with you, and quietly finding out first helps.',
    places: ['lunch'],
    cast: (ctx) => {
      const { mates, leader } = crowdHere(ctx);
      const mate = any(ctx, mates.filter((m) => m !== leader));
      if (leader === undefined || mate === undefined) return null;
      return { leader, mate };
    },
    start: 'plan',
    beats: {
      plan: {
        text: '{leader} has decided Friday. “Mall. Everyone. Five o’clock.” Nobody asked. {mate} had been talking all week about the lake, and goes quiet.',
        options: [
          {
            move: 'goalong',
            label: 'Say the mall works',
            hit: {
              text: '“Mall works.” {leader} nods like that was never in doubt. {mate} pokes at {mate.his} lunch.',
              fx: [bond('you', 'leader', 1), bond('you', 'mate', -1)],
            },
          },
          {
            move: 'assert',
            label: 'Say the lake sounds better',
            cost: 1,
            roll: [room('leader'), likes('leader')],
            hit: {
              text: '“What about the lake? {mate} found a spot.” {mate} jumps in, then two more. {leader} looks around the table and shrugs. “Fine. Lake.” Everyone saw who changed it.',
              fx: [win('you', 'leader'), bond('you', 'mate', 2), bond('you', 'leader', -1)],
            },
            mixed: {
              text: '“What about the lake?” Half the table perks up, half looks at {leader}. “Mall,” {leader} says again. You go to the mall. {mate} sits next to you on the bus.',
              fx: [bond('you', 'mate', 2), bond('you', 'leader', -1)],
            },
            miss: {
              text: '“What about the lake?” Silence. {leader} raises an eyebrow. “Then go to the lake.” Somebody laughs. Nobody goes to the lake.',
              fx: [win('leader', 'you'), energy(-1)],
            },
          },
          {
            move: 'listen',
            label: 'Quietly ask {mate} about the lake spot',
            hit: {
              text: 'You lean over. “Where’s the lake spot?” {mate} lights up and shows you pictures under the table. There’s a rope swing. Across the table, two others are listening.',
              fx: [bond('you', 'mate', 2)],
              next: 'quietly',
            },
          },
        ],
      },
      quietly: {
        text: '“We should just do the lake next week,” {mate} whispers. “If you say it, people will come.”',
        options: [
          {
            move: 'invite',
            label: 'Say it to the table: lake next Friday, whoever wants',
            cost: 1,
            roll: [room('leader'), likes('mate')],
            hit: {
              text: '“Lake next Friday, whoever wants to come.” Three hands go up before {leader} says anything. {leader} says, “Maybe,” which means yes.',
              fx: [win('you', 'leader'), respect('watchers', 'you', 1), bond('you', 'mate', 1)],
            },
            mixed: {
              text: '“Lake next Friday?” Two people say maybe. {leader} doesn’t say anything, which is its own answer. It might happen.',
              fx: [bond('you', 'mate', 1), bond('you', 'leader', -1)],
            },
            miss: {
              text: '“Lake next Friday?” {leader} talks right over you about the mall. Nobody picks it back up.',
              fx: [win('leader', 'you')],
            },
          },
          {
            move: 'withdraw',
            label: 'Say maybe, and leave it for now',
            hit: {
              text: '“Maybe.” {mate} nods. “Yeah. Maybe.” It’s a plan you both know about now.',
              fx: [bond('you', 'mate', 1)],
            },
          },
        ],
      },
    },
  },

  {
    id: 'freeze-out',
    title: 'Don’t save a seat',
    teaches: 'Leaders keep power by deciding who’s in; going along costs the person frozen out, and pushing back works best with the crowd behind you.',
    places: ['lunch'],
    cast: (ctx) => {
      const c = crowds(ctx.w);
      const { leader } = crowdHere(ctx);
      if (leader === undefined) return null;
      const away = (c.members.get(c.of[ctx.you]) ?? []).filter((m) => m !== ctx.you && m !== leader && !ctx.present.includes(m));
      const target = any(ctx, away);
      return target === undefined ? null : { leader, target };
    },
    start: 'word',
    beats: {
      word: {
        text: '{target} is out sick. {leader} leans in. “Don’t save a seat for {target} tomorrow. {target.He}’s been so annoying lately.” A couple of people nod. Nobody asks what {target} did.',
        options: [
          {
            move: 'goalong',
            label: 'Nod',
            hit: {
              text: 'You nod. Tomorrow {target} comes in with a tray and there’s no chair. {target.He} stands there a second, then goes and sits by the windows. {leader} doesn’t look up.',
              fx: [bond('you', 'leader', 1), bond('you', 'target', -2), story('leaveout', 'leader', 'target')],
            },
          },
          {
            move: 'include',
            label: 'Say you’ll save {target.him} a seat anyway',
            cost: 1,
            roll: [room('leader'), likes('leader')],
            hit: {
              text: '“I’ll save {target.him} one. {target.He}’s fine.” Someone says, “Yeah, same.” {leader} shrugs, “Whatever,” and drops it. Tomorrow {target} sits down like nothing happened.',
              fx: [win('you', 'leader'), bond('you', 'target', 2), bond('you', 'leader', -1)],
            },
            mixed: {
              text: '“I’ll save {target.him} one.” You do. {target} sits with you, and {leader} spends lunch talking to everyone but the two of you.',
              fx: [bond('you', 'target', 2), bond('you', 'leader', -2)],
            },
            miss: {
              text: '“I’ll save {target.him} one.” “Cool,” {leader} says. “You two can sit together, then.” Tomorrow you do, at the end of the table, a little apart.',
              fx: [win('leader', 'you'), bond('you', 'target', 1), bond('you', 'leader', -2), story('leaveout', 'leader', 'you')],
            },
          },
          {
            move: 'standup',
            label: 'Ask what {target} actually did',
            cost: 2,
            roll: [room('leader'), likes('leader')],
            hit: {
              text: '“Wait, what did {target.he} actually do?” {leader} opens {leader.his} mouth and nothing specific comes out. “{target.He}’s just… annoying.” The table moves on. Tomorrow there’s a chair for {target}.',
              fx: [win('you', 'leader'), respect('watchers', 'you', 1), bond('you', 'target', 1)],
            },
            mixed: {
              text: '“What did {target.he} do?” “It’s a whole thing,” {leader} says, and won’t say. Nobody saves a seat, but nobody takes {leader}’s side out loud either.',
              fx: [bond('you', 'leader', -1)],
            },
            miss: {
              text: '“What did {target.he} do?” “Why do you care so much?” {leader} says. A couple of people look at you like you’re next.',
              fx: [win('leader', 'you'), bond('you', 'leader', -2), energy(-1)],
            },
          },
          {
            move: 'openup',
            label: 'Text {target} tonight that something’s up',
            hit: {
              text: 'You text {target}: “heads up, {leader} is being weird about you.” Three dots for a long time. Then: “thanks. seriously.” Tomorrow {target} sits somewhere else, with {target.his} dignity.',
              fx: [bond('you', 'target', 3), bond('you', 'leader', -1)],
            },
          },
        ],
      },
    },
  },

  {
    id: 'split-off',
    title: 'By the windows',
    teaches: 'Most crowds change by splitting, not by overthrowing the leader; leaving costs the old leader’s goodwill.',
    places: ['lunch'],
    cast: (ctx) => {
      const c = crowds(ctx.w);
      const { leader } = crowdHere(ctx);
      if (leader === undefined) return null;
      const here = backers(ctx.w, c, ctx.you).filter((b) => ctx.present.includes(b));
      if (here.length < 2) return null;
      const [a, b] = ctx.w.rng.shuffle(here);
      return { leader, a, b };
    },
    start: 'again',
    beats: {
      again: {
        text: '{leader} talks over {b} for the third time this lunch. {a} catches your eye and rolls {a.his} eyes. On the way out, {a} falls in next to you and {b}. “We could just sit by the windows tomorrow. The three of us.”',
        options: [
          {
            move: 'assert',
            label: 'Say let’s do it',
            hit: {
              text: 'Tomorrow you take the table by the windows. It’s quieter. {b} finishes a whole story for once. Across the room, {leader} looks over once and then doesn’t look again.',
              fx: [split('a', 'b'), bond('you', 'a', 1), bond('you', 'b', 1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Say you’d rather not make it a thing',
            hit: {
              text: '“I don’t want to make it a thing.” {a} shrugs. “Yeah. Okay.” Tomorrow everyone sits where they always do, and {leader} talks over {b} again.',
              fx: [bond('you', 'a', -1), bond('you', 'b', -1)],
            },
          },
          {
            move: 'gossip',
            label: 'Mention to {leader} that people are fed up',
            roll: [likes('leader')],
            hit: {
              text: 'You tell {leader} people feel talked over. {leader} is quiet, then asks {b} a question at lunch and actually waits for the answer. Nobody knows it was you.',
              fx: [bond('you', 'leader', 1)],
            },
            mixed: {
              text: 'You tell {leader}. “Who said that?” You don’t say. {leader} is nicer for two days, then figures out it was {a}.',
              fx: [bond('you', 'leader', 1), bond('you', 'a', -1)],
            },
            miss: {
              text: 'You tell {leader}. By the next morning everyone knows that {a} and {b} were complaining, and that you told. {a} doesn’t look at you.',
              fx: [bond('you', 'leader', 1), bond('you', 'a', -3), bond('you', 'b', -3)],
            },
          },
        ],
      },
    },
  },
];
