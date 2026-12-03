import test from 'node:test';
import assert from 'node:assert/strict';
import {zipSync, strToU8} from 'fflate';
import {importStreamDeckArchive,folderId as folderIdFor} from '../src/streamdeck-import.js';

const archive = entries => zipSync(Object.fromEntries(Object.entries(entries).map(([name,value])=>[name,typeof value==='string'?strToU8(value):value])));
const action = (UUID, Settings={}, title='Action') => ({UUID,Settings,States:[{Title:title}],State:0});

test('imports a legacy Stream Deck export, including images and original settings',()=>{
  const root='ABC.sdProfile/';
  const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==','base64'));
  const bundle=archive({
    [`${root}manifest.json`]:JSON.stringify({Name:'Legacy',Actions:{'0,0':{...action('com.elgato.streamdeck.system.hotkey',{Hotkeys:[{QTKeyCode:65,KeyCtrl:true}]},'Copy'),States:[{Title:'Copy',Image:'state0.png'}]},'1,0':action('com.elgato.streamdeck.profile.rotate',{ProfileUUID:'OTHER'},'Other')}}),
    [`${root}0,0/CustomImages/state0.png`]:png
  });
  const result=importStreamDeckArchive(bundle);
  assert.equal(result.profiles[0].name,'Legacy');
  assert.equal(result.profiles[0].pages[0].keys.length,2);
  assert.ok(result.profiles[0].pages[0].keys.some(key=>key.image?.startsWith('data:image/png;base64,')));
  assert.ok(result.profiles[0].pages[0].keys.every(key=>key.elgato?.UUID));
  assert.equal(result.profiles[0].pages[0].keys[0].action.value,'Ctrl+A');
  assert.equal(result.report.unsupported,1);
});

test('imports current page manifests, safe built-ins, and preserves plugin actions',()=>{
  const root='ABC.sdProfile/';
  const page='Profiles/PAGEA/';
  const bundle=archive({
    [`${root}manifest.json`]:JSON.stringify({Name:'Live',Device:{Model:'20GBD9901'},Pages:{Pages:['unused']},Version:'2.0'}),
    [`${root}${page}manifest.json`]:JSON.stringify({Controllers:[
      {Type:'Keypad',Actions:{'0,0':action('com.elgato.streamdeck.system.website',{path:'https://example.com'},'Website'),'1,0':action('com.elgato.obsstudio.scene',{scene:'Live'},'OBS')}},
      {Type:'Encoder',Actions:{'0,0':action('com.elgato.streamdeck.system.text',{text:'Hello'},'Dial')}}
    ]})
  });
  const result=importStreamDeckArchive(bundle);
  assert.equal(result.layout,'plus');
  assert.equal(result.report.actions,3);
  assert.equal(result.report.unsupported,1);
  const keys=result.profiles[0].pages[0].keys;
  assert.deepEqual(keys.map(k=>k.pos),[0,1,8]);
  assert.deepEqual(keys.map(k=>k.action.kind),['url','unsupported','text']);
  assert.equal(keys[1].elgato.Settings.scene,'Live');
});

test('imports a backup containing nested profile archives',()=>{
  const profile=archive({'ABC.sdProfile/manifest.json':JSON.stringify({Name:'Nested',Actions:{'0,0':action('com.elgato.streamdeck.system.website',{path:'https://example.com'})}})});
  const result=importStreamDeckArchive(archive({'Profiles/Nested.streamDeckProfile':profile}));
  assert.equal(result.profiles[0].name,'Nested');
});

test('reads V3 backup image paths and encoder row coordinates',()=>{
  const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==','base64'));
  const root='ProfilesV3/ABC.sdProfile/';
  const page=`${root}Profiles/PAGE/`;
  const dial={...action('com.elgato.streamdeck.system.text',{text:'Dial'},'Dial'),Encoder:{Icon:'Images/icon.png'}};
  const bundle=archive({
    [`${root}manifest.json`]:JSON.stringify({Name:'Recent',Device:{Model:'20GBD9901'},Pages:{Pages:['PAGE']},Version:'3.0'}),
    [`${page}manifest.json`]:JSON.stringify({Name:'Main',Controllers:[{Type:'Keypad',Actions:null},{Type:'Encoder',Actions:{'0,2':dial}}]}),
    [`${page}Images/icon.png`]:png
  });
  const result=importStreamDeckArchive(bundle);
  assert.equal(result.profiles[0].pages[0].keys[0].pos,10);
  assert.ok(result.profiles[0].pages[0].keys[0].image.startsWith('data:image/png;base64,'));
});

test('rejects path traversal and missing profile archives',()=>{
  assert.throws(()=>importStreamDeckArchive(archive({'../ABC.sdProfile/manifest.json':'{}'})),/archive-path/);
  assert.throws(()=>importStreamDeckArchive(archive({'other.json':'{}'})),/no-profiles/);
});

test('imports folders (openchild/backtoparent) as sub-grids and page navigation as next/prev',()=>{
  const root='ABC.sdProfile/';
  const childUuid='11111111-2222-3333-4444-555555555555';
  const childDir=folderIdFor(childUuid);
  const bundle=archive({
    [`${root}manifest.json`]:JSON.stringify({Name:'F',Device:{Model:'20GAA9901'},Pages:{Pages:['aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000002']}}),
    [`${root}Profiles/${folderIdFor('aaaaaaaa-0000-0000-0000-000000000001')}/manifest.json`]:JSON.stringify({Name:'P1',Controllers:[{Type:'Keypad',Actions:{'0,0':action('com.elgato.streamdeck.profile.openchild',{ProfileUUID:childUuid},'Dir'),'1,0':action('com.elgato.streamdeck.page.next',{},'N')}}]}),
    [`${root}Profiles/${folderIdFor('aaaaaaaa-0000-0000-0000-000000000002')}/manifest.json`]:JSON.stringify({Name:'P2',Controllers:[{Type:'Keypad',Actions:{'0,0':action('com.elgato.streamdeck.page.previous',{},'P')}}]}),
    [`${root}Profiles/${childDir}/manifest.json`]:JSON.stringify({Name:'Child',Controllers:[{Type:'Keypad',Actions:{'0,0':action('com.elgato.streamdeck.profile.backtoparent',{},'Back')}}]})
  });
  const {profiles}=importStreamDeckArchive(bundle);
  const pages=profiles[0].pages;
  assert.equal(pages.length,3);
  const child=pages.find(p=>p.name==='Child');
  const [p1,p2]=pages;
  assert.equal(p1.name,'P1');
  assert.equal(child.parent,p1.id);
  assert.deepEqual(p1.keys.find(k=>k.pos===0).action,{kind:'folder',value:child.id});
  assert.equal(p1.keys.find(k=>k.pos===1).action.kind,'next');
  assert.equal(p2.keys[0].action.kind,'prev');
  assert.equal(child.keys[0].action.kind,'back');
});
