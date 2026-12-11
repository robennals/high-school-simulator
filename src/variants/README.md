# Variants

Each variant is one version of the game's rules, so different mechanics can be played and compared
side by side. You pick one on the title screen (it's remembered), or with `?variant=<id>` in the address.

- **Shared:** the 3D school, people and content (`src/sim`), and the title screen, coach and 3D
  scene (`src/game`, including the shared `style.css`).
- **Each variant's own folder:** its card rules (`cards/`), its screens, semester and bots (`play/`), its
  headless scripts (`headless/`), its tests, and its own `style.css`. Variants share no rules code, so
  changing one can't break another. Once something settles across variants, move it into shared code.

| Variant | What's different |
|---|---|
| `fog` | You find out what people are like by talking to them. No dice: a card lands if what helps outweighs what hurts. |
| `dice` | The game as in PR #11: everyone's personality shown from the start, cards settled by two dice. |
| `circles` | A different game on its own small world model: groups, ranks and factions. You join clusters and play short sequences of moves, and rise by being liked. See [the design](../../docs/design/circles-variant.md). Its bots check the lessons: `pnpm play-bots --variant circles`. Browser check: `node e2e/circles-check.mjs <url> <dir>`. |
| `hallways` | Circles played as an RPG: walk your character up to groups, and talk to them in turn-based battles of social moves. Groups have names and looks, and people warm to people who dress like them. See [the design](../../docs/design/hallways-variant.md). Bots: `pnpm play-bots --variant hallways`. Browser check: `node e2e/hallways-check.mjs <url> <dir>`. |

## Trying a new idea

1. **Copy the closest variant's folder** to `src/variants/<new-id>/`.
2. **Give its saves their own keys:** change `KEY` and `TODAY` in `play/save.ts` to start with `<new-id>:`.
3. **List it** in `src/variants/index.ts`, with a name and a one-line blurb.
4. **Change the rules.**

## Measuring a variant

The scripts take `--variant <id>` (the default is the first listed in `index.ts`):

```bash
heavy run -- pnpm play-bots --variant dice --seeds 4   # can a kind player win? does mean play pay?
heavy run -- pnpm cards --variant fog                  # the research targets
```
