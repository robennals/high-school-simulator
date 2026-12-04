# Crowds

**Status: built in the scene prototype (`pnpm scenes`).** Part of
[scenes on a moving board](scenes.md); uses the
[pecking order](status-hierarchy.md).

**Summary.** Students belong to groups: **lunch crowds** and a **team or
club**. Each crowd has a core of regulars and **floaters** who sit with it
some days; many students are core in one crowd and float in another, and
which table they pick depends on who's there and where there's a chair. Each
group has a leader and a pecking order, backs its own against outsiders, and
lends its reputation to its members. Leaders keep power by deciding who's in
and expecting loyalty; they lose it to a coalition that beats them in front of
the group, to a merge, or to members who leave — sometimes to start a new
crowd with friends from several cliques. That makes a real strategic choice:
invest in your core crowd, or build friendships across crowds that may pay
off later.

## The rules

1. **Your crowds.** A crowd's **core** is the people whose usual table it is
   (the one they sat at most in the last 10 school days, if at least 3 people
   share it). You're also part of any other crowd you sat with on at least 2
   of those days. A crowd is its people, not its table: if it moves, it's the
   same crowd. Your **team** is everyone in your activity.
2. **How strongly you belong** to each group: **core** if 2+ of your Friends
   are in it, **regular** if 2+ people in it like you (Friendly or closer),
   otherwise **on the edge**.
3. **Leaders.** A group's leader is the member it gave way to most when it
   formed. They stay leader until someone **beats them in a contest in front
   of the group, when the group already gives way to that person at least as
   much**, or they leave. If two crowds merge, the leader the merged crowd
   gives way to more keeps it.
4. **The leader decides who sits there.** If a crowd's leader dislikes you
   (Cool or worse), there's no room for you — unless it's one of your crowds.
5. **Groups stick together.** In a contest, a watcher's Friends come first;
   then anyone who shares a group (any crowd, or a team) with one side and not
   the other backs them; otherwise it's who they like and give way to more.
6. **Your group's reputation rubs off on you.** Each Sunday, an outsider's
   Deference to you moves 1 toward their Deference to the leader of your
   strongest group.
7. **Starting your own crowd.** If at least 2 of your Friends — from any
   crowds — aren't even Friendly with their own crowd's leader (or have no
   crowd), you can start a table with them. It's a new crowd, which you lead;
   each of their old leaders (and yours) likes the one who left 2 less.
8. **Loyalty.** From week 2, each Sunday: if you sat with your main crowd
   fewer than 3 of the 5 school days, its leader likes you 1 less.

Numbers are in `CROWD` (`src/scenes/crowds.ts`).

## The trade-off: loyalty or new friends

Every lunch you choose a table, and the rules make that a real strategic
choice:

- **Investing in your core crowd** keeps its leader on your side (rule 8),
  keeps your Friendships there from fading, earns you its backing in
  contests (rule 5), and is the only way to rise inside it — eventually to
  take it over (rule 3).
- **Sitting with other crowds** builds friendships elsewhere. They cost you
  loyalty now, but each one is someone who backs you in contests, and
  enough of them, from crowds where they're not close to the leader, let you
  start a crowd of your own (rule 7) — often from several cliques at once.
- **The middle path** — a main crowd most days and another some days — is
  what about a third of students do, and the rules let it work: being part
  of two crowds means two groups that back you.
- **Chemistry makes exploring worth it** (below): you can't tell who you'd
  really click with until you've spent a few days with them.

## Chemistry: explore or exploit

More on discovering people, including what they're good at and whether to
trust them: [knowing.md](knowing.md).

How well two people would get on is mostly hidden at first. Each pair has a
fixed, mutual **chemistry** from −3 to +3 (`src/scenes/chemistry.ts`):

- **Shared interests:** +1 each, up to +2.
- **Opinions:** +1 if they agree on more things they feel strongly about than
  they disagree on (by 2 or more), −1 the other way.
- **An unpredictable click:** −2 to +2.

What it does:

- **It sets the pace.** Each day together you get closer on a 6 − chemistry
  or more on a d6: quick with someone you click with, never with someone you
  don't.
- **Friends need some chemistry.** Real moments (both opening up) only happen
  with chemistry 0 or more, and more often the higher it is. You can get
  Friendly with anyone, but not real friends.

**You find it out by spending time together:** unknown (?) at first; after a
day together, a guess that can be off by one (✦✦?); after three days, for
sure, with a line when it's notable ("you really get on: you're both into
anime"). ✦✦✦ really click, ✦✦ click, ✦ some, · nothing much, ⊘ don't click.

This is what makes friendships across crowds worth exploring: the stranger at
the next table might be someone you'd really click with, and the only way to
know is to spend lunches finding out — lunches that don't go to your crowd.

Results (no player, 16 weeks): friend pairs share an interest 46–49% of the
time, against 33–34% for any two students, the homophily research finds; 4.3–4.5
friends per student.

## Why these rules

- **Crowds as lunch tables.** Where you sit is the most visible sign of who
  you belong with, and it's something the player chooses every day.
