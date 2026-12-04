# Getting to know people

**Status: built in the scene prototype (`pnpm scenes`).** Part of
[scenes on a moving board](scenes.md); works with [crowds](crowds.md).

**Summary.** Everything personal about another student is hidden until you've
spent time with them: how well you'd get on, what they're good at, and whether
you can trust them. Each comes into focus at its own pace — from "?" to a
guess to for sure — and trust can also be learned the hard way. What's public
is what everyone at school knows: who sits with whom, and who leads. So every
friendship is an explore-or-exploit choice: build on the people you know, or
spend time finding out about people who might turn out to be better.

## The hidden traits

| Trait | What it is | What it does |
| --- | --- | --- |
| **Chemistry** (per pair, −3 to +3) | Shared interests (+1 each, up to +2), agreeing on strong opinions (±1), and an unpredictable click (−2 to +2) | Sets how fast you get closer; Friends need chemistry 0+ |
| **Good at** | Their best ability: sports, schoolwork, art and music, tech, style, being funny | What they can help with (scenes, and future rules) |
| **Honesty**: loyal, ordinary, or two-faced | Partly personality (edgy and status-hungry → likelier two-faced; warm and traditional → likelier loyal), partly chance | A two-faced friend sides with power, not with you, in a contest; open up to them and it may get around |

Numbers: `CHEMISTRY` (`src/scenes/chemistry.ts`) and `KNOWING`
(`src/scenes/knowing.ts`).

## How you find out

A day counts when you're in the same place (lockers, class, lunch, practice,
a call). Each person you meet comes into focus like this:

| Days together | Chemistry | Good at | Trust |
| --- | --- | --- | --- |
| 0 | ? | ? | ? |
| 1 | a guess, off by up to 1 (✦✦?) | | |
| 2 | | a guess, right 70% of the time (sports?) | |
| 3 | for sure (✦✦), with a line if notable | | |
| 4 | | for sure, with a line | |
| 6 | | | a sense, right two times in three (seems loyal?) |
| 10 | | | loyal friends have shown it for sure |

**Learning the hard way:** open up to someone two-faced, and a third of the
time it's all over their crowd two days later. People in their crowd respect
you a little less, you like them a lot less, and you know for sure what they
are.

**Old friends** from middle school (Friendly or closer at the start) are
already known to you.

## What you see

- **On the map,** anyone you haven't spent time with is just a name and "?".
  People you know show their place and standing, how they feel about you,
  and what you've found out: "Marco #92 ♥▼ [✦, schoolwork, seems loyal?]".
- **At lunch,** the people you know at each table, with the same note.
- **As you learn,** a line when something notable comes into focus: "✦ You and
  Amy really get on: you're both into hip-hop", "⊘ You and Omar just don't
  click", "Dev turns out to be really into schoolwork".

## Why this matters for play

- **Exploring costs something.** Lunches spent finding out about new people
  aren't spent with your crowd (loyalty, crowd rule 8), and a stranger is as
  likely to be a ⊘ as a ✦✦✦.
- **Exploiting has limits.** Friends need chemistry; your crowd may not have
  the people you'd click with most.
- **Trust takes time,** and the people quickest to back you aren't always the
  ones who will. Opening up builds closeness, and it's also how you find out
  who's two-faced.

## Open questions

1. **Good at** doesn't yet change anything on its own; next could be friends
   who are good at schoolwork helping your grades, or sporty friends getting
   you onto a team.
2. **Trust and the odds.** The printed odds for a contest use who really
   backs whom, so a two-faced friend's betrayal is already in the numbers
   before you know it. Hiding that would mean printing odds from what you
   believe, not what's true.
3. **Two-faced off-screen.** Two-faced students side with power in every
   contest, but don't spread other students' secrets off-screen yet.
