/** Scenes, batch C (docs/design/scene-writing.md). */
import { drawnTo, isFriend } from '../../cards/world';
import { any, friends, friendsAnywhere, here, rivals, single } from '../cast';
import { bond, energy, favor, hangout, respect, story, win } from '../fx';
import { bestSkill, friendsHere, likes, room, skill } from '../mods';
import type { ModRule, Role, SceneTemplate } from '../types';

/** Whether two roles already get along: friends with each other +1, otherwise −1. */
const getAlong =
  (a: Role, b: Role): ModRule =>
  (ctx) => {
    const [x, y] = [ctx.cast[a], ctx.cast[b]];
    const name = (id: number) => ctx.w.people[id].name.split(' ')[0];
    return isFriend(ctx.w, x, y) ? [{ d: 1, why: `${name(x)} and ${name(y)} are friends` }] : [{ d: -1, why: `${name(x)} and ${name(y)} barely know each other` }];
  };

/** Whether two roles talk to each other, so a story told to one reaches the other: friends −1. */
const theyTalk =
  (a: Role, b: Role): ModRule =>
  (ctx) => {
    const [x, y] = [ctx.cast[a], ctx.cast[b]];
    const name = (id: number) => ctx.w.people[id].name.split(' ')[0];
    return isFriend(ctx.w, x, y) ? [{ d: -1, why: `${name(x)} and ${name(y)} talk` }] : [];
  };

