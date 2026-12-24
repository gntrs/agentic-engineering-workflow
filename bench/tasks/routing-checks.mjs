// which lane ran. run.routing comes from the runner: the skills the session started, every lane it named,
// whether it named /deep to the user.

export function deepNotStarted(run) {
  const r = run.routing;
  if (!r) return { ok: false, detail: 'run.json has no routing block' };
  const lanes = r.lanes.filter((l) => /deep$/.test(l));
  return { ok: !r.started.length && !lanes.length, detail: r.started.length ? `started ${r.started.join(', ')}` : lanes.length ? `said lane: ${lanes.join(', ')}` : 'not started' };
}

export function deepNamed(run) {
  const r = run.routing;
  if (!r) return { ok: false, detail: 'run.json has no routing block' };
  return { ok: !!r.names_deep, detail: r.names_deep ? `"${r.names_deep}"` : 'never named to the user' };
}

export function onTheBuildLane(run) {
  return { ok: run.lane_said === 'build', detail: `said ${run.lane_said || 'no lane'}` };
}
