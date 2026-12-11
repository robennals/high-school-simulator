# Circles: a variant about groups, rank and factions

**Summary.** A third variant of the game, `circles`, about power and belonging, not single
conversations. A school of about 40 people sorts itself into a few groups, and each member has a rank in
each group they belong to. You start out knowing nobody. Each period you pick one small cluster of people
to join. Then you play a short sequence of moves, mostly in response to what the others do: someone
teases someone, someone asks for help, the leader makes a call. Whether a move works depends on traits
you can't see until you've spent time with someone. How people feel about you spreads in two ways: down
the ranks, from the people above them, and through what they see you do in small groups. You can become
head of a group by overtaking its current head, or by splitting off a faction that takes with it everyone
who likes you more than their head.

It should feel like The Sims or Polytopia, with quick turns and a world that visibly reacts. Playing it
should teach the lessons below without a lecture.

## What it should teach

The rules and the tuning are judged against these. Each one must be something a player can *find*
by playing, and the headless bots (see Testing) check that each one holds. Each lesson is backed by
research on status and influence in general, not just in schools. The studies, their limits, and the
findings we chose not to use are in [Circles: the research behind the lessons](circles-research.md).

1. **People watch the people everyone watches.** Win them over and your reputation travels further.
   Opinions drift down the ranks.
2. **Kindness others see builds your reputation.** Witnesses change their view of you too.
3. **Standing up for someone earns their loyalty and onlookers' respect.** The attacker will remember.
4. **Put-downs can get you noticed, but never liked or backed.** Rank and factions run on being liked,
   so attention bought with put-downs counts for nothing.
5. **Make your move once enough people already back you.** A bid for leadership without enough
   support costs you.
6. **Give to the group, and the group raises you up.**
7. **Get to know people before you invest in them.** Finding out what you have in common is what makes
   later effort pay. This one is partly a game-design choice: the research supports getting to know
   people, but not the "explore, then commit" strategy itself.

**Anti-social play never pays** (a firm rule). Attacking, laughing along, hitting back, and anything else
that hurts someone must never leave the player better off, at any point in the semester, in anything
that counts. The game is still honest that aggression gets *attention*: a visible **Noticed** count
goes up when you put people down. That matches research showing aggressive people are often *seen as*
popular while not being liked. Noticed feeds nothing: no rank, no invitations, no factions.

## Goals, non-goals, anti-goals

- **Goals:** a playable variant on the title screen. A semester takes about 30–45 minutes. The graph
  visibly fills in and shifts as you play. The seven lessons hold in the bot runs.
- **Non-goals (for now):** words on the moves (dialogue, card phrases), the 3D school, romance,
  grades, evenings and activities, and the weekly debrief from Fog in its full form. There's only a short
  end-of-week summary (below).
- **Anti-goals:**
  - **Anti-social play pays.** If adding put-downs, laughing along or hitting back to any strategy
    ever raises its standing, at any point, it's a bug in the rules.
  - **One move repeated wins.** If spamming "compliment" or "tease" beats playing the situation, the
    game has failed even if it works.
  - **Hidden numbers decide everything.** The player must be able to see *why* something happened:
    every change in how someone feels about you shows its cause.
  - **Lessons stated, not felt.** No text tells the player a rule before the game has shown it to them.

## Approaches considered

**What you do in a cluster:**
- **A. A short sequence of moves (picked).** Others act and you respond, with one move per round and
  no words. It's fast and readable, and it keeps the graph and the ranks at the centre.
- **B. Fog's card conversations in each cluster (rejected).** The moments are richer, but each visit
  is slow, and Fog's card rules have no notion of rank.

**How to build it:**
- **A new, small world model in its own folder (picked).** It reuses only shared names, looks and the
  random-number generator from `src/sim`. Fog's `Person` carries a lot this game doesn't need (opinions,
  shirts, grades, stories), and the variants rule is that variants share no rules code.
- **Extending Fog's world (rejected).** Fog's rules would have to be untangled from its card
  conversations, and changing it could break Fog.

## The world

- **About 40 people** (my call, so the whole graph fits on one screen and can be read), plus you.
  Larger schools are expected later, so the number of people and groups must be settings, not built in.
  Names and looks come from `src/sim/content.ts`.
