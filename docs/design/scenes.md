# Scenes on a moving board

**Status: playable in the browser (`pnpm dev`, then open `/scenes.html`) and in the terminal (`pnpm scenes`).** A new direction, being tried
alongside the [card rules](card-rules-spec.md); the
[pecking order](status-hierarchy.md) supplies the shared state.

**Summary.** The game has two layers. The **board** is the whole school: 200
students whose friendships and pecking order keep moving whether or not you're
involved, shown on the School Map. **Scenes** are where you play: short,
written situations — someone teases your friend, the only free chair is at a
table of strangers — cast with real students from the board. Each scene offers
a few things you could do; risky ones are rolled with **printed odds and
printed reasons** ("+1 Maya likes you, −1 Tyler outranks you"), and what
happens is written back to the board. Like a dungeon master with a shelf of
storylines, the storyteller deals whichever scene fits who's around you.
Writing guide for scenes: [scene-writing.md](scene-writing.md).

## Why scenes

- **Every moment is a real situation.** Scenes start from a trigger and say
  something true about social life; the cards-for-everyone simulator produced
  teases from nowhere.
- **The odds teach.** The reasons printed next to each roll are the real
  factors — who likes you, who outranks you, who's watching, what you're good
  at. Players learn them by playing.
- **The board keeps it alive.** Who's in a scene, how they feel about you and
  where they stand all come from the board, so the same scene plays out
  differently with different people, and what you do echoes later.
- **It scales by writing.** New scenes are data. We start with 20 and can add
  hundreds.

## The roll

2d6 plus modifiers: **10+ hit** (it works), **7–9 mixed** (it works, at a
cost), **6 or less miss**. Modifiers add up to at most ±3, so nothing is
certain. With +0 the chances are 6 / 15 / 15 in 36; with +3, 21 / 12 / 3.

The modifier rules (`src/scenes/mods.ts`), each printed with its reason:

| Rule | Effect |
| --- | --- |
| **Likes** | They're your Friend +2, Friendly +1, Cool or worse −1. |
| **Rank** | They outrank you −1; you outrank them +1. |
| **The room** | Everyone watching sides with you or with them (their Friends with them; anyone else by who they like and give way to more): more on your side +1, a lot more +2, and the same the other way. |
| **Friends here** | One of your Friends watching +1, two or more +2. |
| **Skill** | The ability it uses: 5 +2, 3–4 +1, 0–1 −1. |
| **Drained** | 3⚡ or less −1 (on every roll). |

## The moves

Every option in every scene is one of fourteen moves, so the player learns
one vocabulary: **approach, help, ask, assert, stand up, include, exclude,
open up, listen, invite, gossip, laugh off, go along, withdraw.**

## The board

The board is the [pecking order](status-hierarchy.md) state: mutual Bond,
private Respect, public Deference, and rank. Scenes change it with a small set
of effects (`src/scenes/fx.ts`): Bond, a **win** (the winner moves up a step
and the loser down, for everyone watching; someone already well above has
nothing to prove), Respect, energy, grades, stories, favors and hangouts.

**The other students** play a simpler game off-screen, by dice and
personality (`src/scenes/offscreen.ts`, numbers in `OFFSCREEN`). They change
the same Bond, Respect and Deference by the same rules, so the board you see
is the board you play on. Each school day at lunch:

- **Seating:** people go back to their usual table if there's room, go where
  a Friend is, or else sit where they like the people most (the pull grows
  with the square of Bond) and mostly with their own gender.
- **Getting closer:** each pair at a table gets Bond +1 on a 5–6 (casual, so
  it stops at Friendly). Friendly pairs have a real moment 1 day in 12: both
  open up, Bond +2, which is how Friends form.
- **Showing what you're good at:** 1 day in 8, each student shows their best
  ability; it lands on (level) in 6, and tablemates who value it respect them
  1 more. This is the off-screen prestige route.
- **Status contests:** a status-hungry student (more so if edgy) challenges
  the nearest-ranked non-friend at the table; the room decides (3 in 6, ±1 per
  watcher on each side), and the winner moves up a step for everyone there.
- **Put-downs:** now and then a very status-hungry, non-warm student puts down
  a tablemate who has no Friend there and whom they don't already outrank.

After 8 weeks with no player (seed 3): 3.2 Friends per student, 4% with none,
60–72% of tablemates the same as yesterday, 2% of students put down.

