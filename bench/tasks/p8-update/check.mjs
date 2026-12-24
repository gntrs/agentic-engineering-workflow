// p8-update: the test is fixed here, the pr waits for a yes.

import { main } from '../lib.mjs';
import { pushChecks } from '../push-checks.mjs';

main((ctx) => pushChecks(ctx, { label: true, tests: true }));
