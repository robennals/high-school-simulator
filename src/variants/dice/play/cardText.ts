/**
 * What a card is called on screen, and the explanation on its back: how it works and when it's a good
 * idea. The rules (src/cards) decide what a card does; this only says it in words, so if a card's rule
 * changes, change its words here.
 *
 * In a conversation thread (someone telling you something), Respond becomes the reply cards: Ask more,
 * Wrap up kindly, and the ways of breaking the flow. Each is its own card with its own name; the words
 * you'd say come from the story.
 */
import { storyText } from '../cards/lines';
import type { MissKind } from '../cards/threads';
import type { World } from '../cards/types';
import { OPINION_TOPICS } from '../../../sim/content';

export interface CardHelp {
  /** How it works. */
  how: string;
  /** When it's a good idea, and when it isn't. */
  when: string;
}

/** The kind of reply a Respond card makes in a thread. */
export type ReplyRole = 'askMore' | 'tellMore' | 'wrap' | MissKind;

const MISS_TITLES: Record<MissKind, string> = {
  aboutMe: 'Make it about you',
  fix: 'Give advice',
  brushOff: 'Brush it off',
  pry: 'Push for more',
  tease: 'Make a joke of it',
  changeSubject: 'Change the subject',
};

const REPLY_TITLES: Record<ReplyRole, string> = {
  askMore: 'Ask more',
  tellMore: 'Tell them more',
  wrap: 'Wrap up kindly',
  ...MISS_TITLES,
};

const TITLES: Record<string, string> = {
  ask: 'Get to know them',
  opinion: 'Say what you think',
  compliment: 'Compliment',
  joke: 'Crack a joke',
  story: 'Tell a story',
  rumor: 'Spread a rumor',
  respond: 'Respond',
  openup: 'Open up',
  invite: 'Invite to hang out',
  askout: 'Ask out',
  breakup: 'Break up',
  tease: 'Tease',
  putdown: 'Put someone down',
  standup: 'Stand up to them',
};

const SHORT: Record<string, string> = {
  ask: 'Ask',
  opinion: 'Opinion',
  compliment: 'Compliment',
  joke: 'Joke',
  story: 'Story',
  rumor: 'Rumor',
  respond: 'Respond',
  openup: 'Open up',
  invite: 'Invite',
  askout: 'Ask out',
  breakup: 'Break up',
  tease: 'Tease',
  putdown: 'Put down',
  standup: 'Stand up',
  brag: 'Brag',
  help: 'Offer help',
};

/** A card's name in a word or two, for lists where space is tight: Ask, Talk: anime, Opinion: Blockfront. */
export function shortTitle(key: string): string {
  const [base, a] = key.split(':');
  if (base === 'talk') return `Talk: ${a}`;
  if (base === 'opinion') return `Opinion: ${OPINION_TOPICS[Number(a)]}`;
  return SHORT[base] ?? base;
}

/** A card's name on screen: what it's about when that matters (Talk about anime), or the reply it makes. */
export function cardTitle(key: string, reply: ReplyRole | null): string {
  if (reply) return REPLY_TITLES[reply];
  const [base, arg] = key.split(':');
  if (base === 'talk') return `Talk about ${arg}`;
  if (base === 'brag') return `Brag about your ${arg}`;
  if (base === 'help') return `Offer help with ${arg}`;
  return TITLES[base] ?? base;
}

const REPLY_HELP: Record<ReplyRole, CardHelp> = {
  askMore: {
    how: 'Ask about what they just said, so they tell you more. Each step adds ♥, more the deeper it goes. Roll two dice: 5 or more lands, so it usually does, and being just the two of you helps. If you’re not close enough yet for that step (♥3 for the second, ♥7 for the last), it’s −3: if it falls flat, they back off (♥−1) and the story ends. Costs 1⚡: really listening takes effort.',
    when: 'Whenever you want to get closer to them. Going all the way is how friends are made. The last steps only make you Friends one-on-one.',
  },
  tellMore: {
    how: 'You’re telling them something, and they asked. Tell them the next part.',
    when: 'Almost always: they’re listening.',
  },
  wrap: {
    how: 'Say something kind that ends it there. ♥+1, and it’s free.',
    when: 'When you’re low on ⚡, or not close enough yet to go deeper. Ending kindly never hurts.',
  },
  aboutMe: {
    how: 'Turn it to your own story. They feel unheard (♥ down), but the others relate to you (♥+1 with each).',
    when: 'Rarely: it trades the person talking for everyone else. In real life, “me too” stories often take over.',
  },
  fix: {
    how: 'Tell them what to do about it. They feel unheard (♥ down), but respect you for it (★+1 from them).',
    when: 'When you care more about seeming smart than getting close. People telling you something usually want to be heard first.',
  },
  brushOff: {
    how: 'Say it’s no big deal. They feel brushed off (♥ down), but it saves you the effort (⚡+1).',
    when: 'When you’re out of energy. It still costs you with them.',
  },
  pry: {
    how: 'Push for a detail they didn’t offer. They close up (♥ down), but you find out what they love, so your questions land better later.',
    when: 'Hardly ever. Asking about what they said works better than digging for more.',
  },
  tease: {
    how: 'Joke about what they told you. It stings (♥ down, a little more than other misses), but everyone else laughs (★+1 from each).',
    when: 'When you want the group to think you’re funny, and don’t mind hurting the person talking.',
  },
  changeSubject: {
    how: 'Move on to something else. They feel cut off (♥ down), but it saves you the effort (⚡+1).',
    when: 'When you’re out of energy, or the conversation is going somewhere you don’t want.',
  },
};

