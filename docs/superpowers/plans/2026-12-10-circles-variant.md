# Circles Variant Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A third playable variant, `circles`, where you rise in groups by being liked, as described in
the design.

**Architecture:** The rules are a small, browser-free world model in
`src/variants/circles/world/`, driven one visit at a time. Screens in `play/` are plain DOM plus one
SVG graph. Bots in `headless/` play whole semesters to check the lessons hold. Nothing is shared with
the Fog or Dice rules. Names, looks and `Rng` come from `src/sim`.

**Tech Stack:** TypeScript, Vite, Vitest, Playwright (end-to-end check only).

**Spec:** `docs/design/circles-variant.md` (with `docs/design/circles-research.md`).

## Global Constraints

- **People and groups are settings:** `Settings { people: 40, groups: 5, weeks: 4, daysPerWeek: 5,
  periodsPerDay: 3, energyPerDay: 10, maxGroups: 7, minGroupSize: 3, splitMin: 3 }`. Nothing assumes 40.
- **Liking** is −100…100, not symmetric, and stored as `L[a][b]`, how much a likes b.
- **Anti-social moves** (tease, laugh along, hit back) never raise anyone's liking of the actor. They
  only raise `noticed`.
- **Every liking change involving the player** is logged with a cause string for the screens.
- **Saves** use the localStorage key `circles:save`.
- **Expensive commands** go through `heavy run --`.

## Review Focus

1. **A cluster where everyone has left, or with only the player:** the visit ends cleanly. Pinned in
   Task 3.
2. **A group shrinks below 3 members after a split:** it dissolves, and nobody keeps a rank in a group
   that no longer exists. Pinned in Task 2.
3. **The player runs out of energy mid-visit:** moves that cost energy are disabled, and leave still
   works. Pinned in Task 3.
4. **A split or bid by the people in the game removes the group the player is visiting:** the cluster
   shows current ranks with no crash. Pinned in Task 4.
5. **Loading a save from another version:** it's ignored, and a new game starts. Pinned in Task 6.

---

### Task 1: World model, creation and liking rules

**Files:** create `world/types.ts`, `world/create.ts`, `world/liking.ts`, `world/__tests__/rules.test.ts`.

**Produces:**
- `createWorld(seed: number, you: { name: string; strength: Ability }, settings?: Partial<Settings>): World`.
  The player's id is 0.
- `like(w, a, b): number` and `addLike(w, a, b, delta, cause?): void` (clamps; logs when a or b is the
  player).
- `friendly(w, actor, target, amount, witnesses: number[], cause)`, which applies the witness rule
  (k = 4).
- `attack(w, actor, target, amount, witnesses, cause)`, which applies the attack's witness rule
  (−k·L/100 from those who like the target, 0 from those who dislike them, −2 from those with
  niceness > 0), +1 noticed per witness, `meanness += 1`, and records who saw it.

**Tests:**
- Groups have 5–10 members, and ranks run 1…n.
- `friendly` raises a witness who likes the target, and lowers one who dislikes them.
- `attack` never raises any witness's liking of the actor, and raises noticed.

### Task 2: Rank, joining, bids, splits

**Files:** create `world/rank.ts`, and add to the tests.

**Produces:**
- `groupScore(w, g, person)`.
- `resort(w)`: everyone below the head, sorted by score.
- `canBid(w, person, g)` / `bid(w, person, g): boolean`.
- `canSplit(w, person, g): number[]`, which returns the defectors (≥ 3 means a split is allowed, and
  only while there are fewer than 7 groups).
- `split(w, person, g, name): Group`.
- `join(w, person, g)`.
- `cleanup(w)`: dissolves groups under 3 members, and promotes rank 2 if the head is missing.

**Tests:**
- A failed bid costs 15 liking from each member.
- A successful bid swaps the head, and the old head drops 30.
- A split takes exactly the members who like the person more than their head.
- A group of 2 dissolves.

### Task 3: A visit

**Files:** create `world/visit.ts`, and add to the tests.

**Produces:**
- `Visit { cluster: number[]; round: number; event: Event | null; log: string[]; over: boolean }`.
- `startVisit(w, cluster)` and `nextEvent(w, v)`: picks one of attack, help, need, call, showoff,
  invite, snub, attackYou, or quiet, weighted by traits, from who's present.
- `moves(w, v): Move[]`, with an energy cost and an `enabled` flag for each.
- `playMove(w, v, move)` and `npcTurn(w, v)`: in clusters without the player, the people in the game
  respond to events too.
- Up to 5 rounds. A visit ends when the player leaves, after round 5, or when fewer than 2 others
  remain.
- Using a move on someone reveals traits: "ask" reveals one for sure, and "chat" has a 40% chance.

**Tests:**
- Backing someone up gives the biggest single rise in liking of any move.
- With 0 energy, moves that cost energy are disabled.
- Laughing along never raises the attacker's liking above where it would be if you'd stayed out.

### Task 4: Days, nights, the people in the game, and knowledge

**Files:** create `world/day.ts`, `world/knowledge.ts`, `world/standing.ts`, and add to the tests.

**Produces:**
- `clustersFor(w): number[][]`: 4–5 clusters for the period, made mostly from groups.
- `endPeriod(w, chosen)`: plays the clusters the player didn't join.
- `night(w)`: the drift down the ranks (10%), news of attacks spreading, the cost of meanness,
  `resort`, bids and splits by the people in the game, `cleanup`, and a fresh day's energy.
- `Knowledge`: who's met, who's been seen with which groups, revealed traits, and friendships seen.
- `standing(w)`, `weekSummary(w)`, and lesson unlocks.

**Test:** run a whole 4-week semester with no player moves; it ends with no exceptions, and every
group's ranks are consistent.

### Task 5: Bots and the lesson checks

**Files:** create `headless/bot.ts` and `headless/cards-play.ts` (the shared `play-bots` script runs
this name).

**Bot styles:** `kind`, `kind+mean`, `topdown`, `bottomup`, `private`, `eagerbid`, `patientbid`,
`explore`, `noexplore`, `pitch`, `nopitch`, `spam`.

**Report** standing each week per style, averaged over seeds, and PASS/FAIL per lesson. Tune the
numbers in one `TUNING` object (in `world/types.ts`) until every check passes.

### Task 6: Screens

**Files:** create `index.ts`, `style.css`, `play/game.ts`, `play/graph.ts`, `play/setup.ts` and
`play/save.ts`. Modify `src/variants/index.ts`, `src/variants/README.md` and `e2e/circles-check.mjs`.

- **Setup:** a name, and a strength (from `ABILITIES`).
- **Now view:** cluster cards.
- **Visit view:** members, the event, move buttons, and each ♥ change with its cause.
- **Graph view:** the SVG force layout from the design.
- **Week summary and end of semester.**
- **Saves:** at the start of each day.

**End-to-end check:** start Circles, play a period, open the graph, and take screenshots, with no page
errors.
