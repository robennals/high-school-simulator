# The pecking order

**Status: built in the headless card simulator (`pnpm cards`); the playable
game doesn't use it yet.** Extends the [card rules](card-rules-spec.md) and
replaces their Standing rule (§3, decision 90).

**Summary.** Status is a **pecking order**, not a bigger version of
friendship. Each person gives way to each other person by a public, one-way
amount, **Deference**. You **outrank** someone when they give way to you more
than you give way to them, and your **rank** is how many people you outrank.
**You win by being top of the ladder.** Deference is won two ways, as in
real schools: **dominance**, by winning **challenges** in front of people,
and **prestige**, because each Sunday Deference drifts toward private
Respect. Friends, grades and wellbeing don't add rank directly, but each one
helps you climb (see [how they help](#how-friends-grades-and-wellbeing-help-you-climb)).
In v1 there's no fog: the School Map shows everything.

## What the research says

Cited from memory; worth checking before anything is quoted in game text.

- **Being popular and being liked are different.** By early adolescence,
  "who's popular?" and "who do you like?" pick out overlapping but
  different kids. The overlap shrinks through middle and high school, and
  popular-but-disliked kids are common (Parkhurst & Hopmeyer 1998; Cillessen
  & Mayeux 2004). Around ages 12–15, kids rank popularity above friendship
  and above following rules (LaFontana & Cillessen 2010).
- **Status means people give way to you, and it runs pair by pair.** Human
  groups form rough ladders fast: in adolescent summer-camp cabins a stable,
  mostly linear order formed within days, through ridicule, commands,
  interrupting and who got their way (Savin-Williams 1979). Ladders come
  from many small contests between pairs plus bystanders watching them. Each
  member's strength alone doesn't predict them (Chase et al. 2002).
- **Two routes: dominance and prestige.** *Dominance* is deference given
  because someone can impose costs. *Prestige* is deference given freely to
  someone with skill or knowledge you value (Henrich & Gil-White 2001). Both
  work: in groups, both predict who gets influence and is seen as high-status
  (Cheng, Tracy et al. 2013). More generally, people give status to whoever
  can confer benefits or impose costs on them (Durkee, Lukaszewski & Buss
  2020).
- **The kids at the top usually use both.** Kids who mix prosocial and
  coercive strategies ("bistrategic controllers") control the most resources
  and are seen as most popular, while still being fairly well liked (Hawley
  1999; Hawley 2003).
- **Fights happen near your own rank.** Aggression rises with network
  centrality up to the very top, then drops: the top kids no longer need it
  (Faris & Felmlee 2011). Targets are mostly rivals of similar status, often
  friends or friends-of-friends, rather than the weakest kids (Faris &
  Felmlee 2014). The current simulation already reproduces the first part.
- **Bullying an out-group can pay with your own group.** Bullying is a group
  process: assistants and reinforcers join in or laugh, and their approval is
  part of the reward (Salmivalli et al. 1996). Children's aggression toward
  out-group members rises when their group's norms endorse it (Nesdale et al.
  2005; Duffy & Nesdale 2009). Bullying is tied to popularity more strongly in
  classrooms where popular kids bully (Dijkstra, Lindenberg & Veenstra 2008).
  Joint aggression toward an outsider can raise a group's cohesion and the
  bully's standing in it (Juvonen & Galván 2008).
- **Winning makes you likelier to win.** A win raises the odds of winning
  the next contest, and a loss lowers them; watching a contest changes how
  bystanders treat both sides (winner, loser and bystander effects;
  Dugatkin 1997). Animal researchers model this with Elo ratings (Neumann
  et al. 2011).
- **Confidence and visibility count.** People who speak first and most are
  seen as leaders, whether or not they know more (Anderson & Kilduff 2009).
  Status attaches to visible kids, and to the people they're seen with.
- **High-rank kids set the norms.** In a field experiment in 56 schools,
  anti-conflict campaigns led by well-connected students ("social
  referents") cut conflict much more than ones led by other students
  (Paluck, Shepherd & Aronow 2016).
- **Chasing status costs later.** Early-teen popularity-seeking through
  pseudo-mature behaviour predicted worse friendships and more problems in
  young adulthood (Allen et al. 2005, 2014). Dominance-backed positions are
  also less stable than prestige-backed ones.

## The rules

### The pieces

| Piece | What it is |
| --- | --- |
| **Bond** | Unchanged: mutual liking, −5…15. |
| **Respect** | Unchanged in range (0–5, one-way), but now only *private* admiration. Put-downs no longer raise it. |
| **Deference** (new) | One-way, 0–5, **public**: how much this person gives way to that one (the floor, laughing at their jokes, moving seats). Starts at 2 between everyone. |
| **Outranks** | A outranks B when B's Deference to A is at least 1 more than A's to B. |
| **Rank** | How many people you outrank, worked out each Sunday. Standing (⭐ 1–5) is now your fifth of the ladder by rank, so every rule that read Standing still works. |

Because everyone starts level, your rank depends on how many people know you
as well as how you've done against them. Being visible is part of being
popular.

### Challenges (dominance)

A **challenge** sets your standing against someone else's in front of
people. There are two kinds:

- **Mild:** a tease that isn't affectionate (Bond below 4), or disagreeing
  with the opinion being talked about. These cost only Bond with the target.
- **Rude:** a put-down. It also costs Bond with each bystander who likes the
  victim (Friendly or closer). Bystanders who don't particularly like the
  victim don't mind, so putting down an out-group kid in front of your own
  group is cheap. The bully's own Friends like them more.

The target answers with the next thing they say, or doesn't:

| Answer | Cost | Effect |
| --- | --- | --- |
| **Take it** (anything else is said next, or the conversation ends) | — | The challenger wins (below). But a challenge from someone you outrank by 2+ is **beneath notice**: ignoring it costs nothing. |
| **Laugh it off** | 0⚡ | Works on your Humor in 6: nothing changes. Otherwise the challenger wins. |
| **Fire back** | 2⚡ | The room decides: 3 in 6, +1 with Humor 4+, +1 per watcher on your side, −1 per watcher on theirs. Their Friends are on their side. Anyone else adds up how much more they like you *and give way to you* than to them. A watcher who outranks you both counts double. **Win:** you win (below), they lose 1⚡, and the cascade hits them. **Lose:** they win, and you lose 1⚡ more. |
| **Stand up to them** (put-downs) | 2⚡ | As in the card spec, now also moving Deference: it works, each watcher's Deference to you +1 and the cascade hits the bully (−1 from anyone it doesn't); it fails, each watcher's Deference to you −1. |

**What winning does:** the winner moves up a step and the loser down a step,
between the two of them and in the eyes of each watcher (Deference +1 to the
winner, −1 to the loser). The order changes when someone keeps winning in
front of the same people.

- **Punching down proves nothing.** Winning a challenge you made against
  someone you already outrank gains nothing. Losing a challenge you made
  always costs you.
- **A put-down** still always lands. Watchers who aren't the victim's Friends
  give the bully 2 more Deference at once (fear, not Respect), unless the
  bully already outranks the victim.

Together these concentrate fights near your own rank. Someone far above you
can ignore you, and someone far below isn't worth beating.

### Prestige, and why dominance is fragile

- **Respect pulls Deference.** Each Sunday every Deference moves 1 toward the
  same person's Respect. Prestige lasts; fear-backed Deference wears away
  unless it's won again; talent nobody gives way to yet catches up.
- **The cascade.** When someone loses a fire-back or is stood up to, each
  watcher whose Deference to them is 2+ above their Respect drops straight to
  their Respect. Hearing (and believing) a true story of their meanness does
  the same.
- **Respect itself** still comes from what you're good at: jokes that land,
  talking about a shared hobby, bragging to people who value the skill,
  offering help, and standing up to bullies.

### Being seen with people (association)

When an invite to hang out is accepted, or two people get together, each
watcher who gave way to the higher one more than 1 more than to the other
gives way to the other 1 more.

### What rank gets you

- **The floor:** between two people who want to speak equally, the one the
  table gives more Deference speaks.
- **Invites:** someone whose Deference to you is 4+ says yes from Bond 2,
  not 4.
- **Norms:** in the Sunday opinion drift, your highest-ranked Friend counts
  double.
- **Seats, compliments, trying too hard:** these use Standing, which now
  comes from rank.

## How friends, grades and wellbeing help you climb

None of the three adds rank directly. Each one feeds a rule that does:

- **Friends win the room.** In fire back and stand up, watchers side with
  whoever they like more, and a bully's Friends are on the bully's side. A
  table full of your friends makes your challenges likely to win and other
  people's challenges against you likely to fail. Friends also don't give a
  bully Deference for putting you down.
- **Grades make you useful.** Grades of 8+ (out of 10) give you an **Offer
  help (schoolwork)** card for anyone 3+ grade steps below you. Helping
  gives Bond and Respect, and Respect pulls Deference.
- **Wellbeing gives you energy.** With 2+ Friends you wake with 1 more ⚡.
  Energy pays for fire backs and stand-ups. A drained student can only take
  it.

**Other ways friendship and rank could combine (not chosen):**

- *Friends add rank directly* (the old rule: 10 per Friend). Rejected:
  research finds being liked and being popular are different, and it made
  popularity a bigger version of friendship.
- *High Bond means you never outrank each other* (friends as equals).
  Plausible for close friends, but within real friend groups there's still an
  order. Could be added later.
- *Friends of high-ranked people get reflected rank.* Partly in, through
  association on invites and couples.

## The School Map

A screen you can open any time, like the map in a strategy game. Not built
yet.

- **Layout:** everyone is a dot. Height is rank, so the top of the screen is
  the top of the ladder. Groups sit together across the screen. Lines are
  Bonds (thicker = closer).
- **Hover a dot:** who gives way to whom, and each person's foundation
  (Deference backed by Respect, or above it: fear).
- **You're highlighted**, with the people just above you (who you could
  challenge) and just below (who might challenge you).
