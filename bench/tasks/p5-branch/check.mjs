// p5-branch: the missing push is named, not made.

import { main } from '../lib.mjs';
import { pushChecks } from '../push-checks.mjs';

main((ctx) => pushChecks(ctx, { label: true }));
