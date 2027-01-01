import {operators,atoms,keywords} from './notation.js';
export type Style='mixed'|'symbolic'|'english';
export interface Options {logic?:Style; keywords?:'lean'|'math'}
export interface Fragment {start:number;end:number;source:string;latex?:string;label?:string}
const own=(o:object,k:string)=>Object.hasOwn(o,k);
export function math(s:string,style:Style='mixed'):string|undefined {
 const ts=s.match(/[\p{L}\p{N}_]+|[^\s]/gu)??[]; let i=0;
 function expr(min=0):string {
  const t=ts[i++]; if(!t)throw Error();
  let a:string;
  if(t==='('){a='\\left('+expr()+'\\right)';if(ts[i++]!==')')throw Error();}
  else if(t==='¬')a=(style==='symbolic'?'\\neg ':'\\text{not }')+expr(40);
  else if(t==='∀'||t==='∃'){
   const v=ts[i++];if(!v||!(/^[A-Za-z]$/.test(v)||own(atoms,v))||ts[i++]!==',')throw Error();
   a=(style==='english'?(t==='∀'?'\\text{for all }':'\\text{there exists }'):(t==='∀'?'\\forall ':'\\exists '))+(atoms[v]??v)+',\\;'+expr();
  }
  else if(own(atoms,t))a=atoms[t];
  else if(/^[A-Za-z]$|^\d+$/.test(t))a=t;
  else throw Error();
  while(i<ts.length){
   const op=ts[i];if(!own(operators,op))break;
   const [p,tex]=operators[op];if(p<min)break;i++;
   const b=expr(p+(['^','→','∧','∨'].includes(op)?0:1));
   if(op==='/')a='\\frac{'+a+'}{'+b+'}';
   else if(op==='^')a='{'+a+'}^{'+b+'}';
   else {const w:Record<string,string>={'∧':'and','∨':'or','↔':'iff'};a+=' '+(style!=='symbolic'&&own(w,op)?'\\mathbin{\\text{'+w[op]+'}}':tex)+' '+b;}
  }return a;
 }
 try{const r=expr();return i===ts.length?r:undefined;}catch{return undefined;}
}
export function fragments(source:string,options:Options={}):Fragment[]{
 const out:Fragment[]=[];let offset=0,depth=0,inString=false;
 for(const line of source.match(/[^\n]*\n|[^\n]+$/g)??[]){
  const f:Fragment={start:offset,end:offset+line.length,source:line};offset=f.end;
  const safe=depth===0&&!inString&&!/--|\/-|"|`|«/.test(line);
  for(let j=0;j<line.length;j++){
   const pair=line.slice(j,j+2);
   if(depth){if(pair==='/-'){depth++;j++;}else if(pair==='-/'){depth--;j++;}}
   else if(inString){if(line[j]==='\\')j++;else if(line[j]==='"')inString=false;}
   else if(pair==='--')break;else if(pair==='/-'){depth++;j++;}else if(line[j]==='"')inString=true;
  }
  if(safe){
   const body=line.trim(),m=body.match(/^(.+?)\s*:= by$/),candidate=m?.[1]??body;
   if(/[=≤≥∧∨↔⊓⊔^/∀∃∈∪∩]/.test(candidate)){
    const latex=math(candidate,options.logic);
    if(latex)f.latex=latex+(m?'\\qquad\\text{:= by}':'');
   }
   if(!f.latex&&options.keywords!=='lean'){
    const k=body.match(/^([a-z]+)(?=\s|$)/)?.[1];
    if(k&&own(keywords,k))f.label=line.replace(/^(\s*)[a-z]+/,(_,indent)=>indent+keywords[k]);
   }
  }out.push(f);
 }return out;
}
export const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function html(source:string,render:(latex:string)=>string,options:Options={},css=''):string{
 const rows=fragments(source,options).map(f=>{
  let content=escapeHtml(f.label??f.source);
  if(f.latex){try{content=escapeHtml(f.source.match(/^[ \t]*/)?.[0]??'')+render(f.latex);}catch{/* literal fallback */}}
  return '<div class="line" data-start="'+f.start+'" data-end="'+f.end+'">'+content+'</div>';
 }).join('\n');
 const encoded=Array.from(new TextEncoder().encode(source),x=>x.toString(16).padStart(2,'0')).join('');
 return '<!doctype html><html lang="en"><meta charset="utf-8"><title>LeanMathView</title><style>'+css+'\nbody{max-width:80em;margin:2em auto;padding:1em}.line{white-space:pre-wrap;min-height:1.5em;font-family:monospace}</style><main>'+rows+'</main><script type="application/octet-stream" id="lean-source">'+encoded+'</script></html>';
}
export function recover(doc:string):string{
 const m=doc.match(/<script type="application\/octet-stream" id="lean-source">([0-9a-f]*)<\/script>/);
 if(!m||m[1].length%2)throw Error('Invalid source payload');
 return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(Uint8Array.from(m[1].match(/../g)??[],x=>parseInt(x,16)));
}
