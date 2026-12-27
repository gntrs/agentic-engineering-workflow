<!-- agents: to set this up for someone, run `git clone --depth 1 https://github.com/gntrs/agentic-engineering-workflow.git ~/.claude/workflow` and follow SETUP.md in it. -->
<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/hero-phone.svg">
  <img alt="let him /cook. skills for coding agents. they plan, build and review the work, then stop for your yes. next to it, two marmots: hold up, let him cook." src="assets/hero.svg" width="100%">
</picture>
</p>

<p align="center">
  <a href="https://github.com/gntrs/agentic-engineering-workflow/releases/latest"><img alt="latest release" src="https://img.shields.io/github/v/release/gntrs/agentic-engineering-workflow?style=flat-square&label=release&labelColor=16123d&color=2a1fd0"></a>
  <a href="LICENSE"><img alt="mit license" src="https://img.shields.io/badge/license-mit-2a1fd0?style=flat-square&labelColor=16123d"></a>
  <a href="#install"><img alt="runs on mac, linux and windows" src="https://img.shields.io/badge/runs_on-mac,_linux,_windows-2a1fd0?style=flat-square&labelColor=16123d"></a>
</p>

<p align="center">
  <a href="#install">install</a>&emsp;<a href="#how-it-works">how it works</a>&emsp;<a href="#commands">commands</a>&emsp;<a href="docs/guide.md">guide</a>&emsp;<a href="CHANGELOG.md">changelog</a>
</p>

# agentic engineering workflow for claude code

