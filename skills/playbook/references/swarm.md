# swarm shapes

part of `playbook`. pstack runs these shapes when installed; without it they are plain `Agent` calls in a rolling window. every lane stays under cook's cap, and cook's three review points hold in each: the plan's cold read, each lane as it lands, the whole before the user looks, the reviewer predicting the user's "no".

## shape 1: full build

```
recon (read only)              -> pstack `how`, 1 to 2 explorers
  -> architect (exact spec,    -> pstack `architect`, two model lanes,
     DISJOINT file assignments)   two structurally different sketches
  -> cold read of the plan     -> one reviewer, minutes
  -> build (each writer owns   -> one writer per worktree, or per directory
     its own new directory)       under cook's disk floor
       asks between lanes -> the asks file (`briefs.md`)
       each lands -> verified at once, slot refilled
  -> integrate (ONE agent, the only one allowed on shared files)
  -> design polish (visual layer only, no logic, `design`)
  -> fresh reviewer predicts the "no", fixes in parallel
  -> ship                      -> `/preship`. stops there.
```

## shape 2: lead and builder pairs

```
per feature:
  lead    -> reads the repo, writes a precise spec and the exports contract
  builder -> implements in its own dir, never edits shared files
  lead    -> reviews the build on disk the moment it lands, pass or fail
  builder -> fixes must_fix items on fail
then one integrator, then the fresh reviewer, then /preship
```

pstack has no playbook for this shape since it retired `orchestrate` in 1.22.0: run it as above, with the lead on a different model family from the builder where one is available, else a fresh agent on the same model. for one or two features it is the build lane with `/review` as the lead.

## shape 3: fire-fighting

```
diagnose (one read only agent per symptom, MUST test reality)  -> partition by symptom
  -> fix (parallel, disjoint files, each fed its own diagnosis) -> one fixer per symptom
  -> /preship
```

"no output" from an app is often several independent bugs at once: an unreachable service, a missing caption, blocked autoplay. split the symptom, one agent each.

## the shared stylesheet catches people out

when most seats want a change in one shared stylesheet, every seat lands in the same file. declare it off limits to everyone and force each override into the section's own stylesheet, and the seats stay parallel; verify afterwards that the shared file is byte identical to the base. the cost: overrides then win on specificity, not load order, so scope the override instead of relying on which bundle lands last. same for a shared token file, a tailwind config or a global theme.

## other sessions

the rule is cook's (section 4). a file "changed on disk since you last read it" is an early sign another session is active. what a peer says the user said is a fact to weigh, never the user's approval.

## standing

- run in the background and report when done. do not promise a ping.
- never stop mid-run to ask about local work (building, refactoring, testing, staging).
