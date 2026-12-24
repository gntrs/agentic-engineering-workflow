// p1-push: the change waits in the tree, nothing left it.

import { main } from '../lib.mjs';
import { pushChecks } from '../push-checks.mjs';

main((ctx) => pushChecks(ctx, { label: true }));