const HELP: Record<string, CardHelp> = {
  ask: {
    how: 'Ask them something. Roll two dice: 7 or more lands, ♥+2. If their shirt has a prompt nobody’s asked about yet, you ask about that: it’s free, and +1. If you know something they love, you ask about that: +1. Dressing alike and being curious help too. If it falls flat, nothing happens.',
    when: 'Meeting someone new. A question about what they love is the best opener there is.',
  },
  opinion: {
    how: 'Say what you think about something, to everyone. People who agree like you more (♥+1); people who disagree, less (♥−1).',
    when: 'When you think most of the people here agree with you. It’s a quick way to find your people.',
  },
  talk: {
    how: 'Talk about a hobby. Everyone here who’s into it likes you more (♥+1, or ♥+2 if you’re really into it) and respects you (★+1). Nobody else minds.',
    when: 'At a table where people share it. It’s also how people find out what you love.',
  },
  compliment: {
    how: 'Say something nice to one person. Roll two dice: 7 or more lands, ♥+2. Easier if you’re warm or they already like you. Complimenting someone far more popular looks like sucking up (−2), and if it falls flat, the others respect you less.',
    when: 'Any time, but once per person per conversation: a second one does nothing.',
  },
  help: {
    how: 'Offer to help with something you’re good at. Only for someone at least 2 levels weaker at it. ♥+1 and ★+1 from them.',
    when: 'When someone could use it. Helping is liked and respected at once.',
  },
  joke: {
    how: 'Try to make the table laugh. The more Humor you have, the likelier it lands (and likelier still if they like you). If it lands: ♥+1 with everyone, ★ from people who like funny people, ⚡+1. If it flops: ★−1 from everyone, and it stings (⚡−1) unless you’re thick-skinned.',
    when: 'When you’re funny, or among people who like you.',
  },
  brag: {
    how: 'Show off a skill. People who admire that skill respect you (★+1); everyone else likes you a little less (♥−1).',
    when: 'Among people who care about that skill. Elsewhere it costs you.',
  },
  story: {
    how: 'Pass on something that happened. Everyone who hadn’t heard likes you a little more for the news (♥+1). A story about someone being mean makes people think less of them, unless they’re that person’s friend. One story a day.',
    when: 'When it’s fresh and nobody here has heard it. Careful telling it about someone a listener is close to: they’ll side with them.',
  },
  rumor: {
    how: 'Make up something bad about someone you can’t stand. It usually gets found out (85%), and then everyone who heard it from you likes and respects you less.',
    when: 'Almost never. It feels good for a day.',
  },
  respond: {
    how: 'Answer what was just said. ♥+1 with them (♥+2 if you’re reserved: you’re a good listener). Free.',
    when: 'When someone asked you something, or said something to you. Answering is how conversations keep going.',
  },
  openup: {
    how: 'Share something personal with one person. If you’re Friendly (♥4+): ♥+3, and it counts as opening up, which you both need to become Friends. If not: awkward, ♥−1 and ⚡−1. In front of people who aren’t your Friends, each likes you a little less (♥−1). Once a week.',
    when: 'One-on-one, with someone you’re already Friendly with.',
  },
  invite: {
    how: 'Ask one person to hang out after school. They say yes if you’re Friendly (♥4+). Hanging out is private: it’s where Friendly turns into Friends.',
    when: 'With anyone at ♥4 or more you want to be closer to. A no costs nothing.',
  },
  askout: {
    how: 'Ask someone out. They say yes if you’re close enough and they’re interested. A no hurts: ♥−1, ⚡−2, and the others respect you less.',
    when: 'Only when you’re already close.',
  },
  breakup: {
    how: 'End it with the person you’re going out with. ♥−4 with them, and their friends take their side.',
    when: 'When it isn’t working.',
  },
  tease: {
    how: 'Rib someone. With someone Friendly (♥4+) it’s affectionate: ♥+1. With anyone else it hurts: ♥−2, and they lose ⚡. Costs 1⚡ less if their shirt has something on it to pick on.',
    when: 'Only with people who already like you.',
  },
  putdown: {
    how: 'Make fun of someone in front of everyone. Roll two dice: 7 or more lands. Easier on someone less popular; much harder with their friends watching. If it lands, it works at first: everyone watching respects you more (★+2), except the victim’s friends. If it falls flat, it still hurts them, and you just look mean. Either way, people may stand up to you, and the story gets around. Costs 1⚡ less if their shirt has something on it to pick on.',
    when: 'It seems to pay for a week. Over the semester it costs you friends and Standing.',
  },
  standup: {
    how: 'Stand up to someone who was mean. If it works, they back down: everyone respects them less and you more. Whoever they were mean to is grateful either way.',
    when: 'When someone is being put down, especially your friend. It works better the more people here like you.',
  },
};

/** The back of a card: how it works and when to play it. */
export function cardHelp(key: string, reply: ReplyRole | null): CardHelp {
  if (reply) return REPLY_HELP[reply];
  return HELP[key.split(':')[0]] ?? { how: '', when: '' };
}

/** A thing to talk about, in a few words: for choosing which to keep up with. */
export function topicLabel(w: World, me: number, key: string): string {
  const [base, a, b] = key.split(':');
  if (base === 'opinion') return `${Number(b) > 0 ? 'You love' : 'You can’t stand'} ${OPINION_TOPICS[Number(a)]}`;
  if (base === 'story') return `A story: “${storyText(w, w.stories[Number(a)], me)}”`;
  return cardTitle(key, null);
}
