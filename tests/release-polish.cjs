const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('app/page.tsx','utf8');
const upgrade=JSON.parse(source.match(/upgrade\.textContent = ("(?:\\.|[^"\\])*");/)[1]);
const base=Buffer.from(source.match(/const htmlBase64 = "([^"]+)";/)[1],'base64').toString('utf8');
const part=(first,last)=>upgrade.slice(upgrade.indexOf(first),upgrade.indexOf(last));
let saveCount=0,screen=null,action=null,preview=null;
const state={introStep:2,penaltyQuests:[{name:'Weight Day'},{name:'Extreme Training',acceptedAt:1},{name:'Extreme Training',done:true}],doubleSetsDay:'2026-12-23',systemSchedule:{prayAt:1},xp:321,level:14};
const ctx=vm.createContext({state,day:()=> '2026-12-23',put:()=>saveCount++,Date,console,
 showPage:p=>{screen=p},document:{getElementById:id=>id==='blIntroContinue'?preview:{classList:{contains:()=>true}},createElement:()=>({append(){},remove(){preview=null}}),body:{append:p=>preview=p}},
 action:(...args)=>{action=args},openAfterSystemOverlay:cb=>cb(),selectedJobPaths:()=>[],activeTutorialKey:null});
vm.runInContext(part('const penalties=[','const pendingPenaltyCards=[]'),ctx);
assert(state.penaltyQuests[0].retired&&state.penaltyQuests[0].expired);
assert.equal(state.penaltyQuests[1].name,'Extra Training');assert.equal(state.penaltyQuests[2].name,'Extreme Training');
assert.equal(state.doubleSetsDay,null);assert.equal(state.xp,321);assert.equal(state.systemSchedule.prayAt,undefined);
assert(!vm.runInContext('penalties.some(p=>p[0]==="Weight Day"||p[0]==="Extreme Training")',ctx));
vm.runInContext(part('const intro=[','startPostOnboardingSequence=function'),ctx);
// allow fake DOM to return null for preview
vm.runInContext('introNext()',ctx);assert.equal(screen,'gym');assert.equal(action[0],"ARCHITECT'S WORKOUTS");assert.match(action[2],/own abilities, preferences and goals/);assert.equal(state.introStep,2);
action[4]();assert.equal(state.gymWorkoutIntroSeen,true);assert.equal(state.introStep,2);assert(preview);
assert(!upgrade.includes('When life is hard, pray.'));
assert(!upgrade.includes("state.systemSchedule={day:d,prayAt"));
assert(!base.includes('You have acquired the qualifications'));
assert.match(upgrade,/function blCanPurple\(\).*>=15/);
assert.match(upgrade,/background-blend-mode:normal,color,normal/);
console.log('PASS release polish: tutorial resumes at same step; optional migration preserves XP/history; prayer removed; purple threshold/background; original onboarding text');
