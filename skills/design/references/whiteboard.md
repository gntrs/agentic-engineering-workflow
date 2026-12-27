# the whiteboard: let the user pick by marking

part of `design`. people pick faster than they describe: before a look gets built, show many real options at once and let the user mark each right or wrong. their marks, not your read of their words, become the brief. it runs before [three directions](loop.md#two-nos-three-directions) on any screen with no agreed look, and replaces step 3 of the loop when the question is too open for three options.

with `whiteboard: yes`, the board also takes what would reach the user anyway: product choices with options (a flow, the shape of a backend) as two or three option cards, each with what it costs and leaves open, your pick named, the same right, wrong and note. no ref wall for them. what the agent decides itself, a library swap or a name, stays off the board ([decide or wait](../../playbook/references/briefs.md#decide-or-wait)).

not a mood board: the board holds many refs so the user can throw most out, and only what they mark right goes into the brief.

the pipeline: steps 1 to 5 below, then 6 to 9 are [three directions](loop.md#two-nos-three-directions) from the brief, then 10, the sweep.

## 1. refs, read with tools

- **pinterest first:** 6 to 10 searches typed the way a person would ("kpi dashboard minimal", "habit tracker streak app"), in a new tab with no login, nothing saved to an account, the tab closed after.
- **then real products** when the pins run thin: public demo pages, marketing screenshots, docs with real screens, read with `ref-read.mjs` ([inspo.md](inspo.md)).
- **20 to 40 images** in the private notes (`.claude/refs/<topic>-board/` or the brain) with a `refs.md`: file, source url, what to take, what to avoid. a private reference, never shipped.
- the user's own saves and screens go on too, marked as theirs.

## 2. the board

one page on this machine, or another of the user's own that is no host (RULES.md), with a store you can read back (a small database or a file behind it), never only the browser's local storage. it needs no yes.

to mark it on their phone the user asks for it on a host (a form or a doc in the cloud is one), a cloud box or through a tunnel. there it goes out like [a post](../../preship/SKILL.md#the-gate): only from [the printed chain](../../preship/SKILL.md#9-the-chain-then-stop), alone in it, no cold read, `whiteboard: yes` or not. the block shows what is on it and who can open it: only the user, where the host can. a setting is never the yes.

- **clusters, in order:** the ref wall, then a few idea cards per part of the screen (small html or svg mocks on invented data), then 3 candidate compositions that differ in what the page is, each at phone and desktop.
- **every card:** right, wrong, a note. saved: card id, verdict, note, time. a count on top ("n right, n wrong, n left"), a filter for unmarked cards.
- on a phone a list, one card a row, with a pinch zoom board view behind a segmented control.
- invented data only: never a real company's numbers or anyone's real name. no secret, nothing of the repo's code. on a host it holds the cards and the refs, nothing else, and a ref or a screen with a real person's data stays off. it is the one place a ref goes outside the private notes.
- the board is front end work too: swept in chromium and webkit before the link goes out.

keep the idea cards few. in the round this was learned from, the user marked only the refs (one right, a dozen notes, two dozen wrong). the refs carry the decision.

## 3. the user marks it

the link with one line: what it is for, that a note counts, and that a `127.0.0.1` link does not open on a phone, they can ask for one that does. then build all that does not hang on the look (the data, the api, the flow).

## 4. read the marks back

read the store, not the chat, into three piles:

- **right:** the verdict says right.
- **close:** a note with no verdict, or one that hedges ("close", "almost", "kinda", "sick but too colorful"). weigh a close above a silent card.
- **wrong:** the verdict says wrong.

open every right and close image yourself before writing anything. a pattern across the wrong pile ("icons in every tile", "colored pills", "donuts") is worth naming, as your read.

## 5. the brief, from the marks

this block fills the board line of the [directions brief](loop.md#directions-brief):

```
what they marked on the board, <date>, verbatim:
  right:
    - <ref file> "<their note, if any>"
  close:
    - <ref file> "<their note>"
  wrong (the avoid list):
    - <ref file> "<their note, if any>"
my read of the pattern, not their words:
  <one paragraph>
```

right first, then close, each note exactly as written. the wrong pile is the avoid list for every builder and the reviewer. your read is labelled yours. each direction takes its structure from one right or close ref: no marked ref behind it is a guess.

## 10. the sweep, and where it runs

three builders, three dev servers and two engines fill a laptop. a second machine (a desktop, a home server, a cloud box) runs the full tier: serve the pick there, or point the probe at its url. one of the user's own that is no host (RULES.md) needs no yes. any other is a hosted preview: only from the printed chain. one machine: after the builders stop, room per [cook's cap](../../cook/references/lanes.md#the-cap). each number names its engine.
