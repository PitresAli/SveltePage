import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const common='src/lib/components/CommonLightbox.svelte';
assert.ok(existsSync(common),'CommonLightbox exists');
const code=readFileSync(common,'utf8');
assert.match(code,/CommonLoadingLogo/);
assert.doesNotMatch(code,/<div class="lb-stage-tools">/);
assert.match(code,/border-radius:\s*50%/);
for(const path of ['src/routes/pictures/+page.svelte','src/routes/projects/noid/+page.svelte','src/routes/projects/interface/+page.svelte','src/lib/components/ArgoChallenges.svelte'])assert.match(readFileSync(path,'utf8'),/CommonLightbox/);
