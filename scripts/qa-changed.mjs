// Runs only the tests a change can touch.
//   node scripts/qa-changed.mjs [--base <commit>] [--all] [--list]
// A test is picked when it, or anything it imports or reads through new URL(..., import.meta.url), has changed.
// Type-only imports do not count: the type check covers them. When the change cannot be judged, everything runs.
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync,readdirSync,statSync} from 'node:fs';
import {dirname,join,relative,resolve} from 'node:path';

const root=resolve(import.meta.dirname,'..');
const posix=p=>relative(root,p).split('\\').join('/');
const walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(d,e.name)):[join(d,e.name)]);
export const allTests=()=>walk(join(root,'src')).filter(f=>/\.test\.tsx?$/.test(f)).map(posix).sort();

/** A change here may alter any test. */
const EVERYTHING=/^(package(-lock)?\.json|tsconfig[^/]*\.json|vite\.config\.\w+|scripts\/qa-[^/]+\.mjs|\.github\/workflows\/.+)$/;

/** The slow files. The engine is behind almost every import, so these run only when their own area changes
 * (the nightly full run catches what slips through). */
const SLOW=[
 {test:/\/(monasteryWalk|bernardRound)\.test\.ts$/,area:/^src\/game\/(monastery|bernard|cella|seats|freeLook|staticRayIndex)/},
 {test:/\/quests\/(board|quests|story)\.test\.ts$/,area:/^src\/game\/(quests|world)\//},
];
const outOfArea=(test,changed)=>!changed.includes(test)&&SLOW.some(s=>s.test.test(test)&&!changed.some(f=>s.area.test(f)));

const CODE=/\.(tsx?|mjs|cjs|jsx?)$/,TRIES=['','.ts','.tsx','.js','.mjs','.json','/index.ts','/index.tsx'];
const isFile=p=>existsSync(p)&&statSync(p).isFile();
const cache=new Map();
/** What a file depends on: files, or directories ending in '/'. */
function deps(file){
 let found=cache.get(file);if(found)return found;
 found=[];cache.set(file,found);
 const abs=join(root,file);if(!CODE.test(file)||!isFile(abs))return found;
 const text=readFileSync(abs,'utf8');
 const specs=[];
 // import/export ... from, bare import, import()
 for(const m of text.matchAll(/(?:^|[;\n])\s*(?:import|export)\s+(type\s+)?(?:[\w*${}\s,]+?\s+from\s+)?['"](\.[^'"]+)['"]/g))if(!m[1])specs.push(m[2]);
 for(const m of text.matchAll(/\bimport\(\s*['"](\.[^'"]+)['"]\s*\)/g))specs.push(m[1]);
 for(const m of text.matchAll(/new URL\(\s*['"](\.[^'"]*)['"]\s*,\s*import\.meta\.url/g))specs.push(m[1]);
 for(const spec of specs){
  const base=resolve(dirname(abs),spec.split('?')[0]);
  const hit=TRIES.map(e=>base+e).find(isFile);
  if(hit)found.push(posix(hit));
  else if(existsSync(base))found.push(posix(base)+'/');
  else found.push(posix(base)); // gone: still matches its own name in the list of changes
 }
 return found;
}

export function select(changed,tests=allTests()){
 const why=changed.find(f=>EVERYTHING.test(f));
 if(why)return {tests,all:why};
 const set=new Set(changed),without=changed.map(f=>f.replace(/\.(tsx?|mjs|jsx?|json)$/,''));
 const hit=d=>d.endsWith('/')?changed.some(f=>f.startsWith(d)):set.has(d)||without.includes(d);
 const touched=test=>{
  const seen=new Set([test]),queue=[test];
  while(queue.length){
   const f=queue.pop();if(set.has(f))return true;
   for(const d of deps(f)){if(hit(d))return true;if(!d.endsWith('/')&&!seen.has(d)){seen.add(d);queue.push(d);}}
  }
  return false;
 };
 const reached=tests.filter(touched);
 return {tests:reached.filter(t=>!outOfArea(t,changed)),slow:reached.filter(t=>outOfArea(t,changed)),all:null};
}

const git=(...a)=>{const r=spawnSync('git',a,{cwd:root,encoding:'utf8'});return r.status===0?r.stdout.split('\n').filter(Boolean):null;};
/** Committed since the base, plus what is not committed yet. A rename counts under both names. */
function changedSince(base){
 const diff=git('diff','--name-only','--no-renames',base),fresh=git('ls-files','--others','--exclude-standard');
 return diff&&fresh?[...new Set([...diff,...fresh])]:null;
}

if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename){
 const args=process.argv.slice(2),at=args.indexOf('--base');
 // without a base: what differs from the published main
 const base=at>=0?args[at+1]:'origin/main';
 const changed=args.includes('--all')||!base?null:changedSince(base);
 const picked=changed?select(changed):{tests:allTests(),all:args.includes('--all')?'--all':'no commit to compare with'};
 console.log(picked.all?`Running all ${picked.tests.length} test files (${picked.all}).`
  :`${changed.length} changed files -> ${picked.tests.length} of ${allTests().length} test files.`);
 if(picked.slow?.length)console.log(`Slow files outside the changed area, left to the full run: ${picked.slow.join(', ')}`);
 if(args.includes('--list')){for(const t of picked.tests)console.log('  '+t);process.exit(0);}
 if(!picked.tests.length)process.exit(0);
 const r=spawnSync(process.execPath,['--import','tsx','--test',...picked.tests],{cwd:root,stdio:'inherit'});
 process.exit(r.status??1);
}
