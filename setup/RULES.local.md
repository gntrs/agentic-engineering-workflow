# my rules

yours. the installer created this file once and never writes it again, so it survives every update.
it loads after `RULES.md`, and where the two disagree, this file wins.
write what is personal here instead of editing an installed skill: an edited skill stops getting updates.
a section left empty means the default.

## name

what to call you. empty: "the user".

## models

the model names your plan has, for the seats in cook's table. empty: the best model the plan has, for every seat.

- every seat:
- major seats only (the final review, the planner of a `/deep` you type), a second family if you have one:

## git

what differs from RULES.md. empty: no commit, push, pr or merge without your yes that specific time.

## voice

how text should sound, words you never want. empty: the plain style in `skills/write`.

## parallel agents

a lower ceiling than cook measures, if you run several sessions or a heavy local stack. empty: cook measures it.

## budget

for plans with usage limits. empty: a 5% floor, and ask once when the week runs low, going cheaper and slower until you answer.

- floor, the percent of the week left untouched. cook starts nothing new once only this much is left (5 or 5%):
- when the week runs low, ask or decide (decide: cheaper and slower without asking):

## how you decide

empty: options in chat. `whiteboard: yes` puts what would reach you anyway (taste, direction, product choices with options: a look, a flow, a backend shape) and every inspiration you name on a board you mark right and wrong, a page on this machine. one on a host, to mark on your phone, goes up only after your yes to its block, which says what is on it and who can open it: only you, where the host can. calls the agent makes itself, a library or a name, stay off it. `delusion: yes` briefs every build lane in `optimized` and `quality`, and a `/deep` you type, with `/delusion`: better results, about 10 times a plain ask per run. empty: only when you ask for it. `mode` is how every ask is cooked when you do not say: `optimized` (empty means this), `fast`, `quality` or `budget`, what each changes is in `skills/cook/references/modes.md`. naming one here is the yes to its cost. not the same as `## budget` above, that one watches your plan's limits.

- whiteboard (yes or no):
- delusion (yes or no):
- mode:

## extra steps

things cook and /preship run on top of their own. one that sends, posts or changes anything past this machine runs only from the chain /preship printed. empty: none.

- before a task:
- before /preship:
- never send (strings that must not leave the machine, one per line):
- after a push:
