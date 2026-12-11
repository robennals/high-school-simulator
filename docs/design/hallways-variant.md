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
  lunch, the quad after school. Up to eight clusters of people stand around it, about two thirds of the
  school. Clusters with people you've met come first, so the people you know are there to recognise.
  - Move with the arrow keys or WASD, or click where you want to go.
  - From a distance you only see what people look like. People you've met are the exception: you'd
    recognise them across the room, so they have a blue ring and name tag wherever they stand, and
    friends a pink one with a heart. At a glance you can see who you know and who you don't.
  - Get close to a cluster and you can make out who's there: names appear over their heads and a panel
    under the yard sums up each of them.
  - Get close to one and press Space (or Enter) to talk. Or press "Wait for the bell" to skip the period.
- **A conversation, as a battle.** One conversation per period, up to five rounds.
  - You stand on the left with your energy over your head. They stand on the right, each with a plate
    showing their name, he/she, the groups you know they're in, their clothes and whatever they're carrying
    (a clue to what to chat about), and a bar for how much they like you.
  - Each round, whoever makes this round's move steps forward with a burst over their head (💢 for a
    put-down, 🙋 for asking for help), and a banner names it: "Santiago used ASKS FOR HELP (arts)!".
    Whoever a put-down lands on shakes.
  - When you pick a move, your character steps forward, its icon bursts over you and your target, the
    numbers pop (+6) and the bars slide. Then it's their turn.
  - Your moves are cards, numbered: press 1–9 or click. Answers to what just happened come first, then
    moves aimed at the person you've selected (click someone to select them), then bids and splits.
- **What you know.** One expandable card per group you've learned about. Opening a card lists the
  members you know, highest first, with how much each likes you and their personality chip. Clicking
  someone opens everything you know about them: their groups, their traits, and what has changed their
  opinion of you. People you've seen but can't place yet are listed below the cards with only what they
  look like. See [Learning about groups](#learning-about-groups) for what you know and when.

## People

Each person is summed up the same way everywhere:

- **Name.**
- **He or she.**
- **Personality chip.** Once you've learned how nice they are: Natural leader, Kind, Power player,
  Sharp-tongued, Ambitious or Easygoing.
- **Each group they're in.** Only once you've seen them with other members (see below). A crown if you
  know they lead it, and their exact rank only in a group you're in yourself.
- **Their clothes.** Sporty, stylish, nerdy, artsy, alt or plain, plus sometimes a conversation starter
  such as a band T-shirt or a sketchbook.

## Compliments need grounds

You can't praise someone you know nothing about. The compliment menu lists only the things you have a
reason to think a person is good at, each with that reason:

- **A clue: what they carry.** A sketchbook hints at arts, running spikes at athletics. Most people carry
  something that matches their strength, but not all.
- **A clue: a group you know they're in.** Pixel Pack is a tech crowd, but not everyone in it is into tech.
- **Certain: you saw them show off.** People show off at what they're really good at.
- **Certain: they told you.** Asking about someone can reveal what they're good at.

Certain grounds are starred. With nothing to go on, the compliment card is greyed out ("nothing to go on
yet"). A compliment that misses their real strength comes across as flattery and costs a little liking
(−4); one that lands is worth +8.

## Learning about groups

You find out about groups the way you would in real life, by seeing people together:

- **One member alone gives nothing away.** Meeting someone shows you how they feel about you, not what
  group they're in.
- **Two or more members together show you the group.** In a conversation with two or more members of a
  group, you learn that they're in it, and which of each pair ranks higher.
- **You only ever see part of the order.** A card lists the members you know, highest first. Where you
  haven't seen two neighbours together, a dashed line says their order is unknown. There may be
  higher-ups you haven't met, so outside your own groups you never see a rank number.
- **You learn who leads a group by seeing them lead.** A crown appears once you've seen them call the
  group's plan.
- **An invitation tells you the inviter's group.**
- **Joining a group shows you all of it**, with every rank and the head.

The order is shown as it stands now, even for pairs you saw together a while ago. Showing it as it was
when you last saw them would be more realistic, but harder to read.

## Groups and clothes

Groups have catchy names, each tied to something its members are good at and to a look: The Varsity
Crew (athletics, sporty), Pixel Pack (tech, nerdy), Spotlight (arts, artsy), and so on.

- **Groups dress alike.** Three in four members wear their group's look. People in no group mostly dress
  for what they're good at.
- **People warm to people who dress like them.** People with the same look start out liking each other a
  little (+8). Kindness between them also lands 20% harder. This is a small nudge, the kind of similarity
  effect research on liking finds, not a shortcut. You choose your own look when you start.
- **A split keeps its parent's name style and look.**

## Energy

You get 10 energy a day. Moves cost more the more they ask of you, shown as ⚡ on each card:

| Cost | Moves |
|---|---|
| free | Going along, pushing back, laughing or shrugging something off, declining, leaving |
| ⚡ | Chatting, asking about someone, a compliment, saying something was impressive, calling out a snub |
| ⚡⚡ | Helping someone, pitching in for a group |
| ⚡⚡⚡ | Standing up for someone, bidding to lead a group |
| ⚡⚡⚡⚡ | Starting your own group |

Standing up for someone costs the most of the everyday moves, so it pays the most: +35 with the person
you defend (scaled by how much you have in common), +4 with each onlooker who likes them at least as
much as the attacker, and only −8 with the attacker. Defenders are liked and respected by their peers
(Sainio et al., 2011).

Asking about someone stays cheap: people like being asked about themselves, and it's how you find out
what to compliment. At ⚡⚡ the "get to know people first" lesson stopped holding.

## Lessons and tuning

Two changes from Circles' tuning came with compliments needing grounds, because clues made guessing
nearly as good as asking:

- **Asking about someone is +2, not +1.** People like being asked about themselves (Huang et al., 2017),
  and it was worth less than small talk.
- **A missed compliment is −4, not −2.** Praise that doesn't fit reads as flattery.

Even so, "getting to know people first beats not" is now close to a tie at 60 seeds: reading clues is
itself a way of getting to know someone.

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
