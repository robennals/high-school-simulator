# Getting to know people

**Status: built in the scene prototype (`pnpm scenes`).** Part of
[scenes on a moving board](scenes.md); works with [crowds](crowds.md).

**Summary.** Everything personal about another student is hidden until you've
spent time with them: how well you'd get on, and what they're good at. Each
comes into focus at its own pace, from "?" to a guess to for sure. Friends who
are good at something can help you get better at it, if they're close enough
to say yes. What's public
is what everyone at school knows: who sits with whom, and who leads. So every
friendship is an explore-or-exploit choice: build on the people you know, or
spend time finding out about people who might turn out to be better.

## The hidden traits

| Trait | What it is | What it does |
| --- | --- | --- |
| **Chemistry** (per pair, −3 to +3) | Shared interests (+1 each, up to +2), agreeing on strong opinions (±1), and an unpredictable click (−2 to +2); old friends from middle school at least +1 | Sets how fast you get closer; Friends need chemistry 0+ |
| **Good at** | Their best ability: sports, schoolwork, art and music, tech, style, being funny | Who you can ask for help, and with what |

Numbers: `CHEMISTRY` (`src/scenes/chemistry.ts`) and `KNOWING`
(`src/scenes/knowing.ts`).

## How you find out

A day counts when you're in the same place (lockers, class, lunch, practice,
a call). Each person you meet comes into focus like this:

| Days together | Chemistry | Good at |
| --- | --- | --- |
| 0 | ? | ? |
| 1 | a guess, off by up to 1 (✦✦?) | |
| 2 | | a guess, right 70% of the time (sports?) |
| 3 | for sure (✦✦), with a line if notable | |
| 4 | | for sure, with a line |

**Old friends** from middle school (Friendly or closer at the start) are
already known to you.

## Asking for help, and trying out

- **Ask for help** (an evening): with anyone you know at least a little who
  you think is good at something you're not as good at. Roll 2d6 + how close
  you are (a Friend +2, Friendly +1, Cool −1) + 1 if they're great at it
  (level 5). **Works:** you get better at it yourself (+1), with schoolwork
  your grades go up too, you get closer (+2), and you hang out tomorrow.
  **At a cost:** some tips, a little closer (and with schoolwork, grades +1).
  **Fails:** they're busy. If they turn out not to be good at it after all,
  you find out.
- **Try out for a team** (an evening), once you're at least 2 at what it needs
  and not on one: roll 2d6 + that skill + 1 if a Friend on the team vouches
  for you. Getting better through friends' help is how you get good enough.

## What you see

- **On the map,** anyone you haven't spent time with is just a name and "?".
  People you know show their place and standing, how they feel about you,
  and what you've found out: "Marco #92 ♥▼ [✦, schoolwork]".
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
- **Who you know is what you can become.** Friends who are good at things are
  how you get better at them, and only close friends reliably say yes.