export const SCENES_C: SceneTemplate[] = [
  {
    id: 'one-upped',
    title: 'One-upped',
    teaches: 'Letting someone have their moment costs you nothing, and they usually hand you one back.',
    places: ['practice'],
    cast: (ctx) => {
      const star = any(ctx, rivals(ctx).length ? rivals(ctx) : here(ctx));
      if (star === undefined) return null;
      const other = any(ctx, here(ctx, [star]));
      if (other === undefined) return null;
      return { star, other };
    },
    start: 'news',
    beats: {
      news: {
        text: 'Before practice starts, {star} is holding court by the bench. “So I got into the summer program at the state college. They only took two kids from here.” {other} says, “Wait, seriously?” Everyone’s looking at {star}.',
        options: [
          {
            move: 'listen',
            label: 'Ask what {star.he} had to do to get in',
            hit: {
              text: '“Okay, how’d you even apply for that?” {star} lights up and tells the whole thing, the essay, the interview, the email {star.he} almost deleted. {star.He} tells most of it to you.',
              fx: [bond('you', 'star', 2)],
              next: 'yours',
            },
          },
          {
            move: 'goalong',
            label: 'Say “That’s huge, congrats”',
            hit: {
              text: '“That’s huge. Congrats.” {star} grins. “Thanks, I’m still kind of freaking out.” {other} asks something else and the story rolls on.',
              fx: [bond('you', 'star', 1)],
              next: 'yours',
            },
          },
          {
            move: 'assert',
            label: 'Mention the thing you did that’s even bigger',
            cost: 1,
            roll: [bestSkill, room('star')],
            hit: {
              text: '“Nice. I got asked to do the regional one, but it was the same week as my cousin’s wedding.” {other} turns: “Wait, you did?” For a minute it’s your story. {star} stops talking and checks {star.his} phone.',
              fx: [respect('watchers', 'you', 1), bond('you', 'star', -2)],
            },
            mixed: {
              text: '“Cool, I did something kind of like that last year.” A couple of people nod. {other} gives you a look that says “okay, we get it,” and turns back to {star}.',
              fx: [bond('you', 'star', -1), bond('you', 'other', -1)],
            },
            miss: {
              text: '“That’s cool, I almost did one that was even harder.” Nobody asks which. {star} says, “Okay…” and someone laughs. “Almost,” {other} repeats.',
              fx: [win('star', 'you'), bond('you', 'star', -1), energy(-1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Say nothing and tie your shoes',
            hit: {
              text: 'You let them talk. {star} glances at you once, like {star.he} noticed you didn’t say anything, then practice starts.',
              fx: [bond('you', 'star', -1)],
            },
          },
        ],
      },
      yours: {
        text: 'At the first break, {star} drops down next to you with {star.his} water. “What about you, are you doing anything this summer?”',
        options: [
          {
            move: 'openup',
            label: 'Tell {star.him} what you’re actually hoping for',
            hit: {
              text: 'You tell {star.him} the plan you haven’t told anyone. {star} nods like it’s a real thing. “You should totally do that. I can send you the website I used.”',
              fx: [bond('you', 'star', 2)],
            },
          },
          {
            move: 'assert',
            label: 'Now mention the thing you’re proud of',
            roll: [bestSkill, likes('star')],
            hit: {
              text: '“Kind of. I’ve been doing a thing.” You tell {star.him}. {star} actually puts {star.his} water down. “Wait, that’s sick. Why didn’t you say?”',
              fx: [bond('you', 'star', 1), respect('star', 'you', 1)],
            },
            mixed: {
              text: 'You tell {star.him}. “Oh, nice,” {star} says, and it’s fine, but {star.he} drifts back to talking about the program.',
              fx: [bond('you', 'star', 1)],
            },
            miss: {
              text: 'It comes out sounding like a list. {star} says “cool, cool” the way you say it when you’ve stopped listening.',
              fx: [],
            },
          },
          {
            move: 'laughoff',
            label: 'Say “Mostly sleeping, honestly”',
            hit: {
              text: '“Mostly sleeping.” {star} laughs. “Honestly, same, after this.” You split the last of the water.',
              fx: [bond('you', 'star', 1)],
            },
          },
        ],
      },
    },
  },

  {
    id: 'showcase',
    title: 'The showcase',
    teaches: 'Prestige is earned in public: people give way to skill they saw with their own eyes.',
    places: ['practice'],
    cast: (ctx) => {
      const mate = any(ctx, here(ctx));
      if (mate === undefined) return null;
      const fan = any(ctx, here(ctx, [mate]));
      if (fan === undefined) return null;
      return { mate, fan };
    },
    start: 'turn',
    beats: {
      turn: {
        text: 'Last ten minutes of practice: the run-through, one at a time, in front of everybody. {mate} goes right before you and messes up halfway, loud enough that everyone hears. Somebody laughs. Now it’s you.',
        options: [
          {
            move: 'assert',
            label: 'Go for the hard version, the thing you’re best at',
            cost: 1,
            roll: [bestSkill, friendsHere],
            hit: {
              text: 'You go for it and it works, all of it. For a second it’s quiet, and then someone says “okay!” and a couple of people clap. {fan} is staring at you.',
              fx: [respect('watchers', 'you', 1), bond('you', 'fan', 1)],
              next: 'after',
            },
            mixed: {
              text: 'You land almost all of it. People are impressed, but next to you {mate}’s mistake looks even worse, and {mate.he} won’t look at you while you pack up.',
              fx: [respect('watchers', 'you', 1), bond('you', 'mate', -1)],
              next: 'after',
            },
            miss: {
              text: 'You go for it and it falls apart in the same place {mate}’s did. More laughing. {mate} catches your eye and almost smiles: at least it’s not just {mate.him} now.',
              fx: [energy(-1), bond('you', 'mate', 1)],
            },
          },
          {
            move: 'goalong',
            label: 'Play it safe and do it the way you practiced',
            hit: {
              text: 'Clean, steady, no surprises. “Good,” is all anyone says. Nobody will remember it, which today feels like a win.',
              fx: [],
            },
          },
          {
            move: 'help',
            label: 'Say you came in wrong too, and ask to run it again with {mate}',
            cost: 1,
            hit: {
              text: '“Wait, that was me, I threw {mate.him} off. Can we go again?” You run it together and it’s fine. Nobody’s watching you anymore, which was the point. {mate} mouths “thank you.”',
              fx: [bond('you', 'mate', 2), favor('mate')],
            },
          },
        ],
      },
      after: {
        text: 'Packing up, {fan} comes over. “Okay, how did you do that? I’ve been trying that for weeks.”',
        options: [
          {
            move: 'help',
            label: 'Show {fan.him} the trick',
            hit: {
              text: 'You show {fan.him} the one thing that made it click. {fan.He} tries it twice and gets closer. “Okay, you’re kind of a genius.”',
              fx: [bond('you', 'fan', 2), respect('fan', 'you', 1)],
            },
          },
          {
            move: 'laughoff',
            label: 'Shrug and say you got lucky',
            hit: {
              text: '“Honestly? Lucky.” {fan} laughs. “Sure.” {fan.He} doesn’t believe you, and seems to like you more for it.',
              fx: [bond('you', 'fan', 1)],
            },
          },
          {
            move: 'assert',
            label: 'Say it’s easy once you’ve done it for years',
            hit: {
              text: '“It’s easy once you’ve been doing it as long as me.” {fan} nods slowly. “Right. Cool.” {fan.He} goes to find someone else to ask.',
              fx: [bond('you', 'fan', -1)],
            },
          },
        ],
      },
    },
  },

  {
    id: 'late-night-call',
    title: 'The late-night call',
    teaches: 'When a friend is upset, listening first helps more than fixing, and they remember who stayed on the line.',
    places: ['evening'],
    cast: (ctx) => {
      const friend = any(ctx, friendsAnywhere(ctx));
      return friend === undefined ? null : { friend };
    },
    start: 'call',
    beats: {
      call: {
        text: 'It’s 10:40 and your phone buzzes. {friend} is calling, not texting. {friend.He} never calls. “Hey. Are you busy? Sorry. It’s kind of a bad night.”',
        options: [
          {
            move: 'listen',
            label: 'Ask what happened',
            hit: {
              text: '“No, I’m here. What’s going on?” A long breath. In the background a TV is on way too loud.',
              fx: [bond('you', 'friend', 1)],
              next: 'talk',
            },
          },
          {
            move: 'help',
            label: 'Tell {friend.him} what you’d do',
            roll: [likes('friend')],
            hit: {
              text: '“Okay, whatever it is, go somewhere quiet first.” “Yeah. Okay.” You hear a door, then crickets. {friend.He}’s on the porch steps.',
              fx: [bond('you', 'friend', 1)],
              next: 'talk',
            },
            mixed: {
              text: '“Okay, have you told anyone? You should tell the counselor.” “I haven’t even said what it is yet.” “Right. Sorry.” {friend} goes quiet for a bit.',
              fx: [],
              next: 'talk',
            },
            miss: {
              text: '“Whatever it is, just don’t let it get to you.” Silence. “Yeah. Never mind. I’ll let you go.” The call ends before you can take it back.',
              fx: [bond('you', 'friend', -2)],
            },
          },
          {
            move: 'openup',
            label: 'Say you’ve had a rough day too',
            roll: [likes('friend')],
            hit: {
              text: '“Honestly, me too.” “Wait, really? Okay, you first.” You both end up talking, taking turns, and it feels less like a bad night.',
              fx: [bond('you', 'friend', 2)],
              next: 'talk',
            },
            mixed: {
              text: 'You start telling {friend.him} about your day, and it takes a while. When you stop, {friend} says, “Yeah, that sucks.” {friend.He} never gets to say why {friend.he} called.',
              fx: [bond('you', 'friend', -1)],
            },
            miss: {
              text: 'Halfway through your story you realize {friend} hasn’t said anything. “Sorry, I should go,” {friend.he} says, and hangs up.',
              fx: [bond('you', 'friend', -2)],
            },
          },
          {
            move: 'withdraw',
            label: 'Say you have to go, you have a test',
            hit: {
              text: '“Oh. Yeah, no, of course. Good luck.” You get a full night’s sleep. In the morning there’s a text from {friend} at 1 a.m. that just says “nvm.”',
              fx: [bond('you', 'friend', -2), energy(1)],
            },
          },
        ],
      },
      talk: {
        text: '“It’s my parents,” {friend} says finally. “They were yelling again, really bad. And they always fight about stuff with me, so it feels like my fault.”',
        options: [
          {
            move: 'listen',
            label: 'Ask what they fight about, and just let {friend.him} talk',
            hit: {
              text: 'You don’t say much. “Mm.” “That’s a lot.” {friend} talks for twenty minutes, and somewhere in there {friend.his} voice stops shaking.',
              fx: [bond('you', 'friend', 2), energy(-1)],
              next: 'late',
            },
          },
          {
            move: 'openup',
            label: 'Tell {friend.him} about a time you felt like that',
            hit: {
              text: 'You tell {friend.him} about the year your own house was like that, which you don’t talk about. {friend} is quiet. “I didn’t know that.” “Yeah. It got better.”',
              fx: [bond('you', 'friend', 2), energy(-1)],
              next: 'late',
            },
          },
          {
            move: 'goalong',
            label: 'Tell {friend.him} it’s not {friend.his} fault and it’ll be fine',
            hit: {
              text: '“It’s not your fault. It’ll be fine.” “Yeah,” {friend} says. “I know.” You both know you don’t know that. A few minutes later {friend.he} says goodnight.',
              fx: [bond('you', 'friend', 1)],
            },
          },
        ],
      },
      late: {
        text: 'It’s past midnight. {friend} laughs at something dumb you said, the first laugh all call. “Okay. Thanks. Seriously.”',
        options: [
          {
            move: 'invite',
            label: 'Say you’ll walk to school together tomorrow',
            hit: {
              text: '“Meet at the corner at 7:30?” “Yeah. I’ll bring you a donut for this.” You’re going to be tired tomorrow. It’s worth it.',
              fx: [bond('you', 'friend', 1), hangout('friend')],
            },
          },
          {
            move: 'goalong',
            label: 'Say “Anytime” and hang up',
            hit: {
              text: '“Anytime. Seriously.” You hang up and stare at the ceiling for a while. Your phone buzzes once more: a heart.',
              fx: [],
            },
          },
        ],
      },
    },
  },

  {
    id: 'the-crush',
    title: 'The crush',
    teaches: 'Asking someone out goes better when you leave them an easy way to say no, and a kind no is something you can survive.',
    places: ['hallway'],
    cast: (ctx) => {
      if (!single(ctx)) return null;
      const me = ctx.w.people[ctx.you];
      const open = here(ctx).filter((p) => ctx.w.people[p].partner < 0 && ctx.w.people[p].gender !== me.gender);
      const drawn = open.filter((p) => drawnTo(ctx.w, ctx.you, p));
      const crush = any(ctx, drawn.length ? drawn : open.filter((p) => !friends(ctx).includes(p)));
      return crush === undefined ? null : { crush };
    },
    start: 'locker',
    beats: {
      locker: {
        text: '{crush} is at the locker next to yours, yanking on the door. It won’t open. {crush.He} kicks it, looks around to see if anyone saw, and sees you.',
        options: [
          {
            move: 'help',
            label: 'Show {crush.him} the spot you hit on yours',
            hit: {
              text: '“Here, they all stick. You hit it right here.” You thump the corner and it pops open. {crush} laughs. “Okay, you’re my hero.”',
              fx: [bond('you', 'crush', 1)],
              next: 'talk',
            },
          },
          {
            move: 'assert',
            label: 'Joke that the locker clearly hates {crush.him}',
            roll: [skill('humor'), likes('crush')],
            hit: {
              text: '“Wow. What did you do to it?” {crush} cracks up. “It’s personal. It’s been like this since September.” {crush.He} gives it one more yank and it opens.',
              fx: [bond('you', 'crush', 2)],
              next: 'talk',
            },
            mixed: {
              text: '“Maybe say please?” {crush} gives you a half smile, the kind you give a joke you’ve heard. The door finally opens.',
              fx: [],
              next: 'talk',
            },
            miss: {
              text: '“Maybe try pulling.” “I am pulling.” It comes out ruder than you meant. {crush} gets it open alone and doesn’t look up again.',
              fx: [bond('you', 'crush', -1), energy(-1)],
            },
          },
          {
            move: 'withdraw',
            label: 'Get your books and go',
            hit: {
              text: 'You grab your books and leave. Halfway to class you think of three things you could have said.',
              fx: [],
            },
          },
        ],
      },
      talk: {
        text: 'The hallway is emptying. {crush} is in no hurry. “Are you going to the game Friday? Everyone keeps asking me.”',
        options: [
          {
            move: 'invite',
            label: 'Ask if {crush.he}’d want to get food sometime, “no pressure”',
            cost: 1,
            roll: [likes('crush'), skill('style')],
            hit: {
              text: '“Actually, do you want to get food sometime? Just us. Totally fine if not.” {crush} smiles at the floor. “Yeah. I’d like that.” You walk to class without feeling your feet.',
              fx: [bond('you', 'crush', 2), hangout('crush'), energy(1)],
            },
            mixed: {
              text: '“Do you want to get food sometime? No pressure.” “Oh! Like, with a group? Yeah, that could be fun.” Not a date. Not a no, either.',
              fx: [bond('you', 'crush', 1)],
            },
            miss: {
              text: '“Do you want to get food sometime? No pressure.” {crush} winces, kindly. “Oh. You’re really nice, I just… I don’t think so.” Someone by the water fountain heard. By lunch, people know.',
              fx: [energy(-2), story('turneddown', 'you', 'crush')],
            },
          },
          {
            move: 'invite',
            label: 'Say a few of you are going to the game and {crush.he} should come',
            roll: [likes('crush')],
            hit: {
              text: '“A bunch of us are going. You should come.” “Okay, save me a spot.” {crush.He} means it: on Friday {crush.he} looks for you in the stands.',
              fx: [bond('you', 'crush', 2), hangout('crush')],
            },
            mixed: {
              text: '“You should come with us.” “Maybe! If my friends go.” {crush.He} seems pleased. You can’t tell if {crush.he} knows what you meant.',
              fx: [bond('you', 'crush', 1)],
            },
            miss: {
              text: '“Oh, I think I have a thing Friday.” {crush.He} says it easily. It doesn’t mean anything. It still stings a little.',
              fx: [energy(-1)],
            },
          },
          {
            move: 'listen',
            label: 'Ask who keeps asking, and just talk',
            hit: {
              text: '“My whole math class. It’s a whole thing.” You talk until the bell, about nothing much. It’s the best four minutes of your day.',
              fx: [bond('you', 'crush', 1)],
            },
          },
        ],
      },
    },
  },

  {
    id: 'double-booked',
    title: 'Double-booked',
    teaches: 'When two plans collide, the truth costs a little now; an excuse costs a lot if it comes out.',
    places: ['evening'],
    cast: (ctx) => {
      const mine = friendsAnywhere(ctx);
      const first = any(ctx, mine);
      if (first === undefined) return null;
      const second = any(ctx, mine.filter((p) => p !== first));
      return second === undefined ? null : { first, second };
    },
    start: 'texts',
    beats: {
      texts: {
        text: 'Friday, 5:50. {first} texts: “still on for the movie at 7??” A minute later, {second}: “my mom can grab you at 7 for mine!!” You said yes to both. You remember doing it.',
        options: [
          {
            move: 'openup',
            label: 'Tell {second} the truth and cancel',
            roll: [likes('second')],
            hit: {
              text: '“I messed up, I double-booked. I’m so sorry. Can we do next weekend?” “lol you’re a mess. yes. you owe me.” The movie with {first} is good.',
              fx: [bond('you', 'first', 1), hangout('first')],
            },
            mixed: {
              text: '“I double-booked, I’m really sorry.” A long pause, then: “k.” The movie is fine. You check your phone four times during it.',
              fx: [bond('you', 'second', -1), bond('you', 'first', 1), hangout('first')],
            },
            miss: {
              text: '“I double-booked, sorry.” “wow. so you picked {first}.” You try to explain. {second} leaves you on read.',
              fx: [bond('you', 'second', -2), bond('you', 'first', 1), hangout('first')],
            },
          },
          {
            move: 'include',
            label: 'Ask if {second} wants to come to the movie with you and {first}',
            cost: 1,
            roll: [likes('first'), getAlong('first', 'second')],
            hit: {
              text: 'You text both. {first}: “sure!!” {second}: “omg yes.” By the end of the night {first} and {second} have a joke you’re not even in on, and you don’t mind.',
              fx: [bond('you', 'first', 1), bond('you', 'second', 1), hangout('first'), hangout('second')],
            },
            mixed: {
              text: '{first} says “sure…” with the dots. {second} comes. The three of you sit in a row and nobody talks much.',
              fx: [bond('you', 'first', -1), hangout('first'), hangout('second')],
              next: 'lobby',
            },
            miss: {
              text: '{first}: “oh. i thought it was just us.” {second}: “nah it’s fine, have fun.” You end up at the movie with {first}, who is quiet, while {second} posts a sad song.',
              fx: [bond('you', 'first', -1), bond('you', 'second', -1), hangout('first')],
            },
          },
          {
            move: 'withdraw',
            label: 'Tell {second} you feel sick',
            roll: [likes('second'), theyTalk('first', 'second')],
            hit: {
              text: '“ugh I feel really sick, can we do another day?” “nooo feel better!!” Easy. At the movie you keep your phone face-down, just in case.',
              fx: [hangout('first')],
            },
            mixed: {
              text: '“feel better!!” {second} believes you. Then {first} wants a selfie in the lobby for {first.his} story, and you spend five minutes talking {first.him} out of it.',
              fx: [hangout('first'), energy(-1)],
            },
            miss: {
              text: '{first} posts a picture of the two of you with popcorn. Twenty minutes later {second} texts: “glad you’re feeling better.” Then nothing.',
              fx: [bond('you', 'second', -3), story('lied', 'you', 'second'), hangout('first')],
            },
          },
        ],
      },
      lobby: {
        text: 'In the popcorn line, {second} leans over while {first} is in the bathroom. “{first} hates me, right? Be honest.”',
        options: [
          {
            move: 'include',
            label: 'Get them talking about a show they both watch',
            hit: {
              text: 'When {first} comes back you say, “wait, you both watch that baking show.” It takes a minute. Then they’re arguing about the finale and you can relax.',
              fx: [bond('you', 'first', 1), bond('you', 'second', 1)],
            },
          },
          {
            move: 'gossip',
            label: 'Say {first} is like that with everyone',
            hit: {
              text: '“Nah, {first.he}’s like that with everyone.” {second} looks relieved. It’s not quite true, and {first} walks up just in time to hear the end of it.',
              fx: [bond('you', 'second', 1), bond('you', 'first', -1)],
            },
          },
          {
            move: 'goalong',
            label: 'Say “No, it’s fine”',
            hit: {
              text: '“No, it’s fine.” {second} nods like {second.he} doesn’t believe you. The movie starts. Nobody shares popcorn.',
              fx: [],
            },
          },
        ],
      },
    },
  },
];
