import test from 'node:test';
import assert from 'node:assert/strict';
import {valid,migrate,stepPage,navigate,checkAction,scriptsIn,stripApprovals,reconcileApprovals,parseArgs,canAddPages,pruneFolders,loadSave,SAVE_KEY,LEGACY_KEY,VERSION} from '../src/deck.js';

const key=(pos,action)=>({pos,label:'k',icon:'',color:'#6385ff',action});
const profile=()=>({id:'p',name:'P',pages:[{id:'a',name:'A',keys:[]},{id:'b',name:'B',keys:[]},{id:'f',name:'F',parent:'a',keys:[]}]});

test('migrates a legacy save (no parent, no new kinds) unchanged and valid',()=>{
  const legacy={version:1,lang:'fr',columns:5,rows:3,virtualModel:'mk2',profiles:[{id:'p',name:'Défaut',pages:[{id:'a',name:'Accueil',keys:[key(0,{kind:'folder',value:'a'}),key(1,{kind:'chain',value:'',steps:[{kind:'delay',value:'5'}]})]}]}]};
  const before=JSON.stringify(legacy);
  const out=migrate(valid(legacy));
  assert.equal(out.version,2);
  assert.equal(JSON.stringify({...out,version:1}),before);
});
test('migrate repairs dangling or self parents and never leaves only folders',()=>{
  const d={version:1,columns:5,rows:3,profiles:[{id:'p',name:'P',pages:[{id:'a',name:'A',parent:'zzz',keys:[]},{id:'b',name:'B',parent:'b',keys:[]}]},{id:'q',name:'Q',pages:[{id:'x',name:'X',parent:'y',keys:[]},{id:'y',name:'Y',parent:'x',keys:[]}]}]};
  migrate(d);
  assert.ok(d.profiles[0].pages.every(p=>!p.parent));
  assert.ok(d.profiles[1].pages.some(p=>!p.parent));
});
test('migrate breaks parent cycles even when a top-level page exists',()=>{
  const d={version:1,columns:5,rows:3,profiles:[{id:'p',name:'P',pages:[{id:'t',name:'T',keys:[]},{id:'x',name:'X',parent:'y',keys:[]},{id:'y',name:'Y',parent:'x',keys:[]},{id:'z',name:'Z',parent:'y',keys:[]}]}]};
  migrate(d);
  const pages=d.profiles[0].pages;
  for(const pg of pages){const seen=new Set();let c=pg;while(c&&c.parent){assert.ok(!seen.has(c.id),'cycle');seen.add(c.id);c=pages.find(x=>x.id===c.parent)}}
});
test('next/prev wrap over top-level pages and skip folders',()=>{
  const p=profile();
  assert.equal(stepPage(p,'a',1),'b');
  assert.equal(stepPage(p,'b',1),'a');
  assert.equal(stepPage(p,'a',-1),'b');
  assert.equal(stepPage(p,'f',1),'b');
  assert.equal(stepPage(p,'a',-5),'b');
});
test('folder opens a sub-grid and back returns; plain page jumps keep no stack',()=>{
  const p=profile();
  let s=navigate(p,{pageId:'a',stack:[]},{kind:'folder',value:'f'});
  assert.deepEqual(s,{pageId:'f',stack:['a']});
  s=navigate(p,s,{kind:'back',value:''});
  assert.deepEqual(s,{pageId:'a',stack:[]});
  assert.deepEqual(navigate(p,{pageId:'a',stack:[]},{kind:'folder',value:'b'}),{pageId:'b',stack:[]});
  assert.equal(navigate(p,{pageId:'f',stack:[]},{kind:'back',value:''}).pageId,'a');
  assert.equal(navigate(p,{pageId:'b',stack:[]},{kind:'back',value:''}).pageId,'a');
  assert.throws(()=>navigate(p,{pageId:'a',stack:[]},{kind:'folder',value:'nope'}));
});
test('script actions validate their separate arguments',()=>{
  checkAction({kind:'script',value:'/bin/echo',args:['a b','$(x)','é']});
  assert.throws(()=>checkAction({kind:'script',value:'/x',args:'a b'}));
  assert.throws(()=>checkAction({kind:'script',value:'/x',args:[1]}));
  assert.throws(()=>checkAction({kind:'script',value:'/x',args:['a\0b']}));
  assert.throws(()=>checkAction({kind:'script',value:'/x',args:Array(33).fill('a')}));
  assert.throws(()=>checkAction({kind:'script',value:'/x',args:['a'.repeat(4097)]}));
  assert.throws(()=>checkAction({kind:'script',value:'/x',approved:'yes'}));
});
test('imported scripts, even inside chains, lose approval',()=>{
  const d={version:1,columns:5,rows:3,profiles:[{id:'p',name:'P',pages:[{id:'a',name:'A',keys:[
    key(0,{kind:'script',value:'/bin/ls',approved:true}),
    key(1,{kind:'chain',value:'',steps:[{kind:'script',value:'/bin/ls',args:['-l'],approved:true}]})]}]}]};
  assert.equal(scriptsIn(d).length,2);
  stripApprovals(valid(d));
  assert.ok(scriptsIn(d).every(a=>a.approved===false));
});

