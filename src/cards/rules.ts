/**
 * Every printed number in the card rules, in one place (see docs/design/card-rules-spec.md). Tuning
 * the simulation means changing these — the same numbers the rulebook prints — never hidden weights.
 */

/** Bond between two people runs from −5 to 15. */
export const BOND_MIN = -5;
export const BOND_MAX = 15;

/** Named Bond levels (the lowest Bond of each). */
export const LEVEL = {
  enemies: -5,
  cool: -2,
  strangers: 0,
  acquaintances: 1,
  friendly: 4,
  friends: 8,
  close: 12,
} as const;

/** The depth rule: casual cards can't raise a Bond past this (the top of Friendly). */
export const CASUAL_CAP = 7;

/** Respect, from one person to another. */
export const RESPECT_MIN = 0;
export const RESPECT_MAX = 5;
/** Where Respect starts between strangers. */
export const RESPECT_START = 2;

/** Energy. */
export const ENERGY_MAX = 18;
export const ENERGY_WAKE = 15;
export const ENERGY_WAKE_RESTED = 18;
export const ENERGY_WAKE_PHONE = 12;

/** Standing: everyone is ranked each Sunday and split into fifths, 1–5. */
export const STANDING_LEVELS = 5;

/** Conversation lengths, in moments. */
export const MOMENTS = { lunch: 10, hallway: 4, walk: 4, class: 3, practice: 6, hangout: 6, call: 3, weekend: 6 } as const;

/** Stories go stale after this many days. */
export const STORY_DAYS = 14;
/** Favors are forgotten after this many days. */
export const FAVOR_DAYS = 14;

/**
 * Fading: a Friendly or Friends Bond drops by 1 a week without a conversation together; Friends also need a deep
 * moment within four weeks, and Close friends within three.
 */
export const FADE_AFTER_DAYS = 7;
export const FRIEND_FADE_AFTER_DAYS = 28;
export const CLOSE_FADE_AFTER_DAYS = 21;

/**
 * Opening up is for a few people: each person can play Open up this many times a week. Both ways: you
 * can't become Friends (past 7) until you've both opened up to each other.
 */
export const OPEN_UPS_PER_WEEK = 1;

/** Popularity: this much for each Friend, and 1 for each person whose Respect for you is at least RESPECTS. */
export const POPULARITY_PER_FRIEND = 10;
export const RESPECTS = 3;

/** Trying too hard: this many warm cards at someone of higher Standing, with none back, costs Respect. */
export const TRYING_TOO_HARD = 3;

/** Asking out needs this much Bond. */
export const ASK_OUT_BOND = 7;
/** A couple whose Bond falls below this breaks up. */
export const COUPLE_MIN_BOND = 8;

/** Every number in bullying, to tweak in one place. */
export const BULLYING = {
  /** Put someone down: what it does to the Bond with the victim. */
  victimBond: -4,
  /** ...everyone watching who isn't the victim's Friend respects the bully this much more, at once. */
  watchersRespect: 2,
  /** Word takes time to get around: a put-down can't be told as a story until this many days later. */
  gossipAfterDays: 7,
  /** ...and with the bully's Friends who are there and aren't the victim's Friends. */
  friendsBond: 1,
  /** Stand up to them: chances in 6 before counting the room, and the limits. */
  standUpStart: 3,
  standUpMin: 1,
  standUpMax: 5,
  /** It works: the bully loses this with everyone there... */
  shamedBond: -2,
  shamedRespect: -3,
  /** ...and whoever stood up gains this Respect from each. */
  standUpRespect: 1,
  /** It fails: whoever stood up loses this Respect from each. */
  standUpFailRespect: -1,
  /** Either way, the victim's Bond with whoever stood up for them, and the bully's. */
  gratefulBond: 3,
  standUpBond: -2,
  /** A put-down that falls flat still hurts the victim this much, and costs the bully this Respect from each onlooker. */
  flatVictimBond: -2,
  flatRespect: -1,
  /** Gossip: each listener who doesn't back the bully likes and respects them this much less. */
  gossipBond: -2,
  gossipRespect: -2,
} as const;

/** Threads: deep conversations, one turn at a time. Every number, to tweak in one place. */
export const THREAD = {
  /** What each turn on the deep path adds to the Bond between the two. It pays more the deeper it goes. */
  turnBond: [0, 1, 1, 1, 1, 2, 2],
  /** From this turn on, a turn is deep (in an intimate setting, it can make you Friends). */
  deepFrom: 4,
  /** The friend needs this much Bond to go on at turns 3 and 5. Otherwise it's too soon. */
  needsBond: { 3: 3, 5: 7 },
  /** An Open up thread starts only with someone at least Friendly. */
  openUpBond: 4,
  /** A kind place to stop. */
  wrapBond: 1,
  /** Breaking the flow costs more the more they'd just told you. */
  missBond: { 1: -1, 3: -1, 5: -2 },
  /** Going deeper than the friendship allows. */
  tooSoonBond: -1,
  /** Asking more costs this much ⚡: really listening takes effort. Every other reply is free. */
  askMoreCost: 1,
  /** ...and gives whoever's telling it this much: being listened to is energizing. */
  listenedEnergy: 1,
} as const;

/**
 * What each way of breaking the flow gets you, besides the Bond it costs (THREAD.missBond): each is
 * tempting for a reason, the way it is in real life.
 * - Give advice: they respect you for it (★ from them).
 * - Make a joke of it: it costs them a little more, but the others laugh (★ from each onlooker).
 * - Make it about you: the others relate (♥ with each onlooker).
 * - Brush it off, Change the subject: you're spared the effort (⚡ back).
 * - Push for more: you find out what they love, so your questions land better.
 */
export const MISS_UPSIDE = {
  adviceRespect: 1,
  jokeRespect: 1,
  jokeExtraBond: -1,
  relateBond: 1,
  easyEnergy: 1,
} as const;

/**
 * Stories you keep track of at once, to pass on: news comes and goes, and you choose what's worth
 * telling. (Your hobbies, opinions and skills are who you are: those you always have.)
 */
export const STORIES_KEPT = 3;

/**
 * Extra ⚡ to say something to one person of the other gender you haven't met: at this age, that takes
 * more nerve, which is much of why early friendships are mostly with your own gender.
 */
export const STRANGER_OTHER_GENDER_COST = 1;

/**
 * Dice. Some cards are settled by a roll of two dice: the total plus the card's modifiers must reach
 * the card's need. 7 or more lands about 6 times in 10; each +1 or −1 moves it by about 1 in 6.
 */
export const DICE = {
  need: 7,
  /** Asking more about what someone just told you usually lands... */
  askMoreNeed: 5,
  /** ...unless you're not close enough yet for that step (THREAD.needsBond). */
  tooSoon: -3,
} as const;

/**
 * Of edgy students, this share are status-hungry too (on top of anyone who is anyway): the bully's
 * personality, about one student in six. They're tempted to put people down; the cards make it a losing
 * strategy over a semester.
 */
export const EDGY_STATUS_HUNGRY = 0.6;

/** Stories you can tell in a day (rumors included): telling more is just gossiping. */
export const TELLS_PER_DAY = 1;
