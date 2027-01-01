#!/usr/bin/env node
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
import {html,recover,type Style} from './core.js';
const [mode,input,output,logic='mixed',keywords='math']=process.argv.slice(2);
if(!input||!output||!['render','recover'].includes(mode)||!['mixed','symbolic','english'].includes(logic)||!['math','lean'].includes(keywords))throw Error('Usage: leanmathview render|recover INPUT OUTPUT [mixed|symbolic|english] [math|lean]');
const source=readFileSync(input,'utf8');
if(mode==='recover')writeFileSync(output,recover(source));
else{
 const require=createRequire(import.meta.url),katex=require('katex');
 const path=require.resolve('katex/dist/katex.min.css');
 const css=readFileSync(path,'utf8').replace(/url\((fonts\/[^)]+)\)/g,(_,p:string)=>'url(data:font/'+p.split('.').pop()+';base64,'+readFileSync(join(dirname(path),p)).toString('base64')+')');
 writeFileSync(output,html(source,x=>katex.renderToString(x,{throwOnError:true,trust:false}),{logic:logic as Style,keywords:keywords as 'math'|'lean'},css));
}
