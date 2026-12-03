import test from 'node:test';
import assert from 'node:assert/strict';
import {valid,migrate,stepPage,navigate,checkAction,scriptsIn,stripApprovals} from '../src/deck.js';

const key=(pos,action)=>({pos,label:'k',icon:'',color:'#6385ff',action});
const profile=()=>({id:'p',name:'P',pages:[{id:'a',name:'A',keys:[]},{id:'b',name:'B',keys:[]},{id:'f',name:'F',parent:'a',keys:[]}]});

test('migrates a legacy save (no parent, no new kinds) unchanged and valid',()=>{
  const legacy={version:1,lang:'fr',columns:5,rows:3,virtualModel:'mk2',profiles:[{id:'p',name:'Défaut',pages:[{id:'a',name:'Accueil',keys:[key(0,{kind:'folder',value:'a'}),key(1,{kind:'chain',value:'',steps:[{kind:'delay',value:'5'}]})]}]}]};
  const before=JSON.stringify(legacy);
  assert.equal(JSON.stringify(migrate(valid(legacy))),before);
});
test('migrate repairs dangling or self parents and never leaves only folders',()=>{
  const d={version:1,columns:5,rows:3,profiles:[{id:'p',name:'P',pages:[{id:'a',name:'A',parent:'zzz',keys:[]},{id:'b',name:'B',parent:'b',keys:[]}]},{id:'q',name:'Q',pages:[{id:'x',name:'X',parent:'y',keys:[]},{id:'y',name:'Y',parent:'x',keys:[]}]}]};
  migrate(d);
  assert.ok(d.profiles[0].pages.every(p=>!p.parent));
  assert.ok(d.profiles[1].pages.some(p=>!p.parent));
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
