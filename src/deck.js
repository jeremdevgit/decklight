export const kinds=['url','app','hotkey','text','folder','next','prev','back','script','chain','delay','unsupported'];
export const MAX_ARGS=32, MAX_ARG=4096, MAX_PAGES=40;
export const VERSION=2, SAVE_KEY='decklight-v2', LEGACY_KEY='decklight-v1';

export function checkAction(a,depth=0){
  if(!a||!kinds.includes(a.kind)||typeof a.value!=='string'||a.value.length>16384||depth>1) throw Error('action');
  if(a.kind==='chain'){if(!Array.isArray(a.steps)||a.steps.length>12) throw Error('steps'); a.steps.forEach(s=>checkAction(s,depth+1));}
  if(a.kind==='script'){
    if(a.args!==undefined&&(!Array.isArray(a.args)||a.args.length>MAX_ARGS||a.args.some(x=>typeof x!=='string'||x.length>MAX_ARG||x.includes('\0')))) throw Error('args');
    if(a.approved!==undefined&&typeof a.approved!=='boolean') throw Error('action');
  }
}

export function valid(data){
  if(!data||![1,2].includes(data.version)||!Array.isArray(data.profiles)||!Number.isInteger(data.columns)||data.columns<3||data.columns>16||!Number.isInteger(data.rows)||data.rows<1||data.rows>8||data.profiles.length<1||data.profiles.length>30) throw Error('structure');
  for(const p of data.profiles){
    if(typeof p.id!=='string'||typeof p.name!=='string'||p.name.length>80||!Array.isArray(p.pages)||p.pages.length<1||p.pages.length>MAX_PAGES) throw Error('profile');
    for(const page of p.pages){
      if(typeof page.id!=='string'||typeof page.name!=='string'||page.name.length>80||!Array.isArray(page.keys)||page.keys.length>128||page.parent!==undefined&&typeof page.parent!=='string') throw Error('page');
      for(const item of page.keys){
        if(!Number.isInteger(item.pos)||item.pos<0||item.pos>=128||typeof item.label!=='string'||item.label.length>80||typeof item.icon!=='string'||item.icon.length>8||typeof item.color!=='string'||!/^#[0-9a-fA-F]{6}$/.test(item.color)||item.image&&(typeof item.image!=='string'||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(item.image)||item.image.length>170000)) throw Error('key');
        checkAction(item.action);
      }
    }
  }
  return data;
}

/** Normalizes older saves (v1 becomes v2): drops dangling or cyclic folder parents. Never adds data that older versions lack. */
export function migrate(data){
  data.version=VERSION;
  for(const p of data.profiles){
    const ids=new Set(p.pages.map(x=>x.id));
    for(const page of p.pages){
      if(page.parent!==undefined&&(!ids.has(page.parent)||page.parent===page.id)) delete page.parent;
    }
    // climb each chain; the first page whose parent was already visited closes a cycle: cut it there
    const byId=new Map(p.pages.map(x=>[x.id,x]));
    for(const start of p.pages){
      const seen=new Set([start.id]);
      for(let c=start;c.parent!==undefined;){
        if(seen.has(c.parent)){delete c.parent;break}
        seen.add(c.parent);c=byId.get(c.parent);
      }
    }
    // a profile made only of folders would leave no top-level page
    if(p.pages.every(x=>x.parent)) delete p.pages[0].parent;
  }
  return data;
}

export const topPages=profile=>profile.pages.filter(p=>!p.parent);

/** Page reached from `pageId` by moving `delta` steps among top-level pages (wraps). */
export function stepPage(profile,pageId,delta){
  const list=topPages(profile);
  if(!list.length) return pageId;
  let i=list.findIndex(p=>p.id===pageId);
  if(i<0){const cur=profile.pages.find(p=>p.id===pageId);i=Math.max(0,list.findIndex(p=>p.id===cur?.parent));}
  return list[(i+delta+list.length*(1+Math.abs(delta)))%list.length].id;
}

/** Navigation reducer: state={pageId,stack}. Returns the new state, or the same state if the action does not navigate. */
export function navigate(profile,state,action){
  const exists=id=>profile.pages.some(p=>p.id===id);
  if(action.kind==='folder'){
    if(!exists(action.value)) throw Error('Page missing');
    const target=profile.pages.find(p=>p.id===action.value);
    const stack=target.parent?[...state.stack,state.pageId].slice(-40):[];
    return {pageId:target.id,stack};
  }
  if(action.kind==='next'||action.kind==='prev') return {pageId:stepPage(profile,state.pageId,action.kind==='next'?1:-1),stack:[]};
  if(action.kind==='back'){
    const stack=[...state.stack];
    while(stack.length){const id=stack.pop();if(exists(id)) return {pageId:id,stack};}
    const cur=profile.pages.find(p=>p.id===state.pageId);
    const parent=cur?.parent&&exists(cur.parent)?cur.parent:topPages(profile)[0]?.id||state.pageId;
    return {pageId:parent,stack:[]};
  }
  return state;
}

export function walkActions(data,fn){
  for(const p of data.profiles) for(const pg of p.pages) for(const k of pg.keys){
    fn(k.action,k,p,pg);
    if(k.action.kind==='chain') for(const s of k.action.steps||[]) fn(s,k,p,pg);
  }
}
export const scriptsIn=data=>{const out=[];walkActions(data,a=>{if(a.kind==='script')out.push(a)});return out};
/** Scripts coming from a file must never run until the user explicitly approves them. */
export function stripApprovals(data){walkActions(data,a=>{if(a.kind==='script')a.approved=false});return data}

/** Compares two script actions by what actually runs. */
const sameScript=(a,b)=>a.value===b.value&&JSON.stringify(a.args||[])===JSON.stringify(b.args||[]);
const scriptSlots=a=>a?[a,...(a.kind==='chain'?a.steps||[]:[])]:[];

/** Sets `approved` on every script of `next` (main action then chain steps, matched by position).
 *  An unchanged path and arguments keep the previous state; anything else needs `ask(script)` to return true. */
export function reconcileApprovals(prev,next,ask){
  const before=scriptSlots(prev),after=scriptSlots(next);
  after.forEach((x,i)=>{
    if(x.kind!=='script') return;
    const o=before[i];
    if(o&&o.kind==='script'&&sameScript(o,x)) x.approved=o.approved===true;
    else x.approved=ask(x)===true;
  });
  return next;
}

/** One argument per line; inner empty lines are kept as empty arguments, only the last empty line is dropped. */
export function parseArgs(text){
  const lines=String(text).replace(/\r\n?/g,'\n').split('\n');
  if(lines[lines.length-1]==='') lines.pop();
  return lines;
}

export const canAddPages=(profile,n=1)=>profile.pages.length+n<=MAX_PAGES;

/** Folders no key leads to any more are cleaned up: empty ones (only a back key) are deleted,
 *  others are detached (parent removed) so they become ordinary top-level pages and keep their keys. */
export function pruneFolders(profile){
  for(let guard=0;guard<=MAX_PAGES;guard++){
    const reach=new Set(profile.pages.filter(p=>!p.parent).map(p=>p.id));
    for(let grew=true;grew;){
      grew=false;
      for(const p of profile.pages) if(reach.has(p.id)) for(const k of p.keys)
        for(const a of scriptSlots(k.action)) if(a.kind==='folder'&&!reach.has(a.value)&&profile.pages.some(x=>x.id===a.value&&x.parent)){reach.add(a.value);grew=true}
    }
    const lost=profile.pages.filter(p=>p.parent&&!reach.has(p.id));
    if(!lost.length) return profile;
    const empty=p=>p.keys.every(k=>k.action.kind==='back');
    const gone=lost.filter(empty);
    if(gone.length) profile.pages=profile.pages.filter(p=>!gone.includes(p));
    else delete lost[0].parent;
    for(const p of profile.pages) if(p.parent&&!profile.pages.some(x=>x.id===p.parent)) delete p.parent;
  }
  return profile;
}

/** Reads the current save (v2), else the v1 save of earlier versions (left untouched). Returns null if none is usable. */
export function loadSave(storage,check=valid){
  for(const key of [SAVE_KEY,LEGACY_KEY]){
    try{const raw=storage.getItem(key);if(raw) return migrate(check(JSON.parse(raw)))}catch{}
  }
  return null;
}
