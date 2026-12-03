export const kinds=['url','app','hotkey','text','folder','next','prev','back','script','chain','delay','unsupported'];
export const MAX_ARGS=32, MAX_ARG=4096;

export function checkAction(a,depth=0){
  if(!a||!kinds.includes(a.kind)||typeof a.value!=='string'||a.value.length>16384||depth>1) throw Error('action');
  if(a.kind==='chain'){if(!Array.isArray(a.steps)||a.steps.length>12) throw Error('steps'); a.steps.forEach(s=>checkAction(s,depth+1));}
  if(a.kind==='script'){
    if(a.args!==undefined&&(!Array.isArray(a.args)||a.args.length>MAX_ARGS||a.args.some(x=>typeof x!=='string'||x.length>MAX_ARG||x.includes('\0')))) throw Error('args');
    if(a.approved!==undefined&&typeof a.approved!=='boolean') throw Error('action');
  }
}

export function valid(data){
  if(!data||data.version!==1||!Array.isArray(data.profiles)||!Number.isInteger(data.columns)||data.columns<3||data.columns>16||!Number.isInteger(data.rows)||data.rows<1||data.rows>8||data.profiles.length<1||data.profiles.length>30) throw Error('structure');
  for(const p of data.profiles){
    if(typeof p.id!=='string'||typeof p.name!=='string'||p.name.length>80||!Array.isArray(p.pages)||p.pages.length<1||p.pages.length>40) throw Error('profile');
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

/** Normalizes older saves: drops dangling folder parents. Never adds data that older versions lack. */
export function migrate(data){
  for(const p of data.profiles){
    const ids=new Set(p.pages.map(x=>x.id));
    for(const page of p.pages){
      if(page.parent!==undefined&&(!ids.has(page.parent)||page.parent===page.id)) delete page.parent;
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