const script=(value,args=[],approved=false)=>({kind:'script',value,args,approved});
test('editing a key keeps the original approval when path and args are unchanged, else asks',()=>{
  let asked=0;const ask=()=>{asked++;return true};
  const old=script('/bin/ls',['-l'],false);
  let n=script('/bin/ls',['-l'],true);reconcileApprovals(old,n,ask);
  assert.equal(n.approved,false);assert.equal(asked,0);
  n=script('/bin/ls',['-la'],false);reconcileApprovals(old,n,ask);
  assert.equal(n.approved,true);assert.equal(asked,1);
  n=script('/bin/ls',['-la']);reconcileApprovals(old,n,()=>false);
  assert.equal(n.approved,false);
  const oldOk=script('/bin/ls',[],true);
  n=script('/bin/ls',[],false);reconcileApprovals(oldOk,n,ask);
  assert.equal(n.approved,true);assert.equal(asked,1);
  n=script('/bin/rm',[],true);reconcileApprovals(oldOk,n,()=>false);
  assert.equal(n.approved,false);
  n=script('/bin/ls',[],true);reconcileApprovals(undefined,n,()=>false);
  assert.equal(n.approved,false);
});
test('reconcile handles chain steps by position',()=>{
  const old={kind:'chain',value:'',steps:[script('/a',[],false),script('/b',[],true)]};
  const n={kind:'chain',value:'',steps:[script('/a',[],true),script('/b',['x'],true)]};
  const asked=[];reconcileApprovals(old,n,s=>{asked.push(s.value);return false});
  assert.deepEqual(asked,['/b']);
  assert.equal(n.steps[0].approved,false);assert.equal(n.steps[1].approved,false);
});
test('parseArgs keeps inner empty lines and drops only the last empty one',()=>{
  assert.deepEqual(parseArgs(''),[]);
  assert.deepEqual(parseArgs('a\n'),['a']);
  assert.deepEqual(parseArgs('a\n\nb'),['a','','b']);
  assert.deepEqual(parseArgs('\na'),['','a']);
  assert.deepEqual(parseArgs('a\r\nb'),['a','b']);
});
test('page limit of 40 is enforced before and valid never accepts 41',()=>{
  const pg=n=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'x',keys:[]}));
  assert.ok(canAddPages({pages:pg(39)},1));
  assert.ok(!canAddPages({pages:pg(40)},1));
  assert.ok(!canAddPages({pages:pg(39)},2));
  const d={version:2,columns:5,rows:3,profiles:[{id:'p',name:'P',pages:pg(41)}]};
  assert.throws(()=>valid(d));
});
test('pruneFolders removes unreferenced empty folders and detaches non-empty ones',()=>{
  const mk=()=>({id:'p',name:'P',pages:[
    {id:'a',name:'A',keys:[key(0,{kind:'folder',value:'f1'})]},
    {id:'f1',name:'F1',parent:'a',keys:[{...key(0,{kind:'back',value:''})},key(1,{kind:'folder',value:'f2'})]},
    {id:'f2',name:'F2',parent:'f1',keys:[key(0,{kind:'back',value:''})]},
    {id:'g',name:'G',parent:'a',keys:[key(0,{kind:'back',value:''})]},
    {id:'h',name:'H',parent:'a',keys:[key(0,{kind:'back',value:''}),key(1,{kind:'text',value:'hi'})]},
    {id:'i',name:'I',parent:'h',keys:[key(0,{kind:'back',value:''})]}]});
  const p=mk();pruneFolders(p);
  assert.deepEqual(p.pages.map(x=>x.id).sort(),['a','f1','f2','h'].sort());
  assert.equal(p.pages.find(x=>x.id==='h').parent,undefined);
  const q=mk();q.pages[0].keys=[];pruneFolders(q);
  assert.deepEqual(q.pages.map(x=>x.id).sort(),['a','f1','h']);
  assert.equal(q.pages.find(x=>x.id==='f1').parent,undefined);
  assert.ok(q.pages.every(x=>!x.parent||q.pages.some(y=>y.id===x.parent)));
});
const mem=o=>({getItem:k=>o[k]??null});
const v1=()=>({version:1,lang:'fr',columns:5,rows:3,virtualModel:'mk2',profiles:[{id:'p',name:'P',pages:[{id:'a',name:'A',keys:[]}]}]});
test('save format v2: reads v2, falls back to v1 (migrated) and never needs to touch v1',()=>{
  assert.equal(VERSION,2);assert.equal(SAVE_KEY,'decklight-v2');assert.equal(LEGACY_KEY,'decklight-v1');
  const raw1=JSON.stringify(v1());
  const s={[LEGACY_KEY]:raw1};
  const d=loadSave(mem(s));
  assert.equal(d.version,2);assert.equal(s[LEGACY_KEY],raw1);
  const d2=v1();d2.version=2;d2.lang='en';
  assert.equal(loadSave(mem({[SAVE_KEY]:JSON.stringify(d2),[LEGACY_KEY]:raw1})).lang,'en');
  assert.equal(loadSave(mem({[SAVE_KEY]:'garbage',[LEGACY_KEY]:raw1})).lang,'fr');
  assert.equal(loadSave(mem({})),null);
  assert.equal(loadSave(mem({[SAVE_KEY]:'{"version":3}'})),null);
});
test('valid accepts v1 and v2 only',()=>{
  assert.ok(valid(v1()));
  const d=v1();d.version=2;assert.ok(valid(d));
  d.version=3;assert.throws(()=>valid(d));
});
