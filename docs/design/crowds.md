# Crowds

**Status: built in the scene prototype (`pnpm scenes`).** Part of
[scenes on a moving board](scenes.md); uses the
[pecking order](status-hierarchy.md).

**Summary.** Students belong to groups: their **lunch crowd** (who they
usually sit with) and their **team or club** (their after-school activity).
Many belong to both, more strongly to one than the other. Each group has a
leader and a pecking order, backs its own against outsiders, and lends its
reputation to its members. Leaders keep power by deciding who's in and what
the group does; they lose it to a coalition that beats them in front of the
group, to a merge with a stronger crowd, or to a faction that splits off. The
other students follow the same rules off-screen.

## The rules

1. **Your groups.** Your **crowd** is the people you usually sit with at
   lunch (the table you sat at most in the last 5 school days, if at least 3
   people usually sit there). A crowd is its people, not its table: if it
   moves, it's the same crowd. Your **team** is everyone in your activity.
2. **How strongly you belong:** **core** if 2+ of your Friends are in the
   group, **regular** if 2+ people in it like you (Friendly or closer),
   otherwise **on the edge**.
3. **Leaders.** A group's leader is the member it gave way to most when it
   formed. They stay leader until someone **beats them in a contest in front
   of the group, when the group already gives way to that person at least as
   much**, or they leave. If two crowds merge, the leader the merged crowd
   gives way to more keeps it.
4. **The leader decides who sits there.** If a crowd's leader dislikes you
   (Cool or worse), there's no room for you. Members always have a seat.
5. **Groups stick together.** In a contest, a watcher's Friends come first;
   then anyone who shares a group (crowd or team) with one side and not the
   other backs them; otherwise it's who they like and give way to more.
6. **Your group's reputation rubs off on you.** Each Sunday, an outsider's
   Deference to you moves 1 toward their Deference to the leader of your
   strongest group.
7. **Splitting off.** If at least 2 crowd-mates are your Friends and not even
   Friendly with the leader, you can take them to another table. That's a new
   crowd, which you lead; the old leader's Bond with each of you −2.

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
| Crowds | 26–27, sizes 5–11 (most 7–9) |
| Students in a crowd / in a crowd and a team | 100% / 41–45% |
| Crowd strength | mostly core (155–195 of 200) |
| Team strength (team members) | core 43–55, regular 26–39 |
| Leaders still leading the next week | 94–97% |
| Week-4 crowd leaders still leading at the end | 21 of 26–28 |
| Takeovers (crowds and teams) / splits in the semester | 9–12 / 0–3 |
| Week-4 crowd-mates still crowd-mates at the end | 81–91% |
| Friends per student | 4.9–5.2 |

Getting there took several fixes, each a rule a player can understand:

- **A crowd is its people.** Keying crowds to tables made them lose their
  leader whenever they moved.
- **Leadership is held like a title,** so a day away doesn't cost it.
- **Crowds sit where their leader sits.**
- **A takeover needs the group behind you,** and leaders don't fight their
  own crowd.
- **Splits need a faction** that isn't close to the leader.
- **Team friendships make crowds fluid,** and the table habit sets how
  fluid: at 4.5 only 24–39% of crowd-mates stayed together; at 6 it's 81–91%.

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
- Each Sunday, **crowd news**: takeovers, merges and splits.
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