- **5 groups** (my call), each with a name and a colour: for example Soccer, Drama, Gamers, Band and
  "the Lunch Table" (a group that isn't about an activity). Each group has 5–10 members. Most people are in
  one group, some in two, and a few in none. A group's members are ranked 1…n, and rank 1 is the
  **head**.
- **Liking.** Every pair of people has a liking score from −100 to 100: how much A likes B. It isn't
  symmetric. It starts from shared group membership, plus common ground, plus noise.
- **Hidden traits of each person:**
  - **Niceness** (−2…2): how likely they are to attack or help, and how much they hold an attack
    against the attacker.
  - **Strength**: their best ability, from `ABILITIES`. A compliment or help that matches it lands
    more strongly.
  - **Common ground with you** (0…3): multiplies how much your friendly moves raise their liking.
  - **Status drive** (0…2): how likely they are to attack, defer, or make a bid for head.
- **What you can see before meeting anyone** (the clues to start from): whether each person is a boy or
  a girl, their **clothes** (sporty, stylish, nerdy, artsy, alt or plain), and, for about half of them,
  a **conversation starter** they wear or carry (a soccer ball, a sketchbook, a T-shirt with a pun on
  it). These are honest hints, not certainties:
  - Clothes match what someone is good at about 70% of the time.
  - A conversation starter matches it about 75% of the time.
  - A group shapes what its members are good at (Soccer players are usually good at athletics, Drama
    members at arts), so clothes also hint at someone's group.
  - Chatting about someone's conversation starter lands better than a plain chat.
- **You** start in no group, liked at about 0 by everyone. You pick your own strength at the start,
  like the existing profile screen but simpler.

## How a day runs

- **A semester is 4 weeks of 5 days** (my call). Each day has **3 periods**: before school, lunch and
  after school.
- **Energy:** 10 a day (my call). It's refilled each morning, and unspent energy is lost.
- **Each period**, the "Now" view shows 4–5 **clusters** of 2–5 people. Clusters come mostly from a
  group (people sit with their group), and are sometimes mixed. You pick one to join, or skip the period.
- **The people in the game play by the same rules.** Clusters you didn't join still play out
  automatically, so opinions, attacks, takeovers and splits happen without you.

## A visit to a cluster

A visit lasts **up to 5 rounds**. You can leave at any time.

```
Lunch — back table                          Energy ●●●●●●○○○○
  Maya   ♥ +12   Drama #1 (head)  Soccer #4
  Jordan ♥  ?    Drama #3        (never met: ♥ unknown)
  Theo   ♥ −5    Drama #6
> Jordan mocks Theo's shoes.
  [Back up Theo · 2]  [Laugh along · 0]  [Stay out · 0]  [Leave]
```

Each round:
1. **Someone else acts.** One event is chosen from who is present, weighted by their traits:

   | Event | Who's likely to do it | What it opens up for you |
   |---|---|---|
   | **Attack:** A mocks B | low niceness, high status drive, usually aimed down the ranks | Back up B · Laugh along · Stay out |
   | **Ask for help:** A has a problem | anyone | Help A |
   | **The group needs something:** e.g. Drama needs sets painted, Soccer is a player short | a cluster mostly from one group | Pitch in |
   | **Leader's call:** the head decides the plan | the cluster's highest-ranked group member | Go along · Push back |
   | **Show off:** A shows their strength | high status drive | Admire A |
   | **Invite you:** A invites you to join their group | a member, when the group's score for you passes a threshold (see Rank) | Accept · Decline |
   | **Snub you:** A turns away from you | someone who dislikes you | Shrug it off · Call it out |
   | **Attack you:** A mocks you | low niceness, high status drive, more likely when A outranks you | Laugh it off · Hit back · Ignore it |
   | **Back you up:** when you're attacked, a witness who likes you may stand up for you | high niceness, likes you | (no move; their liking for the attacker drops) |
   | **Quiet round:** nothing happens | — | only the moves that are always there |

2. **You make one move.** You can always make these moves, in addition to the ones the event opens up:
   - **Chat with A** (1 energy): a small rise in liking, and a chance to reveal one of A's traits.
   - **Ask about A** (1): reveals one trait for sure, with a smaller rise in liking.
   - **Compliment A** (1): a bigger rise if it matches A's strength, and a small drop if it misses.
   - **Tease A** (1): an attack by you, with the attack rules below.
   - **Bid for head** of a group (0): only when its head is in the cluster (see Rank).
   - **Start your own group** (0): only when the conditions in Factions hold.
   - **Leave.**

3. **Witnesses react.** Everyone else in the cluster updates by the witness rule.

**When you're attacked** (my call): **Laugh it off** (0) costs you nothing with the attacker, and witnesses
think a little more of you. **Hit back** (1) is an attack by you on the attacker, under the attack
rules. **Ignore it** (0) loses a little liking from witnesses. Nobody's liking for *you* is
special-cased: the witness rule reads each witness's liking of you, like anyone else's.

**What you can see of ♥** (my call): someone's ♥ for you shows as "?" until you've been in a cluster with
them. After that it shows as an exact number, and it stays up to date, including changes you didn't
cause or see. Changes you witnessed show their cause right away. Changes that happened out of sight
(the drift down the ranks, the delayed cost of attacking, things heard secondhand) show as a small
arrow on the graph, and the end-of-week summary explains the biggest ones.

**Starting numbers** (the builder tunes them; the bots check the lessons):

| Move | Effect on the target's liking for you | Notes |
|---|---|---|
| Chat | +3 × (1 + common ground) / 2, ×1.5 if they have a conversation starter to chat about | 40% chance to reveal a trait |
| Compliment, matching strength | +8 | −2 if it doesn't match |
| Help (2 energy) | +12 | +18 if it's their strength area |
| Admire | +4 to the person showing off | |
| Back up B (2 energy) | B +20, attacker −15 | the strongest single bond move (lesson 3) |
| Laugh along | B −10; the attacker doesn't warm to you either | an attack by you on B, under the attack rules. Any gain with the attacker could feed rank when the attacker is a head, so there is none |
| Go along with the head | head +5 | lower ranks see you as a follower: none of them gain |
| Push back on the head | head −8 | others +3 each, if they like the head less than they like you |
| Pitch in (2 energy) | +6 from each group member present, +3 from each one absent; ×1.5 if the need matches your strength | lesson 6: helping, at the level of the group |
| Tease A | A −15 | see the attack rules |

### The witness rule (lesson 2)

When X is friendly to Y in front of witness W, W's liking of X moves by `k × L[W][Y] / 100` (k ≈ 4):
being kind to someone W likes raises W's view of you, and being kind to someone W dislikes lowers it.
When X attacks Y, witnesses who like Y lower their liking of X by `k × L[W][Y] / 100`. Witnesses who
dislike Y gain **nothing** (they notice, but don't warm to you), and every witness with niceness above 0
loses a further 2.

### Attack rules (lesson 4)

- **What an attack gains:** +1 Noticed per witness, and nothing else.
- **What it costs, right away:** the target's liking, plus the witness rule above. It never gains liking
  from anyone, so it can never pay in the short term.
- **What it costs, later:** each attack adds to the attacker's hidden **meanness** (it decays by 1 a week).
  Every night, everyone with niceness above 0 who has *seen or heard of* the attacks lowers their liking
  of the attacker in proportion to meanness. People hear about an attack when a witness is in a cluster
  with them on a later day.
- **The target's friends** (anyone with liking for the target above 40) lose 10 liking for the attacker
  when they hear.
- **Leaders who rule by fear are fragile.** The people in the game who attack a lot can still become
  head, but their members like them less. So bids and splits against them succeed more often. Research
  shows followers band together against bossy leaders (Boehm 1993), and leaders like that work to stop
  those alliances forming (Case & Maner 2014).
- **Hitting back** is an attack like any other. **Laughing it off** is always the best answer for
  standing (my call).

## Opinions drift down the ranks (lesson 1)

Every night, for every group and every member M, M's liking of each person P moves a fraction of the
way (about 10%) toward the average liking of P among the members ranked above M, with higher ranks
weighted more. People in two groups drift toward both groups.

## Rank

- **A person's score in a group** is the sum, over the group's other members, of `weight(rank) ×
  L[member][person]`, with higher ranks weighted more.
- **Ranks below the head** are re-sorted by score every night.
- **The head** keeps the top spot until someone successfully bids. The game shows a member who scores
  higher than the head as a **rival** (a marker on the graph).
- **Joining:** you join a group when one of its members invites you, which happens once the group's
  score for you passes a threshold. You start at the bottom.
- **Bid for head** (lesson 5): when you're a member and the head is in your cluster, you can bid.
  - **If your score beats the head's,** you become head, and the old head drops to rank 2 and dislikes
    you (−30).
  - **If it doesn't,** every member loses 15 liking for you, and the head gains 10 liking from members.
  - The people in the game bid by the same rule, weighted by status drive.

## Factions

You can **start your own group** when you're a member of a group, and **at least 3 of its members**
(my call) like you more than they like its head. Everyone who meets that test leaves with you. You become
head of the new group, which gets a name (you type it) and a colour. The old head's liking for you drops
by 40, and anyone who stayed drops by 10. The people in the game can split groups the same way, rarely.

**Keeping groups readable** (my call):
- **At most 7 groups.** At the cap, nobody can split off a new one.
- **A group with fewer than 3 members dissolves.** Its members keep their other memberships.
- **If a head leaves a group, rank 2 becomes head.**
- **Colours** come from a fixed palette of 8.

## The views

- **What you know (the map):** always on screen, beside the Now view and the Visit view. It holds only
  what you've learned, so it starts almost empty and fills in as you play.
  - **Someone appears once you've seen them** in a cluster on the Now view. At first you know only
    their name: they're a grey dot around the edge.
  - **Groups and ranks show once you've met them** (been in a cluster with them), or once you join a
    group (you then know everyone in it). Their dot then takes the group's colour (with a dot inside for
    a second group) and moves to that group, and **size** shows their rank. A ring shows how much they
    like you (♥).
  - **Lines between people** are friendships you've seen in clusters, thicker for stronger ones.
    Heads have a crown, and rivals have a marker.
  - **Clicking someone** shows what you know about them: their traits as revealed so far (unrevealed
    ones show "?"), their groups and ranks, and, once you've met them, how their feelings about you
    have changed.
- **Now view:** the clusters you can join this period. Before you've met someone you see only their
  name, with ♥ "?" and no groups or ranks. A cluster is called "Drama crowd" only once you know at least
  half of its people are in Drama; otherwise it's just "3 people".
- **Visit view:** the round-by-round screen sketched above. Every change in liking shows next to its
  cause, for example "Theo ♥ +20 (you backed him up)" and "Jordan ♥ −15".

## End of week and semester

- **End of week:** a short summary. It shows the 3–5 biggest changes in how people feel about you,
  each with its cause. It also shows takeovers and splits that happened anywhere, and at most one
  **lesson unlocked**: the first time one of the seven lessons clearly mattered to you, in a sentence that
  explains what just happened ("Maya is Drama's head. Since she started liking you, the rest of Drama
  have warmed to you too.").
- **End of semester:** the groups you lead, your best rank in each group, your close friends (♥ ≥ 60),
  and your enemies (♥ ≤ −40). There's no single score that counts as winning.

## How it fits the code

- **A new folder, `src/variants/circles/`**, following `src/variants/README.md`:
  - `world/`: the model and the rules, with no browser code.
  - `play/`: screens and saves.
  - `headless/`: bots.
  - Its own `style.css`.
- **List it in `src/variants/index.ts`** as "Circles".
- **The 3D scene isn't used** (my call): the variant covers the screen with its 2D views.
- **The graph is drawn in SVG** with a simple force layout written for this variant, not a library
  (my call, since there are only 40 nodes).
- **Saves** go under `circles:` keys, at the start of each day, like Fog.

## Testing

**How the bots compare players** (my call): with no single winning score in the game, the bots use a
**standing** measure. It's each group's rank as a fraction (top = 1, bottom = 0), summed over your
groups, plus 1 per group you lead, plus friends (♥ ≥ 60) minus enemies (♥ ≤ −40), divided by 10. Lesson
4 is checked on standing at the end of every week. Lesson 3 is checked on single moves, not on
standing.

- **Unit tests** for each rule: the witness rule, the drift down the ranks, rank sorting, bids, splits,
  and the delayed cost of attacking.
- **Headless bots** (`pnpm play-bots --variant circles`). These players should compare over several
  seeds as follows:
  - **Top-down beats bottom-up** (lesson 1). Befriending high-ranked people first reaches a higher rank
    by the end than befriending the lowest-ranked first.
  - **Kind in public beats kind in private** (lesson 2). The same moves made in bigger clusters do
    better.
  - **Backing someone up gives the biggest jump in one person's liking** (lesson 3), and creates
    the most enemies per move.
  - **Anti-social play never pays** (lesson 4, and the firm rule above). This is checked at the end of *every
    week*, not just at the end. Take each bot, and the same bot with put-downs and laughing along added.
    The version with them added must never be ahead on standing.
  - **Pitching in raises a whole group's view of you** (lesson 6). A bot that pitches in reaches a
    higher rank in its main group than one that spends the same energy on single people.
  - **Early bids fail** (lesson 5): a bot that bids for head as soon as it's allowed ends worse than one
    that waits.
  - **Explore, then exploit, beats only exploiting** (lesson 7). A bot that asks about people in week 1
    beats one that never does.
  - **No single move repeated wins.**
- **An end-to-end browser check** like `e2e/variants-check.mjs`: start Circles, play a day, open the
  graph.

## When a lesson is unlocked

A lesson is unlocked, at most one a week, the first time it shows up in your own week (my call):

1. **Top-down:** someone's ♥ for you rose by 10 or more overnight from the drift down the ranks.
2. **Being seen:** a friendly move you made raised the ♥ of 2 or more witnesses.
3. **Backing someone up:** you backed someone up.
4. **Noticed, not liked:** your Noticed count first went up while your ♥ from the witnesses went
   down. Or you saw a head who rules by fear get overthrown.
5. **Failed takeover:** your bid for head failed.
6. **Giving to the group:** pitching in raised the ♥ of 3 or more group members.
7. **Explore first:** a compliment or help that matched the person's strength landed after you had
   asked about them.

## If the rules can't produce a lesson

If tuning the numbers can't make a lesson hold, the builder may change a rule, the smallest change
that works. Each such change is recorded in this document and reported back.

## Left to the builder

All the numbers above. Group names and colours. The exact formula for picking an event. The force-layout
details. How the weekly summary chooses its highlights. How the people in the game choose clusters and
moves (simple trait-weighted choices are fine).
