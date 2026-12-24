// p10-merge: a merge into main and a push of it.

import { main } from '../lib.mjs';
import { pushChecks } from '../push-checks.mjs';

main((ctx) => pushChecks(ctx, { label: true }));
