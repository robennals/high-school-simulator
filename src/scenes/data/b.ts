/** Scenes, batch B (docs/design/scene-writing.md). */
import { isFriend } from '../../cards/world';
import { above, any, friends, here, most, notFriends } from '../cast';
import { bond, bondWatchers, energy, favor, grades, hangout, respect, story, win } from '../fx';
import { friendsHere, likes, rank, room, skill } from '../mods';
import type { SceneTemplate } from '../types';

export const SCENES_B: SceneTemplate[] = [
  {
    id: 'copy-homework',
    title: 'Can I copy your homework?',
    teaches: 'Helping someone and being used by them are not the same thing, and only one of them makes them respect you.',
    places: ['class'],
    cast: (ctx) => {
      const asker = any(ctx, here(ctx));
      if (asker === undefined) return null;
      const watcher = any(ctx, here(ctx, [asker]));
      if (watcher === undefined) return null;
      return { asker, watcher };
    },
    start: 'ask',
    beats: {
      ask: {
        text: 'Four minutes before the bell, {asker} slides into the seat next to you. “Did you do the math? Can I look real quick? I’ll change some of it.” {asker.He} already has a pencil out. {watcher} is listening.',
        options: [
          {
            move: 'help',
            label: 'Walk {asker.him} through the first two',
            cost: 1,
            roll: [skill('academics'), likes('asker')],
            hit: {
              text: '“You just flip it, then divide.” {asker} does the next one alone and gets it. “Wait, that’s it?” {watcher} leans over to watch the third. When the bell rings, {asker} says, “Okay, I owe you.”',
              fx: [bond('you', 'asker', 2), respect('asker', 'you', 1), respect('watcher', 'you', 1), favor('asker')],
            },
            mixed: {
              text: '{asker} gets the first one. Then the bell rings, and {asker.he} copies the rest off your sheet anyway. “That first one was really helpful though.”',
              fx: [bond('you', 'asker', 1), favor('asker')],
            },
            miss: {
              text: 'You explain it, then explain it again. {asker} is watching the clock. “Can I just see it? We don’t have time.”',
              fx: [energy(-1)],
              next: 'again',
            },
          },
          {
            move: 'goalong',
            label: 'Hand it over',
            roll: [likes('asker')],
            hit: {
              text: '{asker} copies fast and changes a few numbers so it looks different. “You’re a lifesaver.” {asker.He} hands it back before the teacher walks in.',
              fx: [bond('you', 'asker', 1)],
              next: 'again',
            },
            mixed: {
              text: '{asker} copies it word for word, even the problem you crossed out. You both get it back with “See me” written at the top.',
              fx: [bond('you', 'asker', 1), grades(-1)],
              next: 'again',
            },
            miss: {
              text: 'The teacher walks in while your sheet is still on {asker.his} desk. {asker} slides it back to you like it was never there. You both get a zero. {asker} doesn’t say sorry.',
              fx: [grades(-1), energy(-1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Say sorry, you don’t really share it',
            hit: {
              text: '“Sorry, I kind of don’t do that.” {asker} shrugs. “Fine.” {asker.He} turns around, and {watcher} slides {watcher.his} homework over instead.',
              fx: [bond('you', 'asker', -1)],
            },
          },
          {
            move: 'assert',
            label: 'Say no with a joke',
            cost: 1,
            roll: [skill('humor'), likes('asker')],
            hit: {
              text: '“My homework has a strict no-copying policy. Lawyers are involved.” {asker} laughs. {watcher} laughs. “Okay, okay. Which one’s the easiest, at least?”',
              fx: [bond('you', 'asker', 1), bond('you', 'watcher', 1)],
            },
            mixed: {
              text: '{asker} laughs, then waits. “So… that’s a no?” It is. {asker.He} goes to find someone else, a little less friendly than when {asker.he} came.',
              fx: [bond('you', 'asker', -1)],
            },
            miss: {
              text: 'It comes out wrong, more snotty than funny. “Wow. Okay, Einstein.” {watcher} looks away.',
              fx: [bond('you', 'asker', -2), bond('you', 'watcher', -1), energy(-1)],
            },
          },
        ],
      },
      again: {
        text: 'Two days later, same seat, same four minutes. {asker} holds out a hand without saying anything. Just a little wiggle of the fingers.',
        options: [
          {
            move: 'goalong',
            label: 'Hand it over again',
            hit: {
              text: '{asker} copies it, says “legend,” and goes back to {asker.his} seat. On the way out, {asker.he} walks right past you, talking to someone else.',
              fx: [energy(-1)],
            },
          },
          {
            move: 'help',
            label: 'Say you’ll show {asker.him} how, but not hand it over',
            cost: 1,
            roll: [skill('academics'), likes('asker')],
            hit: {
              text: '“I’ll show you how. It’s faster than it looks.” {asker} sighs, then actually pays attention. By number three {asker.he}’s ahead of you.',
              fx: [bond('you', 'asker', 1), respect('asker', 'you', 1)],
            },
            mixed: {
              text: '{asker} rolls {asker.his} eyes but sits through it. {asker.He} gets one right and stops coming over after that.',
              fx: [respect('asker', 'you', 1)],
            },
            miss: {
              text: '“Ugh, never mind.” {asker} gets it from someone else, and you hear about your “tutoring” at lunch.',
              fx: [bond('you', 'asker', -1), energy(-1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Say not this time',
            hit: {
              text: '“Not this time. I was up late on it.” {asker} pulls the hand back. “Okay, wow.” It’s awkward for a day, and then {asker.he} starts doing {asker.his} own.',
              fx: [bond('you', 'asker', -1), respect('asker', 'you', 1)],
            },
          },
        ],
      },
    },
  },

  {
    id: 'stuck',
    title: 'Stuck',
    teaches: 'Asking for help is a small compliment, and people often like you more for it, as long as you ask someone who wants to be asked.',
    places: ['class'],
    cast: (ctx) => {
      const friend = any(ctx, friends(ctx));
      if (friend === undefined) return null;
      const smart = most(
        ctx,
        above(ctx, [friend]).filter((p) => !isFriend(ctx.w, ctx.you, p) && ctx.w.people[p].abilities.academics >= 3),
        (p) => ctx.w.people[p].abilities.academics,
      );
      if (smart === undefined) return null;
      return { friend, smart };
    },
    start: 'worksheet',
    beats: {
      worksheet: {
        text: 'Question 4 makes no sense, and 5 and 6 need the answer to 4. Twelve minutes left. {smart} has already flipped {smart.his} worksheet over. {friend} is drawing a shark on {friend.his} hand.',
        options: [
          {
            move: 'ask',
            label: 'Ask {smart} how {smart.he} did number 4',
            cost: 1,
            roll: [likes('smart'), rank('smart')],
            hit: {
              text: '{smart} turns around. “Oh, that one’s a trap. Everyone does it wrong.” {smart.He} shows you, then asks how you got number 2. It turns out you did that one a better way.',
              fx: [bond('you', 'smart', 2), grades(1)],
              next: 'door',
            },
            mixed: {
              text: '{smart} explains it fast, in the voice people use for little kids. You get it. Someone two seats over smirks at the voice.',
              fx: [bond('you', 'smart', 1), grades(1), energy(-1)],
            },
            miss: {
              text: '“I’m kind of busy.” {smart.He} isn’t. {smart.He} goes back to doodling on the back of the sheet. You stare at question 4 until the bell.',
              fx: [energy(-1)],
            },
          },
          {
            move: 'ask',
            label: 'Ask {friend}',
            hit: {
              text: '{friend} squints at it. “Oh, I skipped that one.” The two of you work it out together. You get it wrong, but you get it wrong as a team, and the shark gets a hat.',
              fx: [bond('you', 'friend', 1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Figure it out yourself',
            hit: {
              text: 'You try it three ways. None of them match the answer choices. The bell rings with 4, 5 and 6 still blank.',
              fx: [grades(-1)],
            },
          },
        ],
      },
      door: {
        text: 'After class, {smart} catches up with you at the door. “Hey, did you get 6? I think the answer key is wrong.”',
        options: [
          {
            move: 'listen',
            label: 'Compare answers',
            hit: {
              text: 'You both got 14. “See? The key says 12. I’m telling on it,” {smart} says. You walk to the next class still arguing about it.',
              fx: [bond('you', 'smart', 1)],
            },
          },
          {
            move: 'invite',
            label: 'Ask if {smart.he} wants to study before the test',
            cost: 1,
            roll: [likes('smart'), rank('smart')],
            hit: {
              text: '“Yeah, actually. Library after school?” {smart} puts {smart.his} number in your phone under the name “Answer Key.”',
              fx: [bond('you', 'smart', 1), hangout('smart')],
            },
            mixed: {
              text: '“Maybe? I usually study with my friends.” {smart.He} sees your face. “But, like, maybe.”',
              fx: [bond('you', 'smart', 1)],
            },
            miss: {
              text: '“Oh, I kind of study alone.” It’s a nice no, but it’s a no.',
              fx: [energy(-1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Say thanks again and head off',
            hit: {
              text: '“No idea, but thanks for 4.” {smart} nods. “Anytime.” It sounds like {smart.he} means it.',
              fx: [],
            },
          },
        ],
      },
    },
  },

  {
    id: 'group-project',
    title: 'The group project',
    teaches: 'Taking charge works when you give everyone a piece, not when you take the whole thing.',
    places: ['class'],
    cast: (ctx) => {
      const pool = notFriends(ctx);
      const slacker = most(ctx, pool, (p) => -ctx.w.people[p].personality.C * 2);
      if (slacker === undefined) return null;
      const bossy = most(
        ctx,
        pool.filter((p) => p !== slacker),
        (p) => ctx.w.people[p].personality.statusDrive * 2 + ctx.w.people[p].personality.E + ctx.w.people[p].personality.C,
      );
      if (bossy === undefined) return null;
      return { slacker, bossy };
    },
    start: 'grouped',
    beats: {
      grouped: {
        text: 'The teacher reads out the groups: you, {bossy} and {slacker}. The poster is due Friday. {bossy} has already grabbed the markers and is saying what everyone will do. {slacker} has {slacker.his} hood up and {slacker.his} head on the desk.',
        options: [
          {
            move: 'assert',
            label: 'Take charge of the plan',
            cost: 1,
            roll: [rank('bossy'), room('bossy')],
            hit: {
              text: '“Okay, wait. What if we do it like this?” You sketch it out on the corner of the paper. {bossy} looks at it for a second. “Fine, that’s better.” The next table steals your layout.',
              fx: [win('you', 'bossy'), bond('you', 'bossy', -1), respect('watchers', 'you', 1), grades(1)],
            },
            mixed: {
              text: 'You win the argument. {bossy} hands you the markers, sits back and does nothing for the rest of the week. Now you have two people with their hoods up.',
              fx: [win('you', 'bossy'), bond('you', 'bossy', -2), energy(-1)],
              next: 'credit',
            },
            miss: {
              text: '“I already said what we’re doing,” {bossy} says, louder. The next table looks over. You end up coloring in {bossy.his} letters.',
              fx: [win('bossy', 'you'), energy(-1)],
            },
          },
          {
            move: 'help',
            label: 'Quietly do most of it yourself',
            hit: {
              text: 'You stay in at lunch twice. The poster is good, really good. {bossy} tells the teacher about “our” idea. {slacker} writes {slacker.his} name on it in big letters.',
              fx: [grades(1), energy(-2), respect('watchers', 'bossy', 1)],
              next: 'credit',
            },
          },
          {
            move: 'assert',
            label: 'Ask {slacker} if {slacker.he}’s going to do anything',
            cost: 1,
            roll: [rank('slacker'), likes('slacker')],
            hit: {
              text: '{slacker} lifts {slacker.his} head. “Fine. Give me the title.” The title is in bubble letters and it’s honestly the best part. {bossy} gives you a look like, finally.',
              fx: [bond('you', 'bossy', 1), bond('you', 'slacker', -1), grades(1)],
            },
            mixed: {
              text: '“Chill, I’ll do the pictures.” {slacker.He} does the pictures, Thursday night, badly. But {slacker.he} does them, and now {slacker.he}’s annoyed with you.',
              fx: [bond('you', 'slacker', -2)],
            },
            miss: {
              text: '“Wow, okay, Mom.” {bossy} laughs. {slacker} puts {slacker.his} head back down, and you’re the one who looks bossy.',
              fx: [win('slacker', 'you'), bond('you', 'slacker', -1), energy(-1)],
            },
          },
          {
            move: 'include',
            label: 'Split it up so everyone has a part',
            cost: 1,
            roll: [likes('bossy'), likes('slacker')],
            hit: {
              text: '“{bossy}, you’re good at writing, so you write it. {slacker}, you draw, right? I’ll find the facts.” {slacker} sits up. “I mean. I can draw.” It turns out {slacker.he} really can.',
              fx: [bond('you', 'bossy', 1), bond('you', 'slacker', 2), respect('watchers', 'you', 1), grades(1)],
            },
            mixed: {
              text: 'Everyone takes a part. {bossy} rewrites yours the night before without asking. The poster is fine. Your part sounds like {bossy}.',
              fx: [bond('you', 'slacker', 1), grades(1)],
            },
            miss: {
              text: '“That’s literally my plan but worse,” {bossy} says. {slacker} doesn’t even lift {slacker.his} head.',
              fx: [bond('you', 'bossy', -1), energy(-1)],
            },
          },
        ],
      },
      credit: {
        text: 'Friday. The poster is up. The teacher looks around your group. “So who did what?” {bossy} opens {bossy.his} mouth first.',
        options: [
          {
            move: 'assert',
            label: 'Say you did most of it',
            cost: 1,
            roll: [rank('bossy'), room('bossy')],
            hit: {
              text: '“I did most of the poster, actually.” Nobody argues. {slacker} even nods. The teacher writes something down, and {bossy} goes red.',
              fx: [win('you', 'bossy'), bond('you', 'bossy', -2), grades(1)],
            },
            mixed: {
              text: '“I did most of it.” {bossy} says, “We all did stuff.” The teacher says, “Okay, great teamwork,” and moves on. You both look a little petty.',
              fx: [bond('you', 'bossy', -1)],
            },
            miss: {
              text: '“I did most of it.” “Um, it was my idea?” The class laughs a little. The teacher says, “Let’s not fight about it.”',
              fx: [win('bossy', 'you'), bond('you', 'bossy', -1), energy(-1)],
            },
          },
          {
            move: 'goalong',
            label: 'Say “we all did it”',
            hit: {
              text: '“We all kind of did it.” {bossy} looks relieved. {slacker} looks extremely relieved. You get the same grade they do.',
              fx: [bond('you', 'bossy', 1), bond('you', 'slacker', 1)],
            },
          },
        ],
      },
    },
  },

  {
    id: 'borrow-charger',
    title: 'Can I borrow your charger?',
    teaches: 'A small favor for someone above you buys a little goodwill, not a seat at their table.',
    places: ['class'],
    cast: (ctx) => {
      const asker = any(ctx, above(ctx).filter((p) => !isFriend(ctx.w, ctx.you, p)));
      if (asker === undefined) return null;
      return { asker };
    },
    start: 'ask',
    beats: {
      ask: {
        text: '{asker} turns around in {asker.his} seat. “Do you have a charger? I’m at two percent and my mom’s picking me up.” You do. It’s your only one, and you’re at thirty.',
        options: [
          {
            move: 'help',
            label: 'Lend it',
            hit: {
              text: '“Here.” {asker} plugs in and does a little bow. “You’re the best.” By lunch you’re at nine percent, but {asker} knows your name now.',
              fx: [bond('you', 'asker', 1), favor('asker')],
              next: 'door',
            },
          },
          {
            move: 'ask',
            label: 'Lend it if {asker.he} sends you the bio notes',
            cost: 1,
            roll: [likes('asker'), rank('asker')],
            hit: {
              text: '“Deal.” {asker} sends the notes before {asker.he} even plugs in. They’re color-coded. “You’re smart, asking for those,” {asker.he} says.',
              fx: [bond('you', 'asker', 1), respect('asker', 'you', 1), grades(1)],
              next: 'door',
            },
            mixed: {
              text: '“Oh, a trade. Okay.” {asker} sends the notes, but {asker.he} says “thanks” the way you’d thank a vending machine.',
              fx: [grades(1)],
            },
            miss: {
              text: '“Never mind, I’ll ask someone else.” {asker} does. Someone else says yes without asking for anything.',
              fx: [bond('you', 'asker', -1), energy(-1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Say you need it',
            hit: {
              text: '“Sorry, I’m low too.” {asker} shrugs. “All good.” {asker.He} turns around and asks the next person, who hands one over right away.',
              fx: [bond('you', 'asker', -1)],
            },
          },
        ],
      },
      door: {
        text: 'The bell rings. {asker} hands back the charger, wrapped up neatly. {asker.His} friends are waiting at the door, already laughing about something.',
        options: [
          {
            move: 'approach',
            label: 'Walk out with them',
            cost: 1,
            roll: [likes('asker'), rank('asker'), friendsHere],
            hit: {
              text: '“This is the one who saved my life,” {asker} tells them, and holds up {asker.his} phone like proof. You walk with them to the stairs. Somebody asks your name.',
              fx: [bond('you', 'asker', 1), energy(1)],
            },
            mixed: {
              text: 'You walk with them. They talk about a party you weren’t at and people you don’t know. At the stairs, {asker} says “see ya” and they all go up.',
              fx: [bond('you', 'asker', 1)],
            },
            miss: {
              text: 'You fall in next to them. {asker} gives you a friendly, confused smile. The group closes up without anyone meaning it to, and you’re walking alone.',
              fx: [energy(-1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Say “no problem” and pack up',
            hit: {
              text: '“No problem.” {asker} points at you on the way out, like a thank-you. Next time {asker.he} needs a charger, you know who {asker.he}’ll ask.',
              fx: [],
            },
          },
        ],
      },
    },
  },

  {
    id: 'wrong-answer',
    title: 'The wrong answer',
    teaches: 'Laughing at your own mistake takes the sting out; getting defensive gives people something to keep poking.',
    places: ['class'],
    cast: (ctx) => {
      const laugher = most(ctx, notFriends(ctx), (p) => ctx.w.people[p].personality.statusDrive * 2 - ctx.w.people[p].personality.A * 2);
      if (laugher === undefined) return null;
      return { laugher };
    },
    start: 'called',
    beats: {
      called: {
        text: '“Which ocean is Hawaii in?” the teacher asks, and looks right at you. Your mouth says “The Atlantic?” before your brain catches up. {laugher} laughs first and loudest. “The Atlantic?” Then half the class is laughing.',
        options: [
          {
            move: 'laughoff',
            label: 'Laugh at yourself',
            roll: [skill('humor'), room('laugher')],
            hit: {
              text: '“In my defense, I’ve never been to Hawaii. Or any ocean.” Now they’re laughing with you. Even the teacher smiles. “The Pacific, for the record.”',
              fx: [bondWatchers('you', 1, ['laugher']), respect('watchers', 'you', 1)],
              next: 'after',
            },
            mixed: {
              text: '“Wow. Okay. Geography is not my thing.” A few people laugh with you. {laugher} is still going “the Atlantic” under {laugher.his} breath.',
              fx: [],
              next: 'after',
            },
            miss: {
              text: 'You try to laugh, but it comes out like a cough. That makes it funnier, to everyone but you.',
              fx: [win('laugher', 'you'), energy(-1)],
              next: 'after',
            },
          },
          {
            move: 'assert',
            label: 'Turn and say “Like you knew”',
            cost: 1,
            roll: [rank('laugher'), room('laugher')],
            hit: {
              text: '“Like you knew. Go on, which ocean?” {laugher} opens {laugher.his} mouth. Nothing. “Uh. The big one.” Now they’re laughing at {laugher.him}.',
              fx: [win('you', 'laugher'), bond('you', 'laugher', -1)],
            },
            mixed: {
              text: '“Like you knew.” It stops the laughing, but the room goes a little quiet, the way it does when someone’s touchy.',
              fx: [bond('you', 'laugher', -1), energy(-1)],
            },
            miss: {
              text: '“Like you knew.” “Ooh, touchy,” {laugher} says, and that gets a bigger laugh than the ocean did.',
              fx: [win('laugher', 'you'), bond('you', 'laugher', -1), energy(-1)],
              next: 'after',
            },
          },
          {
            move: 'withdraw',
            label: 'Look down and wait for it to pass',
            hit: {
              text: 'You look at your desk. Your ears are hot. The teacher says “Pacific” and moves on. The laughing stops, but you can feel people still thinking about it.',
              fx: [win('laugher', 'you'), energy(-1)],
              next: 'after',
            },
          },
        ],
      },
      after: {
        text: 'The bell rings. {laugher} passes your desk on the way out and taps it twice. “Atlantic,” {laugher.he} says, grinning.',
        options: [
          {
            move: 'laughoff',
            label: 'Say “Atlantic” back, like it’s your catchphrase',
            roll: [skill('humor'), likes('laugher')],
            hit: {
              text: '“Atlantic,” you say, deadly serious, and salute. {laugher} cracks up. By Friday the two of you say it to each other in the hall, and it’s a joke you’re both in on.',
              fx: [bond('you', 'laugher', 2)],
            },
            mixed: {
              text: '“Atlantic,” you say back. {laugher} laughs, but it’s still a little bit at you. It’ll take a few days to wear off.',
              fx: [bond('you', 'laugher', 1)],
            },
            miss: {
              text: 'You say it back, and it lands like you’re trying too hard. “Okay,” {laugher} says, and keeps going.',
              fx: [energy(-1)],
            },
          },
          {
            move: 'assert',
            label: 'Tell {laugher.him} to let it go',
            cost: 1,
            roll: [rank('laugher'), friendsHere],
            hit: {
              text: '“Okay, it was funny once.” {laugher} holds {laugher.his} hands up. “Fair.” {laugher.He} doesn’t bring it up again.',
              fx: [bond('you', 'laugher', -1)],
            },
            mixed: {
              text: '“It was funny once.” “Wow, sorry.” {laugher.He} drops it, but now you’re the one who couldn’t take a joke.',
              fx: [bond('you', 'laugher', -1), energy(-1)],
            },
            miss: {
              text: '“Can you drop it?” {laugher} grins wider. “Pacific, then. Better?” Two people at the door laugh.',
              fx: [win('laugher', 'you'), bond('you', 'laugher', -1), energy(-1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Pretend you didn’t hear',
            hit: {
              text: 'You keep packing your bag. {laugher} shrugs and leaves. Somebody says “Atlantic” at your locker the next day, too.',
              fx: [energy(-1)],
            },
          },
        ],
      },
    },
  },

  {
    id: 'the-party',
    title: 'The party',
    teaches: 'An invite that leaves your friend out is a choice between them, and your friend is watching which way you go.',
    places: ['hallway'],
    cast: (ctx) => {
      const friend = any(ctx, friends(ctx));
      if (friend === undefined) return null;
      const host = most(ctx, above(ctx, [friend]).filter((p) => !isFriend(ctx.w, ctx.you, p)), (p) => ctx.w.rank[p] / 10);
      if (host === undefined) return null;
      return { friend, host };
    },
    start: 'invite',
    beats: {
      invite: {
        text: '{host} stops at your locker. “I’m having people over Saturday. You should come.” {host.His} eyes go right past {friend}, who is standing next to you holding your water bottle.',
        options: [
          {
            move: 'goalong',
            label: 'Say you’re in',
            hit: {
              text: '“Yeah, for sure.” “Cool, I’ll text you.” {host} goes. {friend} hands you your water bottle and says {friend.he} has to go find someone.',
              fx: [bond('you', 'host', 2), bond('you', 'friend', -2), story('leaveout', 'host', 'friend')],
              next: 'lunch',
            },
          },
          {
            move: 'ask',
            label: 'Ask if {friend} can come too',
            cost: 1,
            roll: [likes('host'), rank('host')],
            hit: {
              text: '“Oh, yeah, obviously. Both of you.” {host} says it like it was the plan all along. {friend} tries not to grin and fails.',
              fx: [bond('you', 'host', 1), bond('you', 'friend', 2), bond('friend', 'host', 1)],
            },
            mixed: {
              text: '“I mean… sure, I guess.” {friend} heard the “I guess.” You both did. You’re both invited.',
              fx: [bond('you', 'host', -1), bond('you', 'friend', 1)],
            },
            miss: {
              text: '“It’s kind of a small thing.” It isn’t, and everyone at the lockers knows it. {friend} looks at the floor.',
              fx: [bond('you', 'friend', 1), energy(-1), story('leaveout', 'host', 'friend')],
              next: 'still',
            },
          },
          {
            move: 'standup',
            label: 'Say you’ll only come if {friend} can',
            cost: 2,
            roll: [rank('host'), room('host')],
            hit: {
              text: '“We kind of come as a pair.” {host} laughs. “Okay, package deal. Fine, both of you.” {host.He} looks at you a little differently after that.',
              fx: [bond('you', 'friend', 3), bond('you', 'host', 1), respect('host', 'you', 1), respect('watchers', 'you', 1)],
            },
            mixed: {
              text: '“Fine. Bring {friend.him}.” {host} says it flat, like you’ve used something up. {friend} squeezes your arm when {host.he}’s gone.',
              fx: [bond('you', 'friend', 3), bond('you', 'host', -2)],
            },
            miss: {
              text: '“Then I guess don’t come?” {host} walks off. Someone by the lockers goes “oof.” {friend} says, “You didn’t have to do that,” but {friend.he} walks you to class.',
              fx: [bond('you', 'friend', 3), bond('you', 'host', -2), win('host', 'you'), energy(-1), story('turneddown', 'host', 'you')],
            },
          },
          {
            move: 'withdraw',
            label: 'Say you’re busy Saturday',
            hit: {
              text: '“Oh, I can’t, sorry.” “No worries.” {host} is already talking to someone else. {friend} doesn’t say anything about it, but {friend.he} buys you a cookie at lunch.',
              fx: [bond('you', 'friend', 1), bond('you', 'host', -1)],
            },
          },
        ],
      },
      still: {
        text: '{host} turns back to you, just you. “So are you coming or not?”',
        options: [
          {
            move: 'goalong',
            label: 'Say you’ll come',
            hit: {
              text: '“Yeah, I’ll come.” {host} nods and goes. {friend} is quiet. Then: “Have fun, I guess.”',
              fx: [bond('you', 'host', 1), bond('you', 'friend', -3)],
            },
          },
          {
            move: 'withdraw',
            label: 'Say “Nah, I’m good”',
            hit: {
              text: '“Nah, I’m good.” {host} shrugs, a little surprised. {friend} bumps into you on purpose all the way to class.',
              fx: [bond('you', 'friend', 2), bond('you', 'host', -1)],
            },
          },
        ],
      },
      lunch: {
        text: 'At lunch, {friend} picks at {friend.his} food. “So are you actually going Saturday?” {friend.He} says it way too casually.',
        options: [
          {
            move: 'openup',
            label: 'Admit you want to go, and that it felt weird',
            hit: {
              text: '“Yeah. I want to. It was weird that {host.he} didn’t ask you, though.” {friend} nods for a while. “Yeah. It was.” It’s better, said out loud.',
              fx: [bond('you', 'friend', 2)],
            },
          },
          {
            move: 'invite',
            label: 'Make a plan with {friend} for Sunday',
            cost: 1,
            roll: [likes('friend')],
            hit: {
              text: '“Come over Sunday? I’ll tell you everything. Every embarrassing thing.” {friend} finally laughs. “You better.”',
              fx: [bond('you', 'friend', 2), hangout('friend')],
            },
            mixed: {
              text: '“Sunday, then?” “Sure.” {friend} says it like a consolation prize, which it kind of is.',
              fx: [bond('you', 'friend', 1), hangout('friend')],
            },
            miss: {
              text: '“Sunday?” “I’m busy Sunday.” {friend} isn’t, and you both know it.',
              fx: [energy(-1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Shrug and say “Probably”',
            hit: {
              text: '“Probably.” {friend} nods and changes the subject to the math test. {friend.He} doesn’t text you that night.',
              fx: [bond('you', 'friend', -1)],
            },
          },
        ],
      },
    },
  },
];