- **Leaders keep power through inclusion.** In preteen cliques, leaders hold
  power by deciding who's in and who's close to them; members compete for
  that closeness, and the leader can turn the group on someone (Adler & Adler
  1995). Rule 3 and the *Don't save a seat* scene.
- **Leaders fall to coalitions, not lone challengers.** In primate groups and
  in cliques, a rival wins by winning over the others first (de Waal 1982;
  Adler & Adler 1995). Rule 2 requires the crowd's backing before a win
  counts; groups also pull down overbearing leaders by withdrawing support
  (Boehm 1993), which is the fear cascade.
- **Most change is splitting.** Teen cliques reshuffle often (Cairns et al.
  1995), more often by members drifting or leaving together than by a
  takeover. Rule 6.
- **Crowd reputation.** Teens are placed in crowds ("the populars", "the
  jocks") whose standing attaches to members (Brown 1990). Rule 5.
- **Aggression drops off at the top** (Faris & Felmlee 2011): off-screen
  leaders don't pick fights inside their own crowd, and members only take on
  their leader with most of the crowd behind them.

## How the other students play it

Off-screen (`src/scenes/offscreen.ts`, numbers in `OFFSCREEN`):

- **Lunch:** people go back to their crowd's table if there's room, sit where
  their crowd's leader sits, go where their Friends are, or else where they
  like the people most.
- **Practice,** Monday to Thursday: each team practices in small groups, with
  the same dice as a lunch table. Friendships made at practice pull people
  between crowds, which is how crowds change over time.
- **Contests:** status-hungry students challenge rivals near their rank.
  Leaders don't pick fights inside their own crowd. Members take on their own
  leader only rarely (a quarter as often, and only the very status-hungry),
  and only with most of the crowd behind them.
- **Splits:** each Sunday, a status-hungry student with enough backers may
  split off (5% per point of drive).

## Results with no player (16 weeks, seeds 1 / 2 / 3)

| Measure | Result |
| --- | --- |
| Crowds | 23–27, sizes 3–11 (most 7–9) |
| Students who sit with 2+ crowds | 28% / 37% / 34% |
| Students in two kinds of group (a crowd and a team, or two crowds) | 56–62% |
| Leaders still leading the next week | 95–96% |
| Week-4 crowd leaders still leading at the end | 16/28, 21/27, 21/27 |
| New crowds started / from several cliques | 4 / 2, 4 / 3, 2 / 1 |
| Takeovers (crowds and teams) | 9 / 12 / 13 |
| Week-4 crowd-mates still crowd-mates at the end | 80% / 85% / 88% |
| Friends per student | 4.8–4.9 |

Getting there took several fixes, each a rule a player can understand:

- **A crowd is its people.** Keying crowds to tables made them lose their
  leader whenever they moved.
- **Leadership is held like a title,** so a day away doesn't cost it.
- **Crowds sit where their leader sits.**
- **A takeover needs the group behind you,** and leaders don't fight their
  own crowd.
- **Starting a crowd needs friends** who aren't close to their own leader.
- **Team friendships make crowds fluid,** and the table habit sets how
  fluid: at 4.5 only 24–39% of crowd-mates stayed together; at 6 it's 81–91%.
- **Your main crowd pulls harder than the others** (habit 6 against 3), and 2
  days in 10 makes you part of another crowd. Equal pulls made 51–65% float
  and crowds dissolve; 3 days in 10 left only 2–9% floating.

**Known gaps:**

- **No loners.** Everyone ends up in a crowd; real schools have some
  isolated students.
- **Week 1 is unsettled.** Crowds form by merging in the first week; merges
  aren't reported as news until week 2.
- **Only two kinds of group.** No friend groups outside lunch and teams
  (neighbors, online friends, a class you share).

## In the game

- The status line lists your groups with how strongly you belong and your
  place: "Riya's crowd (core, outranking 2 of 7) + boys soccer (on the
  edge)".
- Each Sunday, **crowd news** (takeovers, merges, new crowds), and a note if
  your main crowd's leader noticed you drifting.
- At lunch, **Start your own table with …** appears when at least 2 friends
  would come; the map lists who would.
- At lunch, tables are named by crowd ("Ethan's crowd", "your crowd"); a
  crowd whose leader is cool to you shows "no room for you". You can always
  pull up a chair otherwise.
- The School Map (`m`) lists every crowd with its leader (★), members' places
  and how they stand with you, anyone with no crowd, and every team with its
  leader and your strength in it.
- Three crowd scenes: **Friday plans** (the leader decides; go along, argue
  in front of the crowd, or quietly line people up first), **Don't save a
  seat** (the leader freezes someone out), and **By the windows** (two
  friends who are fed up with the leader want to split off).
- Off-screen dice at your table (getting closer, showing your skills) apply
  to you too; contests and put-downs reach you only as scenes, where you
  choose.

## Open questions

1. **More fluid crowds and some loners?** Loosen the table habit a little,
   and let reserved students with no Friend at the table eat alone more.
2. **Crowd identity.** Crowds don't yet have a type (sporty, arty, the
   populars) or shared norms; adding both would let clothes and interests
   matter when choosing where to sit.
3. **More crowd scenes:** asking to join a crowd, being someone's
   right-hand, a crowd turning on its leader after a cascade.
