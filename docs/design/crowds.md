# Crowds

**Status: built in the scene prototype (`pnpm scenes`).** Part of
[scenes on a moving board](scenes.md); uses the
[pecking order](status-hierarchy.md).

**Summary.** A crowd is the group that usually sits together at lunch. Each
has a leader, a pecking order inside it, and a reputation that rubs off on its
members. Leaders keep power by deciding who's in and what the crowd does; they
lose it to a coalition that beats them in front of the crowd, or — more often —
to a faction that splits off. Six printed rules cover all of it, and the
other students follow them off-screen too.

## The rules

1. **Your crowd is the table you usually sit at:** the one you sat at most in
   the last 5 school days, if at least 3 people usually sit there.
2. **The leader** is the member the crowd gave way to most when it formed.
   They stay leader until someone **beats them in a contest in front of the
   crowd, when the crowd already gives way to that person at least as much**,
   or until they leave. Your place in the crowd is how many crowd-mates you
   outrank.
3. **The leader decides who sits there.** If a crowd's leader dislikes you
   (Cool or worse), there's no room for you. Members always have a seat.
4. **Crowds stick together.** In a contest, a watcher's Friends come first;
   then a crowd backs its own against outsiders; otherwise it's who they like
   and give way to more.
5. **Your crowd's reputation rubs off on you.** Each Sunday, an outsider's
   Deference to each crowd member moves 1 toward their Deference to that
   crowd's leader.
6. **Splitting off.** If at least 2 crowd-mates are your Friends and not
   even Friendly with the leader, you can take them to another table. That's
   a new crowd, which you lead; the old leader's Bond with each of you −2.

Numbers are in `CROWD` (`src/scenes/crowds.ts`).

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

Off-screen (`src/scenes/offscreen.ts`): leaders sit down first, at their
crowd's table; everyone else goes to their crowd's table if there's room, or
where their Friends are, or where they like the people most. Status-hungry
students challenge rivals near their rank, but take on their own crowd's
leader only rarely (a quarter as often, and only the very status-hungry) and
only with most of the crowd behind them. Each Sunday, a status-hungry student
with enough backers may split off (5% per point of drive).

## Results with no player (16 weeks, seeds 1 / 2 / 3)

| Measure | Result |
| --- | --- |
| Crowds | 26 / 26 / 28, sizes 3–10 (most 7–9) |
| Students in a crowd | 100% |
| Leaders still leading the next week | 99% |
| Week-4 leaders still leading at the end | 24/26, 25/26, 26/28 |
| Takeovers / splits in the semester | 2 / 1, 2 / 0, 1 / 2 |
| Week-4 crowd-mates still crowd-mates at the end | 89% / 97% / 93% |
| Friends per student | 4.9 / 5.0 / 4.7 |

Getting there took four fixes, each a rule a player can understand: leaders
anchor their crowd's table; a takeover needs the crowd behind you; leaders
don't fight their own crowd; splits need a faction that isn't close to the
leader. Without them, crowds either dissolved weekly or changed leaders
every few days.

**Known gaps:**

- **Probably too stable.** Research describes adolescent cliques as fairly
  fluid over a year; 89–97% of crowd-mates staying together for 12 weeks may
  be too high.
- **No loners.** Everyone ends up in a crowd; real schools have some isolated
  students.

## In the game

- The status line shows your crowd and your place in it: "in Riya's crowd,
  outranking 2 of the other 7".
- At lunch, tables are named by crowd ("Ethan's crowd", "your crowd"); a
  crowd whose leader is cool to you shows "no room for you". You can always
  pull up a chair otherwise.
- The School Map (`m`) lists every crowd with its leader (★), members' places
  and how they stand with you, and anyone with no crowd.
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