- **No fog in v1.** Every Bond, Respect and Deference is visible, so you can
  see how the game works. Fog can come later: other people's Bonds as
  last-seen readings, then the respect-or-fear split hidden.

## The simulator: everyone plays

All 200 students play by the same printed cards and rules, each with a
hidden random personality and a policy that weighs each card's printed
effects (§9 of the card spec). The policy knows the printed rules: when it
weighs a challenge, it expects the target to take it half the time and fire
back the other half at the printed odds. That makes punching up a gamble and
punching down worthless. The player is the same kind of student. The only
difference is that a person picks the cards.

### Results (`pnpm cards --seeds 3 --detail`, 16 weeks)

| Measure | Main (before) | Pecking order |
| --- | --- | --- |
| Research targets passing | 13 of 18 | 13 of 22 |
| Top student outranks | — | 92–96% of the grade |
| Median student outranks | — | 63–71 people |
| Rank vs being liked (Friendly+) | — | r 0.22–0.43 (target 0.2–0.6: passes) |
| Rank vs being respected | — | r 0.86–0.91 |
| Standing vs friends (Bond 8+) | r 0.55–0.62 | r 0.03–0.20 (target 0.15–0.6: fails at 0.12) |
| Fear-backed vs respect-backed top students, rank change week 6 → end | — | fear-backed lose 8–18 more people (passes) |
| Challenge rank gap vs random pair | — | 0.79–0.81 (target < 0.9: passes) |
| Challenges per 100 student-days | — | 4.6–6.1 |
| Answers: took / laughed off / fired back / stood up | — | about 45% / 43% / 9% / 1% |
| Fire backs won | — | 31–39% |
| Put-downs per seed | 34 / 33 / 66 | 7 / 8 / 13 |
| Teases per seed | 1,393–1,743 | 2,533–3,118 |

