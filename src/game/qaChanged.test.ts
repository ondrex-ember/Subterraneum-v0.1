import test from 'node:test';
import assert from 'node:assert/strict';
import {allTests,select} from '../../scripts/qa-changed.mjs';

const picked=(...changed:string[])=>select(changed).tests as string[];

test('QA selection: a change picks the tests that import it, and the whole set when it cannot be judged',()=>{
 assert.ok(allTests().includes('src/game/quests/story.test.ts'),'tests in every folder count');
 assert.ok(picked('src/game/musca.ts').includes('src/game/musca.test.ts'));
 assert.ok(picked('src/game/musca.ts').length<allTests().length/4);
 assert.deepEqual(picked('docs/PODZEMI.md'),[]);
 for(const f of ['package.json','vite.config.ts','.github/workflows/pages.yml','scripts/qa-changed.mjs'])assert.deepEqual(picked(f),allTests(),f);
});
test('QA selection: a changed test or a file a test reads is picked; a slow test waits for its own area',()=>{
 assert.ok(picked('qa/ulozene-hry/new.json').includes('src/game/savedGames.test.ts'));
 assert.ok(picked('src/game/quests/story.test.ts').includes('src/game/quests/story.test.ts'));
 assert.ok(!picked('src/game/engine.ts').includes('src/game/monasteryWalk.test.ts'));
 assert.ok(picked('src/game/monasteryWalk.ts').includes('src/game/monasteryWalk.test.ts'));
});
