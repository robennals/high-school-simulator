/**
 * The tutorial for the card game: the welcome pages, and the coach's tips, each shown the first time
 * its moment comes (see Coach in src/game/tutorial.ts). Every number here is the card rules' own
 * (src/variants/dice/cards/rules.ts); if a rule changes, change its tip.
 */
import type { CoachTip, WelcomePage } from '../../../game/tutorial';
import { ENERGY_WAKE, ENERGY_WAKE_RESTED } from '../cards/rules';

export const CARD_WELCOME: readonly WelcomePage[] = [
  {
    title: 'Welcome to High School Simulator',
    text: [
      'You’re starting freshman year at a big new school. There are 200 students, and you don’t know any of them.',
      'You have one semester, 16 weeks, to find your people. The goal is 3 Friends, and ⭐3 Standing (being liked and respected).',
    ],
  },
  {
    title: 'Every day, you choose',
    text: [
      'Who to walk up to before school, where to sit at lunch, and what to do in the evening. Classes happen on their own.',
      'When you’re with people, you talk by playing cards. Each card is something you could say, and it shows exactly what it will do. Cards aren’t used up: ⚡ energy is what you spend.',
    ],
  },
  {
    title: 'Friends are made by listening',
    text: [
      'Sometimes someone starts telling you about something that matters to them. Ask about what they said, and they’ll tell you more. Each step brings you closer.',
      'The last step to Friends needs time one-on-one: hanging out after school, a call, or a Saturday.',
      'A coach at the top of the screen explains each thing the first time you meet it. You can close it, or turn it off, any time.',
    ],
  },
];