## What you can see

- **Your place:** the lowest place among everyone tied with you, so
  outranking nobody is #200. Each morning says what changed and why: who you
  now outrank, who now outranks you, or that others climbed past.
- **Groups, by what you'd notice walking up:** how many, boys or girls, a
  shared look or activity, whether they're among the most popular, whether
  they're a tight crowd, whether someone looks up and smiles (an outgoing,
  warm kid) or sizes you up (an edgy, status-hungry one), and who you know.
- **The School Map** (`m` at any choice): every lunch crowd with its leader
  (the member the others give way to most), each person's place, how many
  they outrank and how many respect them, and how they stand with you. Then
  your friends, who outranks you, who you outrank, who respects you, and who
  dislikes you.
- **Every option names its move** ("[Listen] Ask what they loved about it")
  and, if rolled, its odds with every reason. `?` explains the roll and the
  moves.

## A day

Before school, a class, lunch, after school, and an evening.

1. **Choose who to be with.** Groups at the lockers and tables at lunch are
   shown as their people, each on their own line: **ladder** place (— until
   they outrank anyone), **manner** (warm, sharp or easygoing; loud or quiet),
   what they're **into**, how they feel **toward you** (your friend, likes you,
   knows you, stranger, dislikes you), and how well you **click** (? until
   you've spent time together).
2. **Then, either a written scene** (35–45% of the time) **or you choose who to
   talk to and how** (`src/scenes/talk.ts`):

   | Action | Odds from | Works | Fails |
   | --- | --- | --- | --- |
   | Ask about what they're into | they love it +1, you're into it too +1, how they feel about you (or their manner) | they like you more (+2) | ⚡−1 |
   | Crack a joke (1⚡) | your Humor, loud +1 / quiet −1 | liked (+1) and respected by everyone here | respected less |
   | Ask how things work here | how they feel about you (or their manner), ladder | they like you more (+2) | ⚡−1 |
   | Take them down a peg (1⚡) | rank or ladder, the room | you rise over them in front of everyone; they like you less | they rise over you |

   So choosing a group chooses both the risk and the reward.
3. **Every choice card says what each result does** ("✓ Tyler likes you more
   (+2) · ~ … · ✗ ⚡−1"), for written scenes too.
4. **The evening:** homework, rest, your phone, a call, asking a friend for
   help, or trying out for a team.

Each Sunday the school rules run (Bonds fade, Respect pulls Deference, ranks
are recounted, crowd news) and you see the ladder.

## The scenes so far

Crowds as units: [crowds.md](crowds.md).


| Scene | Where | Shows |
| --- | --- | --- |
| The empty chair | lunch | Joining what a group is already doing |
| The drawing (friend teased) | lunch | Standing up works when the room is with you |
| At the lockers (outfit jab) | hallway | Answering a jab calmly or with a laugh |
| Alone at lunch | lunch | Including someone costs a little and buys a lot |
| The rumor about your friend | lunch | Questioning a story beats arguing with it |
| Hot take | lunch | Disagreeing is a mild challenge; go along too often and it's noticed |
| Ditched | lunch | Raising a hurt privately, not publicly |
| The put-down you saw | lunch, hallway | Bystanders decide whether bullying pays |
| The secret | hallway | Keeping a secret is a signal worth what it costs |
| Can I copy your homework? | class | Helping and being used aren't the same |
| Stuck | class | Asking for help builds closeness, if you ask the right person |
| The group project | class | Taking charge without being bossy |
| Can I borrow your charger? | class | Small favors up the ladder |
| The wrong answer | class | Laughing at yourself takes the sting out |
| The party | hallway | Invites that leave a friend out |
| One-upped | practice | Letting someone have their moment |
| The showcase | practice | Prestige is earned in public |
| The late-night call | evening | Listening before fixing |
| The crush | hallway | Asking someone out leaves them an out |
| Double-booked | evening | Two plans, one evening, and who hears about it |
| Friday plans | lunch | A crowd's leader decides its plans; change them with the crowd behind you |
| Don't save a seat | lunch | Leaders keep power by deciding who's in |
| By the windows | lunch | Most crowds change by splitting, not overthrowing |

## Open questions

1. **How much of the board to show.** No fog in v1: the School Map shows
   everything.
2. **How often scenes come.** The prototype deals one most slots; it may
   want fewer, bigger ones.
3. **Character creation.** The prototype plays a random student.
