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
export const ENERGY_MAX = 12;
export const ENERGY_WAKE = 10;
export const ENERGY_WAKE_RESTED = 12;
export const ENERGY_WAKE_PHONE = 8;

/** Deference, from one person to another: how much they give way to them, in front of everyone. */
export const DEFERENCE_MIN = 0;
export const DEFERENCE_MAX = 5;
/** Where Deference starts between strangers: nobody outranks anybody until something happens. */
export const DEFERENCE_START = 2;
/** A outranks B when B's Deference to A is at least this much more than A's to B. */
export const OUTRANKS_BY = 1;

/** Standing: everyone is ranked each Sunday by how many people they outrank, and split into fifths, 1–5. */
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

/** The pecking order (docs/design/status-hierarchy.md). Every number in challenges, to tweak in one place. */
export const CHALLENGE = {
  /** Winning a challenge: the loser's Deference to you, and each watcher's, goes up this much; yours to them, and each watcher's to them, down. */
  winBy: 1,
  /** A challenge from someone you outrank by this much is beneath notice: ignoring it isn't taking it. */
  beneathNotice: 2,
  /** Fire back: chances in 6 before counting the room, and the limits. */
  fireBackStart: 3,
  fireBackMin: 1,
  fireBackMax: 5,
  /** Humor this high or more: +1 in 6 to fire back. */
  fireBackHumor: 4,
  /** Fire back and lose: this much more ⚡ gone. Win: they lose this much ⚡. */
  fireBackEnergy: 1,
  /** Being well liked: wake with 1 more ⚡ with at least this many Friends. */
  wellLikedFriends: 2,
  /** The cascade: a watcher whose Deference to someone is this much above their Respect drops to their Respect. */
  cascadeGap: 2,
  /** Rank pays: someone whose Deference to you is this high says yes to an invite from this Bond. */
  invitedUpDeference: 4,
  invitedUpBond: 2,
} as const;

/** Trying too hard: this many warm cards at someone of higher Standing, with none back, costs Respect. */
export const TRYING_TOO_HARD = 3;

/** Grades this good (out of 10) give you an Offer help (schoolwork) card... */
export const GOOD_GRADES = 8;
/** ...for someone at least this many grade steps below you. */
export const GRADES_TO_HELP = 3;

/** Asking out needs this much Bond. */
export const ASK_OUT_BOND = 7;
/** A couple whose Bond falls below this breaks up. */
export const COUPLE_MIN_BOND = 8;

/** Every number in bullying, to tweak in one place. */
export const BULLYING = {
  /** Put someone down: what it does to the Bond with the victim. */
  victimBond: -4,
  /** ...everyone watching who isn't the victim's Friend gives way to the bully this much more, at once. */
  watchersDeference: 2,
  /** Word takes time to get around: a put-down can't be told as a story until this many days later. */
  gossipAfterDays: 7,
  /** ...and with the bully's Friends who are there and aren't the victim's Friends. */
  friendsBond: 1,
  /** It's rude: everyone else watching likes the bully this much less. */
  bystanderBond: -1,
  /** Stand up to them: chances in 6 before counting the room, and the limits. */
  standUpStart: 3,
  standUpMin: 1,
  standUpMax: 5,
  /** It works: the bully loses this with everyone there... */
  shamedBond: -2,
  shamedRespect: -2,
  shamedDeference: -1,
  /** ...and whoever stood up gains this Respect and Deference from each. */
  standUpRespect: 1,
  standUpDeference: 1,
  /** It fails: whoever stood up loses this Respect from each. */
  standUpFailRespect: -1,
  standUpFailDeference: -1,
  /** Either way, the victim's Bond with whoever stood up for them, and the bully's. */
  gratefulBond: 3,
  standUpBond: -2,
  /** Gossip: each listener who doesn't back the bully likes and respects them this much less. */
  gossipBond: -1,
  gossipRespect: -1,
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
} as const;