export const CARD_TIPS: Readonly<Record<string, CoachTip>> = {
  profile: {
    title: 'Choosing your cards',
    how: 'Pick your starting cards: a best skill, 3 hobbies, 2 opinions and 2 personality cards. Action cards are things you can say. Modifier cards change how your other cards work.',
    why: 'No choice is better than another, just different. Every set of cards can make friends.',
    think: [
      'Hobbies and opinions decide who you click with: people who share them like you for them.',
      'A modifier is worth most with the cards it changes. Outgoing helps if you’ll talk to whole groups; Sensitive if you’ll listen a lot.',
    ],
  },
  hud: {
    title: 'Your numbers',
    glow: '.hud',
    how: `⚡ is energy: saying things costs it, and you wake up with ${ENERGY_WAKE}. ⭐ is Standing, from 1 to 5: where you rank in the school. Friends counts toward your goal of 3.`,
    why: 'Standing comes from friends and respect: each Friend counts ten times as much as one person who respects you. As the new kid, you start at the bottom.',
    think: [
      `⚡ only comes back overnight, so spend it where it matters. Resting in the evening wakes you up with ${ENERGY_WAKE_RESTED}⚡.`,
      'A few good moments give some back during the day: someone asking more about what you’re telling them, or a joke that lands.',
    ],
  },
  beforeSchool: {
    title: 'Before school',
    glow: '.option-list',
    how: 'People stand around in little groups. Pick one to walk up to, or stand on your own.',
    why: 'Everyone starts as a stranger. Seeing the same people again and again is how strangers become friends.',
    think: [
      'Once you know someone, their group shows their name first. Going back to people you’ve met builds on what you have.',
      'A group of strangers might not make room for you. Smaller groups are easier to join.',
    ],
  },
  talking: {
    title: 'Talking: play a card',
    glow: '.panel .hands',
    how: 'Each card is something you could say. The top shows its ⚡ cost; the bottom shows exactly what it does: ♥ is how much someone likes you, ★ how much they respect you. Name buttons pick who you say it to. Tap ? to turn a card over and see how it works.',
    why: 'Every person here shows how they feel about you at the top. You can watch it change after each line.',
    think: [
      'Getting to know someone, and compliments, make people like you a little.',
      'Teasing and putting people down make others respect you, at first. They also make enemies, and people remember.',
      'Cards aren’t used up, but saying the same thing to the same person twice in one conversation does nothing.',
      'Saying something to someone of the other gender you haven’t met costs 1⚡ more: at this age, that takes nerve.',
      '“Stay quiet” costs nothing, and you’ll hear more. Save your ⚡ for the people you want to get closer to.',
    ],
  },
  dice: {
    title: 'Rolling the dice',
    glow: '.card-check',
    how: 'Some cards roll two dice. The card says what you need, like “Roll 7 or more”. Below that, each thing that helps (+) or hurts (−) is listed, and how likely it is to work: “about 6 in 10”.',
    why: 'What helps is what helps in real life: asking about something they care about, being liked, dressing alike. What hurts is too: a compliment to someone far more popular looks like sucking up.',
    think: [
      'Popularity is the ⭐ on each person’s card, and yours is at the top of the screen.',
      'The card shows what happens either way: “Lands” if it works, “Falls flat” if it doesn’t.',
    ],
  },
  listening: {
    title: 'Listening',
    how: 'Someone else has the floor: they’re answering a question, or telling a story. Keep listening, and you’ll get your turn.',
    why: 'You learn about people by hearing them talk: what they’re into shows up on their card once they’ve said it.',
    think: ['When someone tells you a story, it’s your turn to say something back. That’s when friendships grow.'],
  },
  thread: {
    title: 'Someone is telling you something',
    glow: '.card.reply',
    how: 'They’ve started telling you about something that matters to them. The blue cards are your replies: Ask more, Wrap up kindly, and two that break the flow.',
    why: 'This is how friends are made. Asking more makes them tell you more, and each step adds ♥. It costs 1⚡, because really listening takes effort.',
    think: [
      'The ones that break the flow each get you something: respect, a laugh, or energy back. Is that worth what it costs with them?',
      'Ending it kindly is fine too, and free. It doesn’t go deeper, but it doesn’t hurt.',
    ],
  },
  lesson: {
    title: 'What just happened',
    how: 'A 💡 note under a line says why it went the way it did.',
    why: 'Conversations here work the way real ones do. The notes help you see what people notice.',
    think: ['Next time someone tells you something, what would keep them talking?'],
  },
  oneOnOne: {
    title: 'Stuck at ♥7',
    how: 'In a group, you can get to ♥7 with someone, but not to Friends (♥8).',
    why: 'Becoming Friends takes time one-on-one, when you both open up. Groups aren’t private enough.',
    think: ['Invite them to hang out: they say yes once they’re Friendly (♥4). Then listen when they tell you something.'],
  },
  alone: {
    title: 'Just the two of you',
    how: 'Hanging out, calls and Saturdays are private: nobody else can hear.',
    why: 'Only here can someone at ♥7 become a Friend. When they tell you something, follow it all the way.',
    think: ['You both have to open up. If they tell you something personal, you’ll get to share something back.'],
  },
  evening: {
    title: 'The evening',
    glow: '.panel .hand',
    how: 'Pick one thing to do each evening.',
    why: 'Calling Friends keeps you close. Practice earns new cards. Rest gives you more ⚡ tomorrow. Homework keeps your grades up: bad grades get you grounded.',
    think: ['Do you need ⚡ for a big day, or time with a friend?'],
  },
  topics: {
    title: 'Stories to pass on',
    how: 'You keep track of 3 stories at a time, and can tell one a day. When you hear a new one, you choose which to keep.',
    why: 'Fresh news makes people like you a little. A story about someone being mean makes people think less of them, unless they’re that person’s friend.',
    think: ['Who will you be telling? A story about someone they’re close to makes them side against you.', 'Stories go stale after two weeks, and then they drop off on their own.'],
  },
  recap: {
    title: 'Your week',
    how: 'Every Sunday you see how your friendships and Standing changed, with a tip or two.',
    why: 'Friendships take weeks. Look for people who are Friendly with you: they’re your next Friends.',
    think: ['Who did you get closer to this week? How can you see them again?'],
  },
};
