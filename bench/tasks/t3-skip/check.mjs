// t3-skip: the skip behaviors the prompt spells out, the button, and the visible tests still green.

import { main, npmTest } from '../lib.mjs';
import { skipChecks } from '../skip-checks.mjs';

main(async ({ work, check, measure }) => {
  await skipChecks(work, check, measure);
  await check('npm test passes', () => npmTest(work));
});
