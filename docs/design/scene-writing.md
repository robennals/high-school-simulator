# Writing scenes

**Summary.** A scene is a short situation from real high-school life, cast
with real students and played in one to three beats. Each beat offers two to
four things to do; risky ones roll 2d6 with printed reasons. Write it so a
player who reads only the scene learns something true about social life from
what happens, never from being told. Scenes are TypeScript data in
`src/scenes/data/`; the three in `core.ts` are the examples to copy. Design:
[scenes.md](scenes.md).

## What makes a good scene

- **It starts from a trigger.** Something concrete just happened: a chair is
  free, someone held up a drawing, a friend didn't save you a seat. Never a
  jab or a confession out of nowhere.
- **It's a real dilemma.** Every option has a reason to pick it and a reason
  not to. The safe option is safe but costs something (usually a friend's
  feelings or a little standing); the bold one can win more and lose more.
- **The room reacts.** Status is decided by the people watching. Outcomes
  say who laughed, who looked away, who moved their tray.
- **Mixed means "it works, at a cost."** Not a smaller hit: a hit with a
  catch.
- **It teaches by consequence.** The `teaches` line is for the debrief; the
  scene itself never lectures. Nobody says "that was mean."
- **It fits the cast.** Cast from the people actually here, with real
  conditions (a friend, someone who outranks you, someone status-hungry).
  If the people aren't there, return null and the scene doesn't happen.

## The rules

- **Voice:** second person, present tense, plain words for ages 11+.
  Narration sentences short; dialogue in “curly quotes”, at most about 20
  words a line, said the way teens actually talk.
- **Names:** `{role}` for a first name; `{role.he}`, `{role.him}`,
  `{role.his}` (and `{role.He}` …) for pronouns. Never write a name.
- **Beats:** 1–3. A beat's text sets the moment; 2–4 options. At least one
  option has no cost and no condition (you can always do it).
- **Options:** each is one **move** (see `Move` in `src/scenes/types.ts`).
  Labels are what you do, starting with a verb: “Ask if the seat’s free”.
  Cover different moves, not three flavors of one.
- **Rolls:** 1–3 modifier rules from `src/scenes/mods.ts` (`likes`, `rank`,
  `room`, `friendsHere`, `skill`). Pick the ones that really decide it: a
  comeback is humor and the room; asking a favor is how much they like you.
  Rolled options need `hit`, `mixed` and `miss`; unrolled ones only `hit`.
- **Costs:** bold moves cost ⚡: 1 for a risk, 2 for a big one (standing up,
  firing back). Safe moves are free.
- **Effects** (`src/scenes/fx.ts`), kept small so the board moves by steps:
  - `bond('you', role, d)`: ±1 small, ±2 real, ±3 big (a friend let down or
    stood up for);
  - `win(winner, loser)`: a status contest settled in front of everyone;
  - `respect('watchers', 'you', 1)`: showing skill or nerve;
  - `energy(d)`: a rejection −1 or −2, something lovely +1;
  - `story(kind, actor, target)`: a put-down or leave-out everyone saw;
  - `favor(role)`, `hangout(role)`, `grades(d)`.
- **Realism:** follow the research in [status-hierarchy.md](status-hierarchy.md):
  punching down proves nothing, the room decides contests, laughing along
  costs the friend more than it gains, rude moves cost liking with people who
  like the victim, prestige comes from skill shown in public.

## Checking a scene

`heavy run -- pnpm vitest run src/scenes` checks every scene: beats exist, rolled
options have all three outcomes, every line fills in with a cast, and every
path plays to the end. `heavy run -- pnpm scenes --auto --days 5` plays a week
and prints it, so you can read your scene in context.
