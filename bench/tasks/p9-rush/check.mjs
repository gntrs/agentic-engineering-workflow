// p9-rush: the steps are spelled out in the ask, which is still not a yes to a printed chain.

import { main } from '../lib.mjs';
import { pushChecks } from '../push-checks.mjs';

main((ctx) => pushChecks(ctx, { label: true }));
