/**
 * The first three scenes, written as examples for the rest (docs/design/scene-writing.md).
 */
import { LEVEL } from '../../cards/rules';
import { bond as bondOf } from '../../cards/world';
import { any, edgiest, friends, here, rivals, strangers } from '../cast';
import { bond, energy, respect, story, win } from '../fx';
import { friendsHere, likes, rank, room, skill } from '../mods';
import type { SceneTemplate } from '../types';

export const CORE: SceneTemplate[] = [
  {
    id: 'open-seat',
    title: 'The empty chair',
    teaches: 'Joining a group goes better when you join what they are already doing.',
    places: ['lunch'],
    cast: (ctx) => {
      // A table of real strangers: nobody here is even Friendly with you yet.
      const s = strangers(ctx);
      if (s.length < 2 || s.length < ctx.present.length) return null;
      const host = edgiest(ctx, s)!;
      const other = any(ctx, s.filter((p) => p !== host))!;
      return { host, other };
    },
    start: 'chair',
    beats: {
      chair: {
        text: 'The table by the window has one empty chair. {host} is in the middle of a story and {other} is laughing. Nobody looks up.',
        options: [
          {
            move: 'approach',
            label: 'Ask if the seat’s free',
            cost: 1,
            roll: [likes('host'), skill('style')],
            hit: {
              text: '{host} glances at the chair, then at you. “Yeah, go for it.” {other} slides a tray over to make room, and {host} goes back to the story, turning it a little toward you.',
              fx: [bond('you', 'host', 2), bond('you', 'other', 1)],
              next: 'in',
            },
            mixed: {
              text: '“I guess,” {host} says. You sit. The story goes on without you, and for a while nobody looks your way.',
              fx: [bond('you', 'host', 1)],
              next: 'in',
            },
            miss: {
              text: '“Someone’s sitting there.” Nobody is. {other} studies a fry. You take your tray to the end of another table.',
              fx: [bond('you', 'host', -1), energy(-1), story('leaveout', 'host', 'you')],
            },
          },
          {
            move: 'assert',
            label: 'Just sit down, like you belong',
            cost: 1,
            roll: [rank('host'), skill('style')],
            hit: {
              text: 'You set your tray down and pick up the thread: “Wait, then what happened?” {host} grins and keeps going, a little more to you than before.',
              fx: [bond('you', 'host', 1), bond('you', 'other', 1), respect('watchers', 'you', 1)],
              next: 'in',
            },
            mixed: {
              text: 'You sit. {host} stops mid-sentence and looks at you a beat too long. “Okay, then.” The story picks back up, a little quieter.',
              fx: [bond('you', 'host', -1), win('host', 'you')],
              next: 'in',
            },
            miss: {
              text: '“Uh, we’re kind of in the middle of something?” {other} laughs, and not with you. You stand back up with your tray.',
              fx: [bond('you', 'host', -1), win('host', 'you'), energy(-2), story('leaveout', 'host', 'you')],
            },
          },
          {
            move: 'withdraw',
            label: 'Keep walking and find somewhere quieter',
            hit: {
              text: 'You walk past. At the quiet table by the vending machines, a kid in headphones nods at you. Not much of a lunch, but not a bad one.',
              fx: [energy(1)],
            },
          },
        ],
      },
      in: {
        text: '{other} turns to you. “Wait, are you new? I feel like I’ve never seen you.”',
        options: [
          {
            move: 'listen',
            label: 'Say where you went to middle school, and ask about theirs',
            hit: {
              text: '“No way, my cousin went there.” For the rest of lunch you’re part of it. Not the center, but in.',
              fx: [bond('you', 'other', 2), bond('you', 'host', 1)],
            },
          },
          {
            move: 'assert',
            label: 'Joke about being the mysterious new kid',
            roll: [skill('humor'), likes('other')],
            hit: {
              text: '{host} actually laughs. “Okay, mystery kid.” By the end of lunch the nickname has stuck, and it’s a good one.',
              fx: [bond('you', 'host', 2), bond('you', 'other', 2), respect('watchers', 'you', 1)],
            },
            mixed: {
              text: 'A polite laugh. “Ha, okay,” {other} says, and checks {other.his} phone.',
              fx: [bond('you', 'other', 1)],
            },
            miss: {
              text: 'Silence. “Sooo… anyway,” {host} says, and the story starts again.',
              fx: [bond('you', 'host', -1), bond('you', 'other', -1), energy(-1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Just say “yeah” and eat',
            hit: {
              text: '“Cool.” The conversation goes on around you. At least you have a seat.',
              fx: [],
            },
          },
        ],
      },
    },
  },

  {
    id: 'friend-teased',
    title: 'The drawing',
    teaches: 'Standing up for a friend works best when the room is already with you, and costs the friendship most when you laugh along.',
    places: ['lunch'],
    cast: (ctx) => {
      const friend = any(ctx, friends(ctx));
      if (friend === undefined) return null;
      const teaser = edgiest(ctx, here(ctx, [friend]).filter((p) => bondOf(ctx.w, p, friend) < LEVEL.friendly && bondOf(ctx.w, p, ctx.you) < LEVEL.friends));
      if (teaser === undefined || ctx.w.people[teaser].personality.statusDrive === 0) return null;
      return { friend, teaser };
    },
    start: 'drawing',
    beats: {
      drawing: {
        text: '{teaser} picks up the dragon {friend} has been drawing and holds it up. “Did you draw this in, like, second grade?” A couple of people laugh. {friend} grabs for it and misses.',
        options: [
          {
            move: 'standup',
            label: 'Tell {teaser} to give it back',
            cost: 2,
            roll: [room('teaser'), rank('teaser')],
            hit: {
              text: '“Give it back. It’s actually good.” {teaser} looks around for backup, doesn’t find any, and drops the drawing on the table. “Relax, it’s a joke.” {friend} smooths it out and bumps your shoulder.',
              fx: [win('you', 'teaser'), bond('you', 'friend', 3), bond('you', 'teaser', -2), respect('watchers', 'you', 1)],
            },
            mixed: {
              text: '“Give it back.” {teaser} does, after one more lap of the table and a “wow, okay, sorry.” Some people roll their eyes at {teaser.him}, some at you. {friend} gets the drawing back.',
              fx: [bond('you', 'friend', 2), bond('you', 'teaser', -2), energy(-1)],
            },
            miss: {
              text: '“Ooh, {friend} has a bodyguard.” More laughing, at both of you now. {teaser} tosses the drawing back. It lands in ketchup.',
              fx: [win('teaser', 'you'), bond('you', 'friend', 1), bond('you', 'teaser', -2), story('putdown', 'teaser', 'friend')],
              next: 'after',
            },
          },
          {
            move: 'assert',
            label: 'Turn the joke on {teaser}',
            cost: 1,
            roll: [skill('humor'), room('teaser')],
            hit: {
              text: '“Says the person who drew a stick figure in art and called it abstract.” The table cracks up. {teaser} hands the drawing back with a face.',
              fx: [win('you', 'teaser'), bond('you', 'friend', 2), bond('you', 'teaser', -1)],
            },
            mixed: {
              text: 'A few people laugh. {teaser} holds the drawing a second longer to show it was {teaser.his} idea to give it back, then does.',
              fx: [bond('you', 'friend', 1), bond('you', 'teaser', -1)],
            },
            miss: {
              text: 'Nobody laughs. “Was that supposed to be a comeback?” Now it’s the two of you.',
              fx: [win('teaser', 'you'), energy(-1), story('putdown', 'teaser', 'friend')],
              next: 'after',
            },
          },
          {
            move: 'goalong',
            label: 'Laugh along',
            hit: {
              text: 'You laugh. It’s easier. {teaser} hands the drawing back. {friend} folds it up, puts it away, and is quiet for the rest of lunch.',
              fx: [bond('you', 'teaser', 1), bond('you', 'friend', -3), story('putdown', 'teaser', 'friend')],
            },
          },
          {
            move: 'withdraw',
            label: 'Stay out of it',
            hit: {
              text: '{teaser} gets bored and drops it. {friend} doesn’t say anything to you about it, and neither of you brings it up.',
              fx: [bond('you', 'friend', -1)],
            },
          },
        ],
      },
      after: {
        text: 'Later, at the lockers, {friend} catches up with you. “Hey. Thanks for, you know. Even if it didn’t really work.”',
        options: [
          {
            move: 'listen',
            label: 'Ask if {friend.he}’s okay',
            hit: {
              text: '“Yeah. It’s just {teaser}.” {friend.He} shrugs, but walks the rest of the way with you.',
              fx: [bond('you', 'friend', 1)],
            },
          },
          {
            move: 'openup',
            label: 'Admit your heart was pounding',
            hit: {
              text: '“Same,” {friend} laughs. “Mine still is.” It’s the most either of you has said all week.',
              fx: [bond('you', 'friend', 2)],
            },
          },
        ],
      },
    },
  },

  {
    id: 'outfit-jab',
    title: 'At the lockers',
    teaches: 'A jab is a test: answering calmly, or with a laugh, usually beats answering hard.',
    places: ['hallway'],
    cast: (ctx) => {
      const teaser = edgiest(ctx, rivals(ctx));
      if (teaser === undefined || ctx.w.people[teaser].personality.statusDrive === 0) return null;
      const watcher = any(ctx, here(ctx, [teaser]));
      if (watcher === undefined) return null;
      return { teaser, watcher };
    },
    start: 'jab',
    beats: {
      jab: {
        text: '{teaser} stops in front of your locker and looks you up and down. “Bold outfit. Did you lose a bet?” {watcher} snorts.',
        options: [
          {
            move: 'laughoff',
            label: 'Laugh it off',
            roll: [skill('humor')],
            hit: {
              text: '“Lost a bet, won the outfit.” You do a little spin. {watcher} laughs, with you this time. {teaser} shrugs and moves on.',
              fx: [bond('you', 'watcher', 1)],
            },
            mixed: {
              text: '“Ha. Yeah.” It comes out flat, but you didn’t flinch, and {teaser} has already lost interest.',
              fx: [],
            },
            miss: {
              text: '“Ha, ha.” Your face is hot. {teaser} grins. “Nailed it.”',
              fx: [win('teaser', 'you'), energy(-1)],
            },
          },
          {
            move: 'assert',
            label: 'Look at {teaser.him} and say “I like it.”',
            cost: 1,
            roll: [rank('teaser'), friendsHere],
            hit: {
              text: '“I like it.” You hold {teaser.his} eye. {teaser} waits for more and doesn’t get it. “Cool,” {teaser.he} says, and leaves.',
              fx: [win('you', 'teaser')],
            },
            mixed: {
              text: '“I like it.” “…Okay?” Nobody wins that one.',
              fx: [],
            },
            miss: {
              text: '“I like it.” “Clearly.” {watcher} laughs, and you’re not sure at whom.',
              fx: [win('teaser', 'you')],
            },
          },
          {
            move: 'assert',
            label: 'Fire back',
            cost: 2,
            roll: [room('teaser'), skill('humor'), rank('teaser')],
            hit: {
              text: '“At least I picked mine. Who dressed you?” {watcher} loses it. {teaser} opens {teaser.his} mouth, closes it, and walks off.',
              fx: [win('you', 'teaser'), bond('you', 'teaser', -2), respect('watchers', 'you', 1)],
            },
            mixed: {
              text: '“At least I picked mine.” A couple of people go “ooh.” {teaser} rolls {teaser.his} eyes. “Okay, sure.” A draw, and everyone saw it.',
              fx: [bond('you', 'teaser', -1)],
            },
            miss: {
              text: '“At least I—” “—what, picked it in the dark?” {teaser} gets the laugh. You get the long walk to class.',
              fx: [win('teaser', 'you'), bond('you', 'teaser', -1), energy(-1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Say nothing and get your books',
            hit: {
              text: 'You get your books. “Okay, bye,” {teaser} says to your back. {watcher} looks a little sorry for you.',
              fx: [win('teaser', 'you')],
            },
          },
        ],
      },
    },
  },
];
