/** Scenes, batch A (docs/design/scene-writing.md). */
import { LEVEL } from '../../cards/rules';
import { bond as bondOf, friendsOf, isFriend } from '../../cards/world';
import { any, edgiest, elsewhere, hasFriendHere, here, type CastCtx } from '../cast';
import { bond, energy, hangout, respect, story, win } from '../fx';
import { friendsHere, likes, rank, room, skill } from '../mods';
import type { SceneTemplate } from '../types';

/** Of `ids`, one with the fewest Friends in the school (ties broken at random). */
function loneliest(ctx: CastCtx, ids: number[]): number | undefined {
  if (!ids.length) return undefined;
  const counts = ids.map((p) => friendsOf(ctx.w, p).length);
  const min = Math.min(...counts);
  return any(ctx, ids.filter((_, i) => counts[i] === min));
}

export const SCENES_A: SceneTemplate[] = [
  {
    id: 'alone-at-lunch',
    title: 'Alone at lunch',
    teaches: 'Including someone costs you a little with your table and buys a lot with them.',
    places: ['lunch'],
    cast: (ctx) => {
      const mate = edgiest(ctx, here(ctx));
      if (mate === undefined) return null;
      const loner = loneliest(
        ctx,
        elsewhere(ctx).filter((p) => {
          const b = bondOf(ctx.w, ctx.you, p);
          return b >= 0 && b < LEVEL.friendly && !hasFriendHere(ctx, p);
        }),
      );
      if (loner === undefined) return null;
      return { mate, loner };
    },
    start: 'lunch',
    beats: {
      lunch: {
        text: '{loner} is at the end of the next table, alone, one earbud in. {loner.He} looks up whenever someone walks past, then back at {loner.his} tray. {mate} is telling your table about a fight in the parking lot.',
        options: [
          {
            move: 'include',
            label: 'Wave {loner} over to your table',
            cost: 1,
            roll: [rank('mate'), friendsHere],
            hit: {
              text: 'You catch {loner}’s eye and point at the empty chair. {loner.He} hesitates, then brings {loner.his} tray. {mate} shrugs and scoots over. “Anyway, so then security shows up—”',
              fx: [bond('you', 'loner', 3), bond('mate', 'loner', 1)],
              next: 'over',
            },
            mixed: {
              text: '{loner} comes over. {mate} watches {loner.him} sit down. “Oh, are we adopting people now?” A couple of people laugh. {loner} pretends not to hear.',
              fx: [bond('you', 'loner', 2), bond('you', 'mate', -1)],
              next: 'over',
            },
            miss: {
              text: 'You start to wave and {mate} grabs your arm. “Don’t. Then {loner.he}’ll sit here every day.” {loner} saw. {loner.He} puts the other earbud in.',
              fx: [bond('you', 'loner', 1), bond('you', 'mate', -1), energy(-1), story('leaveout', 'mate', 'loner')],
            },
          },
          {
            move: 'approach',
            label: 'Take your tray over and sit with {loner}',
            hit: {
              text: '“Be right back,” you say. You won’t be. “Okay, bye, I guess,” {mate} says to your back, and someone snickers.',
              fx: [bond('you', 'mate', -1), bond('you', 'loner', 1)],
              next: 'sitting',
            },
          },
          {
            move: 'withdraw',
            label: 'Stay put and hear the rest of the story',
            hit: {
              text: 'The story turns out to be pretty good. When you look over again, {loner}’s tray is gone, and so is {loner}.',
              fx: [],
            },
          },
        ],
      },
      over: {
        text: '{loner} takes the corner seat. Nobody says anything to {loner.him}. {mate} glances at you like this is your project now.',
        options: [
          {
            move: 'listen',
            label: 'Ask {loner} what {loner.he}’s listening to',
            hit: {
              text: '{loner} hands you the earbud. It’s a band you’ve never heard of, and it’s actually good. “They’re playing the rec center next month,” {loner.he} says, sitting up a little.',
              fx: [bond('you', 'loner', 2)],
            },
          },
          {
            move: 'include',
            label: 'Pull {loner} into the parking-lot story',
            cost: 1,
            roll: [likes('mate'), skill('humor')],
            hit: {
              text: '“Wait, {loner}, weren’t you out there?” {loner.He} was. {loner.His} version is funnier, and {mate} laughs so hard {mate.he} nearly chokes on {mate.his} milk.',
              fx: [bond('you', 'loner', 2), bond('mate', 'loner', 2), respect('watchers', 'you', 1)],
            },
            mixed: {
              text: '“Did you see it, {loner}?” “Kind of.” {loner.He} adds one detail and {mate} talks right over it. Still, {loner.he} stays until the bell.',
              fx: [bond('you', 'loner', 1)],
            },
            miss: {
              text: '“{loner} saw it, right?” {loner} shakes {loner.his} head, red. {mate} sighs and picks the story back up. Your end of the table goes very quiet.',
              fx: [bond('you', 'mate', -1), energy(-1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Let {loner.him} eat in peace',
            hit: {
              text: '{loner} eats and listens. When the bell rings, {loner.he} says “thanks” so quietly you almost miss it.',
              fx: [bond('you', 'loner', 1)],
            },
          },
        ],
      },
      sitting: {
        text: '{loner} pulls out an earbud and looks at you like you might be lost. Behind you, your old table has gone a little quiet.',
        options: [
          {
            move: 'listen',
            label: 'Ask what {loner.he} thought of the chem quiz',
            hit: {
              text: '“Brutal. Number six wasn’t even on the review.” You agree. Then it’s teachers, then which vending machine eats your money. At the bell {loner} asks if you’re sitting here tomorrow.',
              fx: [bond('you', 'loner', 3)],
            },
          },
          {
            move: 'openup',
            label: 'Admit you needed a break from your table',
            hit: {
              text: '“Same, honestly. From everyone,” {loner} says, and laughs for the first time. It’s a nice laugh. You don’t look back at your table once.',
              fx: [bond('you', 'loner', 2), energy(1)],
            },
          },
        ],
      },
    },
  },

  {
    id: 'rumor-about-friend',
    title: 'The rumor about your friend',
    teaches: 'Asking where a story came from does more for a friend than arguing with it.',
    places: ['lunch'],
    cast: (ctx) => {
      const friend = any(ctx, friendsOf(ctx.w, ctx.you).filter((p) => !ctx.present.includes(p)));
      if (friend === undefined) return null;
      const teller = edgiest(ctx, here(ctx).filter((p) => p !== friend && !isFriend(ctx.w, p, friend)));
      if (teller === undefined) return null;
      return { friend, teller };
    },
    start: 'story',
    beats: {
      story: {
        text: '{teller} drops {teller.his} voice, so everyone leans in. “Okay, so apparently {friend} got caught in bio with answers on {friend.his} water bottle. Like, inside the label.” Someone goes “no way.” {friend} isn’t at the table.',
        options: [
          {
            move: 'standup',
            label: 'Say {friend} would never do that',
            cost: 2,
            roll: [room('teller'), rank('teller')],
            hit: {
              text: '“No way. {friend} studies for quizzes nobody else knows are happening.” A couple of people nod; that’s true. {teller} backs off. “I mean, it’s just what I heard.”',
              fx: [win('you', 'teller'), bond('you', 'friend', 2), bond('you', 'teller', -1)],
              next: 'later',
            },
            mixed: {
              text: '“{friend} wouldn’t do that.” “You’d say that, you’re friends,” {teller} says. People nod at that too. The story slows down, but it doesn’t stop.',
              fx: [bond('you', 'friend', 1), bond('you', 'teller', -1), story('putdown', 'teller', 'friend')],
              next: 'later',
            },
            miss: {
              text: '“{friend} would never.” {teller} grins. “Why so defensive? Were you in on it?” The table laughs, and now the story has two people in it.',
              fx: [win('teller', 'you'), bond('you', 'friend', 1), bond('you', 'teller', -2), story('putdown', 'teller', 'friend')],
              next: 'later',
            },
          },
          {
            move: 'ask',
            label: 'Ask who {teller} heard it from',
            cost: 1,
            roll: [room('teller'), likes('teller')],
            hit: {
              text: '“Wait, who told you?” {teller} opens {teller.his} mouth. “Like… someone in {friend.his} class? I forget.” “So nobody actually saw it,” someone says. The table moves on.',
              fx: [bond('you', 'friend', 2), respect('watchers', 'you', 1)],
              next: 'later',
            },
            mixed: {
              text: '“Who told you?” “Everyone’s saying it.” “Who’s everyone?” {teller} rolls {teller.his} eyes and changes the subject, annoyed with you. At least nobody repeats it.',
              fx: [bond('you', 'friend', 1), bond('you', 'teller', -1)],
              next: 'later',
            },
            miss: {
              text: '“Who told you?” “Does it matter? It’s all over the group chat.” Somebody holds up a phone to prove it. You look like the last to know.',
              fx: [energy(-1), story('putdown', 'teller', 'friend')],
              next: 'later',
            },
          },
          {
            move: 'withdraw',
            label: 'Stay quiet and eat',
            hit: {
              text: '{teller} tells it twice more before the bell. It gets a little better each time. You eat your sandwich.',
              fx: [bond('you', 'friend', -1), story('putdown', 'teller', 'friend')],
              next: 'later',
            },
          },
          {
            move: 'gossip',
            label: 'Add that {friend} has been stressed about bio',
            hit: {
              text: '“See?” {teller} says, pointing at you. The table turns your way; you’re part of the story now. By sixth period, someone has told {friend} exactly what you said.',
              fx: [bond('you', 'teller', 1), bond('you', 'friend', -3), story('putdown', 'teller', 'friend')],
            },
          },
        ],
      },
      later: {
        text: 'After school, {friend} catches up with you at the bike racks. “Okay, why is everyone being weird to me today?”',
        options: [
          {
            move: 'openup',
            label: 'Tell {friend.him} what people are saying',
            hit: {
              text: '{friend} groans into {friend.his} hands. “That’s not even— I got a B on that quiz.” Then, quieter: “Thanks for telling me.”',
              fx: [bond('you', 'friend', 2)],
            },
          },
          {
            move: 'withdraw',
            label: 'Say you have no idea',
            hit: {
              text: '“Huh. Okay.” {friend} hears it from someone else the next morning, and asks you why you didn’t say anything.',
              fx: [bond('you', 'friend', -1)],
            },
          },
        ],
      },
    },
  },

  {
    id: 'hot-take',
    title: 'Hot take',
    teaches: 'Disagreeing with the table is a mild challenge that can earn respect; going along is easy, but people notice.',
    places: ['lunch'],
    cast: (ctx) => {
      const leader = edgiest(ctx, here(ctx));
      if (leader === undefined) return null;
      const other = any(ctx, here(ctx, [leader]));
      if (other === undefined) return null;
      return { leader, other };
    },
    start: 'take',
    beats: {
      take: {
        text: '{leader} slaps the table. “The new season of Hollow Creek is the best thing ever made. I’m not taking questions.” {other} nods hard. “Literally perfect.” Everyone agrees. You got bored after episode two.',
        options: [
          {
            move: 'assert',
            label: 'Say it lost you in the middle',
            cost: 1,
            roll: [room('leader'), likes('leader')],
            hit: {
              text: '“Honestly? It lost me in the middle. The hospital episode dragged.” A pause. Then {other} says, “Okay, that one was so slow.” Half the table admits it. {leader} throws a fry at you. “Traitor.”',
              fx: [respect('watchers', 'you', 1), bond('you', 'leader', 1)],
            },
            mixed: {
              text: '“It kind of lost me in the middle?” {leader} stares. “You clearly didn’t watch episode four.” You did. You argue until the bell, and a few people side with you. {leader} is short with you after.',
              fx: [respect('watchers', 'you', 1), bond('you', 'leader', -1)],
            },
            miss: {
              text: '“It kind of lost me in the middle.” “Okay, nobody asked the critic,” {leader} says. The table laughs. {other} goes back to the finale, turned a little away from you.',
              fx: [win('leader', 'you'), energy(-1)],
            },
          },
          {
            move: 'listen',
            label: 'Ask {leader} what {leader.he} loved about it',
            hit: {
              text: '{leader} lights up. Ten minutes on the finale twist, with hand gestures. Some of it actually sounds good. Then {leader.he} stops. “Wait, what did you think?”',
              fx: [bond('you', 'leader', 1)],
              next: 'yours',
            },
          },
          {
            move: 'goalong',
            label: 'Nod and say it’s so good',
            hit: {
              text: '“So good,” you say. {leader} points at you. “See? Taste.” The talk moves on to the finale, and you nod through that too.',
              fx: [bond('you', 'leader', 1)],
              next: 'noticed',
            },
          },
        ],
      },
      yours: {
        text: 'Everyone looks at you. {leader} actually wants to know.',
        options: [
          {
            move: 'assert',
            label: 'Say the finale was great, but the middle dragged for you',
            roll: [likes('leader'), room('leader')],
            hit: {
              text: '“The finale was great. The middle lost me, though.” {leader} thinks about it. “…Okay, the hospital one was slow. But it pays off.” You end up arguing about the twist like old friends.',
              fx: [bond('you', 'leader', 2), respect('watchers', 'you', 1)],
            },
            mixed: {
              text: '“Great ending, slow middle.” {leader} shakes {leader.his} head. “Wrong, but okay.” {leader.He} lets it go, mostly.',
              fx: [respect('leader', 'you', 1)],
            },
            miss: {
              text: '“The middle kind of dragged.” {leader} sighs. “I just spent ten minutes explaining it.” The table moves on without you.',
              fx: [bond('you', 'leader', -1)],
            },
          },
          {
            move: 'goalong',
            label: 'Say you might need to rewatch it',
            hit: {
              text: '“Okay, I might need to rewatch it.” {leader} grins. “You will. Text me when you hit the hospital one.”',
              fx: [bond('you', 'leader', 1)],
            },
          },
        ],
      },
      noticed: {
        text: 'On the way out, {other} falls in next to you. “Wait. Didn’t you tell me in study hall it was boring?”',
        options: [
          {
            move: 'openup',
            label: 'Admit you just didn’t want to argue',
            roll: [likes('other')],
            hit: {
              text: '“Okay, yes. I panicked.” {other} laughs. “Same, honestly. I stopped after the hospital one.” You have a secret club of two.',
              fx: [bond('you', 'other', 2)],
            },
            mixed: {
              text: '“Yeah, I didn’t want to get into it.” {other} grins. “You know I’m telling {leader}, right?” {other.He} probably is.',
              fx: [bond('you', 'other', 1)],
            },
            miss: {
              text: '“I just didn’t want to argue.” “So you agree with whatever {leader} says?” {other} doesn’t wait for an answer.',
              fx: [respect('other', 'you', -1)],
            },
          },
          {
            move: 'goalong',
            label: 'Say you came around on it',
            hit: {
              text: '“I came around on it.” {other} gives you a long look. “Huh. Okay.” {other.He} doesn’t believe you.',
              fx: [respect('other', 'you', -1)],
            },
          },
        ],
      },
    },
  },

  {
    id: 'ditched',
    title: 'Ditched',
    teaches: 'A hurt raised privately can be fixed; raised in public, it becomes a contest.',
    places: ['lunch'],
    cast: (ctx) => {
      const mate = any(ctx, here(ctx));
      if (mate === undefined) return null;
      const friend = any(ctx, friendsOf(ctx.w, ctx.you).filter((p) => !ctx.present.includes(p)));
      if (friend === undefined) return null;
      // The other table is a step up: its host sits above you on the ladder, ideally a friend of your friend.
      const higher = elsewhere(ctx, [friend]).filter((p) => ctx.w.rank[p] > ctx.w.rank[ctx.you]);
      const theirs = higher.filter((p) => isFriend(ctx.w, p, friend));
      const host = any(ctx, theirs.length ? theirs : higher);
      if (host === undefined) return null;
      return { mate, friend, host };
    },
    start: 'spot',
    beats: {
      spot: {
        text: 'You come off the lunch line looking for {friend}. {friend.He}’s not at your table. {friend.He}’s at {host}’s table by the windows, laughing at something {host} said. {friend.He} didn’t text.',
        options: [
          {
            move: 'approach',
            label: 'Take your tray over to {host}’s table',
            cost: 1,
            roll: [likes('friend'), rank('host')],
            hit: {
              text: '{friend} sees you and lights up. “Oh! Sit, sit.” {friend.He} drags a chair over. {host} nods at you like you’ve always sat there.',
              fx: [bond('you', 'friend', 1), bond('you', 'host', 1)],
            },
            mixed: {
              text: 'There’s no chair. {friend} scoots so you can perch on the end of the bench. {host} says “hey” and nothing else to you all lunch.',
              fx: [bond('you', 'friend', 1), energy(-1)],
              next: 'later',
            },
            miss: {
              text: '“Oh, sorry, these are saved,” {host} says. They aren’t. {friend} looks at {friend.his} tray. You walk back to {mate}’s table, and it’s a long walk.',
              fx: [bond('you', 'host', -1), energy(-2), story('leaveout', 'host', 'you')],
              next: 'later',
            },
          },
          {
            move: 'withdraw',
            label: 'Sit with {mate} and let it go for now',
            hit: {
              text: '{mate} moves {mate.his} backpack off the chair. Lunch is fine. You only look over at the windows twice. Okay, four times.',
              fx: [bond('you', 'mate', 1)],
              next: 'later',
            },
          },
          {
            move: 'assert',
            label: 'Call over, “Wow, new best friends?”',
            cost: 1,
            roll: [likes('friend'), skill('humor')],
            hit: {
              text: 'You say it with a grin, loud enough to carry. {friend} laughs and yells back, “Jealous?” It lands as a joke, mostly. {host} looks over to see who you are.',
              fx: [bond('you', 'host', -1)],
            },
            mixed: {
              text: 'Heads turn at both tables. {friend} goes red. “It’s one lunch,” {friend.he} says, and turns back around. {host} says something and that table laughs.',
              fx: [bond('you', 'friend', -2), energy(-1)],
              next: 'later',
            },
            miss: {
              text: 'It comes out sharper than you meant. {host} snorts. “Clingy much?” The window table laughs. {friend} doesn’t look at you.',
              fx: [bond('you', 'friend', -3), energy(-2), story('putdown', 'host', 'you')],
              next: 'later',
            },
          },
        ],
      },
      later: {
        text: 'After school, {friend} catches up with you on the way to the buses. “Hey. You going to the game Friday?”',
        options: [
          {
            move: 'openup',
            label: 'Say it stung when {friend.he} sat with {host}',
            roll: [likes('friend')],
            hit: {
              text: '{friend} stops walking. “Oh. I didn’t even think. {host} just asked and I— sorry.” Then: “Come to the game with me?”',
              fx: [bond('you', 'friend', 2), hangout('friend')],
            },
            mixed: {
              text: '“It was one lunch,” {friend} says, a little stiff. A minute later: “Next time I’ll text.” It isn’t quite sorry, but it’s something.',
              fx: [bond('you', 'friend', 1)],
            },
            miss: {
              text: '“Are you serious? I’m allowed to sit with other people.” {friend} gets on {friend.his} bus without saying bye.',
              fx: [bond('you', 'friend', -1), energy(-1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Say nothing and talk about the game',
            hit: {
              text: 'You talk about the game. It’s fine. It sits in your stomach the whole ride home anyway.',
              fx: [bond('you', 'friend', -1)],
            },
          },
          {
            move: 'assert',
            label: 'Ask if {friend.he}’s too good for your table now',
            hit: {
              text: '“Wow. Okay.” {friend} puts {friend.his} earbuds in for the rest of the walk.',
              fx: [bond('you', 'friend', -2)],
            },
          },
        ],
      },
    },
  },

  {
    id: 'putdown-witness',
    title: 'The put-down you saw',
    teaches: 'Bystanders decide whether a put-down pays: laughing along rewards it, and a word or a hand afterwards takes the reward away.',
    places: ['lunch', 'hallway'],
    cast: (ctx) => {
      const bully = edgiest(ctx, here(ctx).filter((p) => !isFriend(ctx.w, p, ctx.you)));
      if (bully === undefined || ctx.w.people[bully].personality.statusDrive === 0) return null;
      // Punching down: someone below the bully, with no Friends here to back them.
      const victim = any(
        ctx,
        here(ctx, [bully]).filter((p) => !hasFriendHere(ctx, p) && !isFriend(ctx.w, ctx.you, p) && ctx.w.rank[p] < ctx.w.rank[bully]),
      );
      if (victim === undefined) return null;
      return { bully, victim };
    },
    start: 'jab',
    beats: {
      jab: {
        text: '{victim}’s binder pops open and papers slide across the floor. {bully} steps on one before {victim} can grab it. “Oops. Need a map to find your stuff?” A few people laugh.',
        options: [
          {
            move: 'standup',
            label: 'Tell {bully} to move {bully.his} foot',
            cost: 2,
            roll: [room('bully'), rank('bully')],
            hit: {
              text: '“Move your foot.” It comes out louder than you planned. {bully} looks around. Nobody’s laughing now. {bully.He} lifts {bully.his} shoe. “God. It was a joke.”',
              fx: [win('you', 'bully'), bond('you', 'victim', 2), bond('you', 'bully', -2), respect('watchers', 'you', 1)],
              next: 'after',
            },
            mixed: {
              text: '“Knock it off.” {bully} does, slowly, so everyone sees it was {bully.his} idea. “Okay, hall monitor.” A couple of people laugh at that. A couple don’t.',
              fx: [bond('you', 'victim', 2), bond('you', 'bully', -2), energy(-1)],
              next: 'after',
            },
            miss: {
              text: '“Knock it off.” “Aw, are you two friends?” {bully} kicks the paper at you. Now people are laughing at both of you. {victim} grabs it and goes.',
              fx: [win('bully', 'you'), bond('you', 'victim', 1), bond('you', 'bully', -2), story('putdown', 'bully', 'victim')],
              next: 'after',
            },
          },
          {
            move: 'help',
            label: 'Help pick up the papers once {bully} moves on',
            hit: {
              text: '{bully} gets bored and leaves. You crouch and hand {victim} the ones {victim.he} missed. {victim.He} looks at you like {victim.he}’s waiting for the joke. There isn’t one.',
              fx: [bond('you', 'victim', 2), story('putdown', 'bully', 'victim')],
              next: 'after',
            },
          },
          {
            move: 'goalong',
            label: 'Laugh along',
            hit: {
              text: 'You laugh. It’s a small laugh, but {bully} hears it and glances your way, pleased. {victim} hears it too.',
              fx: [bond('you', 'bully', 1), bond('you', 'victim', -2), story('putdown', 'bully', 'victim')],
            },
          },
          {
            move: 'ask',
            label: 'Go get the teacher on duty',
            hit: {
              text: 'The teacher on duty says “{bully}, a word,” and {bully} rolls {bully.his} eyes and goes. On the way past you, someone mutters “snitch.” It isn’t aimed at {victim}.',
              fx: [bond('you', 'bully', -2), bond('you', 'victim', 1), respect('watchers', 'you', -1)],
            },
          },
        ],
      },
      after: {
        text: 'Later you pass {victim} at the water fountain. {victim.He} waits until nobody’s close. “It’s not just today. {bully} does stuff like that pretty much every day.”',
        options: [
          {
            move: 'help',
            label: 'Offer to go with {victim.him} to the counselor',
            hit: {
              text: 'The counselor listens to all of it and writes it down. {bully} gets called in that week. When word gets around, most people just say “finally.”',
              fx: [bond('you', 'victim', 3)],
            },
          },
          {
            move: 'include',
            label: 'Tell {victim.him} to sit with you tomorrow',
            hit: {
              text: '“Yeah?” Tomorrow {victim.he} does, at the very end. {bully} walks right past without stopping.',
              fx: [bond('you', 'victim', 2)],
            },
          },
          {
            move: 'withdraw',
            label: 'Say “that sucks” and head to class',
            hit: {
              text: '“Yeah,” {victim} says. “It does.” {victim.He} drinks from the fountain for a long time.',
              fx: [],
            },
          },
        ],
      },
    },
  },

  {
    id: 'the-secret',
    title: 'The secret',
    teaches: 'Keeping a secret costs you a good story, and is worth more than one.',
    places: ['hallway'],
    cast: (ctx) => {
      const teller = any(
        ctx,
        here(ctx).filter((p) => {
          const b = bondOf(ctx.w, ctx.you, p);
          return b >= LEVEL.friendly && b < LEVEL.friends;
        }),
      );
      if (teller === undefined) return null;
      const asker = any(ctx, here(ctx, [teller]));
      if (asker === undefined) return null;
      // The secret is about someone the teller cares about, who isn't here.
      const away = elsewhere(ctx, [teller]);
      const close = away.filter((p) => bondOf(ctx.w, teller, p) >= LEVEL.friendly);
      const subject = any(ctx, close.length ? close : away);
      if (subject === undefined) return null;
      return { teller, asker, subject };
    },
    start: 'tell',
    beats: {
      tell: {
        text: '{teller} pulls you away from the others, over by the trophy case. “You can’t tell anyone. {subject} didn’t quit the team. {subject.He} got cut, and {subject.he}’s saying {subject.he} quit.”',
        options: [
          {
            move: 'goalong',
            label: 'Promise you won’t tell',
            hit: {
              text: '“I won’t.” {teller} lets out a breath. “Okay. Good. I knew you wouldn’t.”',
              fx: [bond('you', 'teller', 1)],
              next: 'tempted',
            },
          },
          {
            move: 'listen',
            label: 'Ask why {teller.he}’s telling you',
            roll: [likes('teller')],
            hit: {
              text: '{teller} picks at {teller.his} sleeve. “I don’t know. {subject.He} cried in the locker room and I didn’t know what to do. I had to tell someone.”',
              fx: [bond('you', 'teller', 2)],
            },
            mixed: {
              text: '“I don’t know, I thought you’d want to know?” {teller} sounds a little stung. “Just don’t say anything, okay?”',
              fx: [bond('you', 'teller', -1)],
              next: 'tempted',
            },
            miss: {
              text: '“Wow. Forget I said anything.” {teller} walks off fast. You still know, though.',
              fx: [bond('you', 'teller', -1), energy(-1)],
              next: 'tempted',
            },
          },
          {
            move: 'withdraw',
            label: 'Say you’d rather stay out of it',
            hit: {
              text: '“Oh. Okay.” {teller} looks a little hurt, like {teller.he} offered you something and you handed it back.',
              fx: [bond('you', 'teller', -1)],
            },
          },
        ],
      },
      tempted: {
        text: 'Two days later, at the lockers, {asker} is talking about tryouts. “Why did {subject} even quit? {subject.He} was one of the good ones.” Everyone shrugs. You know exactly why.',
        options: [
          {
            move: 'gossip',
            label: 'Tell them {subject} got cut',
            hit: {
              text: '“Wait, seriously?” Everyone turns to you, and for five minutes you’re the most interesting person in the hall. By sixth period it’s everywhere, and {teller} won’t look at you.',
              fx: [bond('you', 'asker', 1), bond('you', 'teller', -3), bond('you', 'subject', -2)],
            },
          },
          {
            move: 'standup',
            label: 'Say that’s {subject}’s business',
            cost: 1,
            roll: [room('asker'), likes('asker')],
            hit: {
              text: '“That’s {subject.his} business.” {asker} raises {asker.his} hands. “Fair.” Someone nods, and the talk moves on to who’s starting instead.',
              fx: [respect('watchers', 'you', 1), bond('you', 'teller', 1)],
            },
            mixed: {
              text: '“That’s {subject.his} business.” “Ooh,” {asker} says. “So there is a reason.” The guessing starts. Nobody gets it right, but everyone’s trying.',
              fx: [bond('you', 'asker', -1)],
            },
            miss: {
              text: '“That’s {subject.his} business.” “Oh my God. {subject.He} got cut, didn’t {subject.he}?” You don’t answer, and that’s an answer.',
              fx: [bond('you', 'teller', -2), bond('you', 'subject', -1), energy(-1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Shrug and say you have no idea',
            hit: {
              text: '“No idea.” The talk moves on without you. That afternoon {teller} squeezes your arm in the hall. Someone told {teller.him} you were asked.',
              fx: [bond('you', 'teller', 2)],
            },
          },
        ],
      },
    },
  },
];
