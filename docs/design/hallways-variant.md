# Hallways: Circles played as an RPG

**Summary.** `hallways` is a copy of [Circles](circles-variant.md) with a different way to play it. It
has the same school of 40, the same groups, ranks and factions, and the same lessons. Instead of picking
a cluster from a list, you walk your character around the school and up to a group, then press Space to
talk. The conversation plays like a turn-based RPG battle: people in the group "use" social moves (a
put-down, a call for help, the head's plan), you answer with moves of your own, and everyone has a bar
showing how much they like you. Beside the yard, a panel shows what you know as one card per group.

The rules live in their own copy (`src/variants/hallways/world/`), so Hallways can drift from Circles
without breaking it.

## What you see

- **The yard.** Each period happens somewhere different: the front steps before school, the cafeteria at
  lunch, the quad after school. Five clusters of people stand around it.
  - Move with the arrow keys or WASD, or click where you want to go.
  - Walk near clusters and a panel under the yard sums up everyone in them, nearest first.
  - Get close to one and press Space (or Enter) to talk. Or press "Wait for the bell" to skip the period.
- **A conversation.** One conversation per period, up to five rounds.
  - Along the top are the people you're talking to. Each card shows their portrait, name, he/she, their
    groups and rank (once you know them) and a liking bar that pops +N or −N as it changes.
  - A banner announces what someone just did, e.g. "Santiago used ASKS FOR HELP (arts)!".
  - Your moves are numbered: press 1–9 or click. Answers to what just happened come first, then moves
    aimed at the person you've selected (click a card to select someone).
- **What you know.** One expandable card per group you've learned about. Opening a card lists its known
  members in rank order with how much each likes you and their personality chip. Clicking someone opens
  everything you know about them: all their groups and ranks, their traits, and what has changed their
  opinion of you. People you've seen but not met are listed below the cards with only what they look like.

## People

Each person is summed up the same way everywhere:

- **Name.**
- **He or she.**
- **Personality chip.** Once you've learned how nice they are: Natural leader, Kind, Power player,
  Sharp-tongued, Ambitious or Easygoing.
- **Each group they're in and their rank there.** Only once you've met them.
- **Their clothes.** Sporty, stylish, nerdy, artsy, alt or plain, plus sometimes a conversation starter
  such as a band T-shirt or a sketchbook.

## Groups and clothes

Groups have catchy names, each tied to something its members are good at and to a look: The Varsity
Crew (athletics, sporty), Pixel Pack (tech, nerdy), Spotlight (arts, artsy), and so on.

- **Groups dress alike.** Three in four members wear their group's look. People in no group mostly dress
  for what they're good at.
- **People warm to people who dress like them.** People with the same look start out liking each other a
  little (+8). Kindness between them also lands 20% harder. This is a small nudge, the kind of similarity
  effect research on liking finds, not a shortcut. You choose your own look when you start.
- **A split keeps its parent's name style and look.**

## Lessons and tuning

The lessons and the research behind them are the same as in Circles: see
[What it should teach](circles-variant.md#what-it-should-teach). The headless bots check all nine:

```
pnpm play-bots --variant hallways --seeds 60
```

Pitching in for members who aren't there is worth +4, not +3 as in Circles. Liking people who dress
like you made plain chatting a little stronger, and without the change "pitching in raises your rank"
held at 60 seeds but not at 20.

## Testing

- `pnpm vitest run src/variants/hallways`: the rules tests, including that groups dress alike and that
  kindness lands harder between people who dress alike.
- `pnpm play-bots --variant hallways`: the lesson checks.
- `node e2e/hallways-check.mjs <url> <dir>`: plays the first week in a real browser. It makes a
  character, walks with the arrow keys and by clicking, talks with Space and number keys, opens a group
  card and a person, and takes screenshots.