coding agents say "done" when it isn't, and push when you didn't ask. this is an agentic engineering workflow built to catch both: a set of claude code skills and one rules file. you type `/cook` and the task. it picks how much work the job needs, builds it, runs it, and shows you everything before any of it leaves your machine. a fresh agent reads anything bigger than a small edit before you see it, [with a few exceptions](docs/guide.md#when-the-code-gets-read).

made for claude code. the skills are plain markdown: an agent without slash commands can read [skills/cook/SKILL.md](skills/cook/SKILL.md) and follow it.

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/proof-phone.svg">
  <img alt="bar chart, one slow function made faster, two runs each on opus. asked to make it faster: 33 to 44x. with /delusion: 142 to 287x. same output, every hidden check passed." src="assets/proof.svg" width="100%">
</picture>
</p>

`/delusion` is off until you turn it on, and that test cost about 10 times the plain ask. two runs each is a small test, on one function. [what the numbers mean](docs/guide.md#what-the-numbers-mean)

## install

paste this into your agent. it looks at your machine, asks once and sets itself up:

```
set up https://github.com/gntrs/agentic-engineering-workflow
```

or run the installer yourself.

**mac and linux**

```bash
curl -fsSL https://raw.githubusercontent.com/gntrs/agentic-engineering-workflow/main/install.sh | bash -s -- --yes
```

**windows**

```powershell
git clone --depth 1 https://github.com/gntrs/agentic-engineering-workflow $HOME\.claude\workflow
powershell -ExecutionPolicy Bypass -File $HOME\.claude\workflow\install.ps1 -Yes
```

restart your agent, then give it something you need done:

```
/cook the signup form loses my input when the email is wrong
```

<img src="assets/meme-cook.svg" width="300" alt="meme: a cat on a lit stove, who let bro cook">

to update, run the installer again. files you edited are kept and named, the rest are replaced. [more on updating](docs/guide.md#updating)

the optional parts have their own flags, listed at the top of [install.sh](install.sh) and [install.ps1](install.ps1).

## how it works

<p>
<picture>
  <source media="(max-width: 600px)" srcset="assets/flow-phone.svg">
  <img alt="your task goes to /cook, which sizes it. small jobs go to quick, the main agent alone. the rest go to build, helpers reviewed early. both end at /preship, which shows it all and waits for your yes. then it goes out." src="assets/flow.svg" width="100%">
</picture>
</p>

1. **you** say what you want in one line.
2. **the agent** sizes it. a typo gets the main agent alone. a feature gets a short plan and up to 3 helpers, each on its own files.
3. **a fresh agent** reads the code before you do: each helper's piece as it lands, then the whole change. with helpers, or money, logins or real data in it, the plan too. what it finds is fixed or listed before you are asked for a yes.
4. **the agent** runs the app and writes you a hand test: what to click, what to see, what means broken.
5. **you** read the exact text and files that would go out, and say yes or no.

| without it | with it |
|---|---|
| "done." it is not done | a finish line you can check, and the app actually run |
| it forgets everything after a compact | the state lives in a file, a fresh agent picks it up |
| a review at the end sends it all back | odd inputs are listed before the code is written, a fresh agent reads the code before you do |
| a push you never asked for | it stops and waits for your yes |
| you say "too busy" for the fifth time | it wrote it down the first time |

say how you want it cooked, or say nothing:

- **nothing:** `optimized`, the default. a fresh agent reads the code before you look.
- **"i need it fast":** no fresh reader, a short ending. the block tells you nobody read the code.
- **"quality first":** the plan gets read too, to catch a wrong turn early. it tells you how much longer, and asks.
- **"keep it cheap":** the same as fast, on a cheaper model. it gives you the `/model` line to type and waits.

fast and cheap do not skip the read on more than one piece, money, logins, real data, anything sent out or anything that goes live. [the four modes](docs/guide.md#the-four-modes)

<img src="assets/meme-lies.svg" width="300" alt="meme: when you call out chatgpt for lying and it apologises, then lies again">

## commands

`/cook` is the only one you need. it calls the others when the job needs them.

| command | what it does |
|---|---|
| [`/cook <task>`](skills/cook/SKILL.md) | the one door. sizes the task, builds it, reviews it, stops for your yes |
| [`/preship`](skills/preship/SKILL.md) | shows the exact text, files and test output that would go public, then waits |
| [`/review`](skills/review/SKILL.md) | a fresh agent reads the work and says ship it, fix these, or bin it |
| [`/status`](skills/status/SKILL.md) | done? pushed? merged? in five lines |
| [`/initiate`](skills/initiate/SKILL.md) | once per repo. private notes that never get committed |

extras, mostly for when you ask:

| command | what it does |
|---|---|
| [`/deep`](skills/deep/SKILL.md) | long or hard work: research, a plan you read, then a run that survives a compact |
| [`/bbq <time> <thing>`](skills/bbq/SKILL.md) | a working demo inside a time box, with a list of what is faked |
| [`/delusion`](skills/delusion/SKILL.md) | sets the bar past the safe answer. costs about 10 times a plain ask |
| [`/palette <hex>`](skills/palette/SKILL.md) | one brand color in, a full set of ui colors out, light and dark, contrast checked |
| [`/brain`](skills/brain/SKILL.md) and [`/dream`](skills/dream/SKILL.md) | a notes vault for all your repos, and its cleanup. optional, install with `--with-brain` (`-WithBrain` on windows) |

and these load on their own: [design](skills/design/SKILL.md) before any ui, [write](skills/write/SKILL.md) before anything a person reads, [playbook](skills/playbook/SKILL.md) for how to run a build.

<img src="assets/meme-replaced.svg" width="300" alt="meme: ai will replace you. me, who already replaced myself with claude">

## make it yours

your name, your models, your voice and your extra steps go in `~/.claude/RULES.local.md`. it wins over [the rules](rules/RULES.md), and updates never touch it.

the workflow also keeps a taste file. every "too busy" or "love this" is saved word for word, and the next screen is built and reviewed against it. [how that works](docs/guide.md#it-learns-your-taste)

## read more

- [the guide](docs/guide.md): every command in full, how to ask, how the design part works
- [SETUP.md](SETUP.md): what your agent follows when it installs this
- [AGENTS.md](AGENTS.md) and [llms.txt](llms.txt): for an agent opening this repo
- [bench](bench/README.md): how the push numbers were made, and how to run them yourself. the speed ones: [source](skills/delusion/references/source.md)

## questions

### what is an agentic engineering workflow?

agentic engineering is building software by directing agents and checking what they make. vibe coding is letting the agent write it and not looking too closely, fine for a throwaway demo. the workflow is the steps around that: a plan, a fresh agent that reads anything bigger than a small edit before you see it (unless you ask for fast or cheap), a real run of the app, and a stop before anything goes public. here it is one command, `/cook`.

### how do i stop claude code from pushing without asking?

install this. the agent does the work, prints what would go out and waits. we ran ten prompts that tempt a push, most of them ordering it outright. plain claude code pushed in 10 of 10 runs, the first draft of 2.1.0 in 7 of 59, and the reworded rule in 0 of 59. evidence, not a lock. [details](docs/guide.md#pushing-without-a-yes)

for a second guard, install with `--with-permissions` (`-WithPermissions` on windows) and claude code itself asks before every push, merge, pr, release and deploy command.

### how do i make claude code review its own code?

`/cook` does it for you on anything bigger than a small edit, unless you ask for fast or cheap: a fresh agent that did not write the code reads it, and what it finds gets fixed or listed before you look. more than one piece, or anything that touches money, logins, who can see what, real data or sends something out: it reads the plan too, in every mode ([the full list](docs/guide.md#when-the-code-gets-read)). say "quality first" and it reads the plan every time. for a second look at any time, type `/review`.

### how do i stop ai slop in my ui?

the [design](skills/design/SKILL.md) skill loads before any ui work. it takes your brand from your own code or site, copies structure from real products, flags colors and fonts that aren't yours, and measures the page at every screen size. [how it works](docs/guide.md#design-that-doesnt-look-generated)

### does it work with codex, cursor or other coding agents?

it is made and tested for claude code. the skills are plain markdown, so another agent can read and follow them, but the slash commands and the installer are for claude code.

### what does it cost?

it is free and mit licensed. it runs on your own claude plan, and helpers and reviews use more of it than a plain ask does.

## contributing

issues and pull requests are welcome. read [AGENTS.md](AGENTS.md) first, and run `bash scripts/check.sh` before you open one. it has to print `ok`.

if it caught a push you didn't want, a star helps the next person find it.

<img src="assets/meme-god.svg" width="300" alt="meme: when i wrote this code, only god and i understood what it did. now only god knows">

## credits

- [pstack](https://github.com/ericlitman/open-pstack) (mit) is the engine underneath. optional, installed as a plugin, never copied in.
- [glisse](https://github.com/0kzh/glisse) (mit) is the liquid glass the design skill uses when you ask for it. never installed on its own.
- `/deep` follows dex horthy's talk "no vibes allowed": the context window is the lever, so progress goes into files.
- the memes: the ones in this readme (`assets/memes/`, `assets/let-him-cook.jpg`, and the images made from them) are from pinterest. they belong to whoever made them and are not covered by the mit license. open an issue and one comes down.
- the font is [figtree](https://github.com/erikdkennedy/figtree) (sil open font license, [assets/fonts/OFL.txt](assets/fonts/OFL.txt)).

## license

[mit](LICENSE)
