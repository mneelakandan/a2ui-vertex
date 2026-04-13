/**
 * A2UI v0.9 Core Engine (client-side)
 * Implements: DataModel, SurfaceManager, Processor
 */

export class A2UIDataModel {
  constructor() { this._store = {}; this._subs = []; }
  get(sid, path='/') {
    const s = this._store[sid]||{}; const parts = path.replace(/^\//,'').split('/').filter(Boolean);
    return parts.reduce((o,k)=>(o&&o[k]!==undefined?o[k]:undefined),s);
  }
  update(sid, path, value) {
    if(!this._store[sid]) this._store[sid]={};
    const parts=path.replace(/^\//,'').split('/').filter(Boolean); let o=this._store[sid];
    for(let i=0;i<parts.length-1;i++){if(!o[parts[i]])o[parts[i]]={};o=o[parts[i]];}
    o[parts[parts.length-1]]=value; this._subs.forEach(f=>f({sid,path,value}));
  }
  subscribe(fn){this._subs.push(fn);return()=>{this._subs=this._subs.filter(s=>s!==fn);}}
  snapshot(sid){return this._store[sid]||{};}
}

export class A2UISurfaceManager {
  constructor(){this._surfaces={};this._subs=[];}
  create(sid,catalogId){this._surfaces[sid]={sid,catalogId,components:{},root:null};this._notify();}
  updateComponents(sid,components){
    if(!this._surfaces[sid])return;
    components.forEach(c=>{this._surfaces[sid].components[c.id]=c;});this._notify();
  }
  setRoot(sid,rootId){if(this._surfaces[sid]){this._surfaces[sid].root=rootId;this._notify();}}
  get(sid){return this._surfaces[sid]||null;}
  subscribe(fn){this._subs.push(fn);return()=>{this._subs=this._subs.filter(s=>s!==fn);}}
  _notify(){this._subs.forEach(f=>f({...this._surfaces}));}
}

export class A2UIProcessor {
  constructor(sm,dm){this.sm=sm;this.dm=dm;}
  process(msg){
    if(!msg||typeof msg!=='object') return;
    if(msg.createSurface){const{surfaceId:s,catalogId:c}=msg.createSurface;this.sm.create(s,c);}
    if(msg.updateComponents){const{surfaceId:s,components:c}=msg.updateComponents;this.sm.updateComponents(s,c);}
    if(msg.setRoot){const{surfaceId:s,componentId:c}=msg.setRoot;this.sm.setRoot(s,c);}
    if(msg.updateDataModel){const{surfaceId:s,path:p,value:v}=msg.updateDataModel;this.dm.update(s,p,v);}
  }
  processAll(msgs){msgs.forEach(m=>this.process(m));}
}

export function resolveText(spec){
  if(!spec) return '';
  if(typeof spec==='string') return spec;
  if(spec.literalString) return spec.literalString;
  return '';
}