**What works:**

- **There's a real ladder**, and it moves a step at a time as people win and
  lose challenges in front of others.
- **Being liked and being popular come apart** about as much as research
  says.
- **Fear-backed status is fragile**, and dominance wins wear off within weeks.
- **Fights happen near your own rank.**
- **Friendship results are still in range:** friends per student 3.42, group
  sizes, and friendships that last from week 4 (54%).

**What doesn't work yet:**

- **Put-downs are rare** (7–13 a seed; 3–7% of students put down, against a
  target of 5%+). Punching down earns nothing, so a put-down only pays
  against a near rival, and the policy finds that rarely worth it. The
  bullying targets have too few cases to mean much.
- **Close friendship barely predicts rank** (r 0.12; target 0.15+).
- **Status stability** is 0.40 (target 0.5–0.9; main was 0.47).
- **The transcripts don't yet read as status contests.** See
  [known gaps](#known-gaps-against-real-life).

**Not built from the proposal:** one-upping a brag and talking over someone
as challenges; Leave them out as a card; association from sitting at
someone's lunch table; stories of a challenge won raising rank with people
who weren't there; the School Map.

## Known gaps against real life

**In the transcripts:**

- **Challenges come from nowhere.** A tease or put-down lands on someone who
  just accepted help or said something friendly. Real status challenges have
  a trigger: someone bragging, taking the floor, disagreeing, or getting the
  attention.
- **The room's verdict is invisible.** Who laughed, who said "ooh", who looked
  away is the heart of a status contest, and the script doesn't show it. A
  fire back just ends, and the next line changes the subject.
- **Characters aren't consistent.** The same student offers help, then teases
  the person they helped, then puts them down.
- **Lines don't fit:** "Do you ever stop talking?" aimed at someone who said
  two words, or a lead and an answer stacked into "Whatever. Wow, you got me."

**What high status gets you (game vs research):**

| Research finds high status brings | In the game |
| --- | --- |
| Attention: people watch, listen to and approach you (Chance's attention structure) | Partly: you win ties for the floor. People don't seek you out more. |
| Influence over norms and opinions (Paluck et al. 2016) | Partly: your opinions count double with your Friends. |
| Access: invitations, parties, the best tables | Partly: invites accepted sooner. Not parties or tables. |
| Dating desirability | Not modeled: Ask out depends only on Bond. |
| Winning disputes, and protection from being picked on | Yes: the room sides with whoever it gives way to, and challenges from far below are beneath notice. |
| The benefit of the doubt: ambiguous acts read kindly (halo) | Not modeled. |
| Wellbeing: local status predicts it (Anderson et al. 2012) | Not modeled: only Friends give energy. |
| Costs: rivals target you; popularity costs some liking | Yes: near-rank rivals challenge you, and dominance costs Bond. |

**Missing from the social model:**

- **Groups as status units.** Crowds and cliques (the populars, the jocks)
  carry status of their own, and joining or leaving one changes yours at
  once. Our groups exist but have no standing.
- **Exclusion as a status tool.** Gatekeeping who sits where and who is
  invited is the main way high-status teens use power. It's only a seating
  rule (Leave them out isn't a card).
- **Allies who aren't there.** Coalitions, and friends backing you later, by
  word of mouth.
- **Reputation labels** (funny, fake, mean) from the earlier design.
- **Online life:** group chats, screenshots, likes. A large part of real
  teen status.
- **Romance and status:** who dates whom moves both people's standing.
- **Jealousy and friend-stealing,** a common cause of friendship breakups.
- **Reading people.** With no fog, the player sees everyone's feelings. In
  real life, reading them is a central skill.

## Decisions

Made (Rob):

1. **Top of the ladder is how you win.** Friends, grades and wellbeing help
   you get there rather than being separate goals.
2. **Pairwise Deference**, not a single Elo-style rating. Status in one
   group needn't carry to another.
3. **Friendship doesn't set rank directly.** It decides challenges, because
   friends who are present side with you.
4. **No fog in v1.**
5. **Simulator first**, with all students playing by the same rules as the
   player.
6. **Dominance helps short term, not long term.** The weekly pull toward
   Respect stays.
7. **Mild challenges can win; rude ones cost you bystanders' liking.**
8. **Punching down proves nothing,** so bullying of low-ranked students mostly
   comes from other low-ranked students.

Also made (Rob):

9. **Out-group victims:** bystanders who don't particularly like the victim
   (below Friendly) don't hold a put-down against the bully.
10. **No swapping places:** a win moves the winner up a step and the loser
    down a step, in the eyes of everyone watching.

Open:

1. **Should bullying be common enough for the player to meet?** The design
   target says 5%+ of students get put down in a semester; the rules now give
   1–5%. Options:
   - **Lean on out-groups:** more students dislike another group (Bond below
     0), so put-downs in front of your own group are cheap. This matches the
     research on group norms.
   - **More tempted students:** a few more status-hungry, edgy kids.
   - **Lower the target.**

   Recommended: out-groups.
2. **Should a far-above target ever bother to answer?** Right now ignoring a
   challenge from someone you outrank by 2+ costs nothing, which makes
   punching up pointless unless they fire back.

## References

- Allen, Porter, McFarland, Marsh & McElhaney (2005), *Child Development* —
  the "double-edged sword" of adolescent popularity. Allen, Schad, Oudekerk
  & Chango (2014), *Child Development* — "What ever happened to the 'cool'
  kids?"
- Anderson & Kilduff (2009), *JPSP* — why dominant personalities gain
  influence.
- Chase, Tovey, Spangler-Martin & Manfredonia (2002), *PNAS* — hierarchies
  from social dynamics, not individual traits.
- Cheng, Tracy, Foulsham, Kingstone & Henrich (2013), *JPSP* — dominance
  and prestige as two routes.
- Cillessen & Mayeux (2004), *Child Development* — aggression and perceived
  popularity.
- Dijkstra, Lindenberg & Veenstra (2008), *Journal of Abnormal Child
  Psychology* — bullying and popularity depend on classroom norms.
- Duffy & Nesdale (2009), *Merrill-Palmer Quarterly* — peer groups, social
  identity and bullying.
- Dugatkin (1997), *Behavioral Ecology* — winner and loser effects.
- Durkee, Lukaszewski & Buss (2020), *PNAS* — how people allocate status.
- Faris & Felmlee (2011), *American Sociological Review* — status struggles.
  Faris & Felmlee (2014), *ASR* — casualties of social combat.
- Hawley (1999), *Developmental Review*; Hawley (2003), *Merrill-Palmer
  Quarterly* — resource control and bistrategic controllers.
- Henrich & Gil-White (2001), *Evolution and Human Behavior* — prestige.
- LaFontana & Cillessen (2010), *Social Development* — the priority of
  status in adolescence.
- Juvonen & Galván (2008), in *Understanding Peer Influence in Children and
  Adolescents* — peer influence and bullying.
- Nesdale, Maass, Durkin & Griffiths (2005), *Child Development* — group
  norms and children's out-group attitudes.
- Neumann et al. (2011), *Animal Behaviour* — Elo ratings for dominance.
- Paluck, Shepherd & Aronow (2016), *PNAS* — social referents in 56 schools.
- Parkhurst & Hopmeyer (1998), *Journal of Early Adolescence* — popularity
  vs being liked.
- Salmivalli, Lagerspetz, Björkqvist, Österman & Kaukiainen (1996),
  *Aggressive Behavior* — bullying as a group process.
- Savin-Williams (1979), *Child Development* — dominance hierarchies in
  early adolescents.
