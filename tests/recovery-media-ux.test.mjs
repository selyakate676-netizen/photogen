import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url),ts=require(process.env.RECOVERY_TYPESCRIPT||'typescript');
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
async function render(file,count){
 const row={id:'synthetic',status:'completed',style_id:'pack',result_images:['key1','key2'],created_at:'2026-10-01',requested_images_count:2};
 const db={auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from:()=>({select(){return this;},eq(){return this;},order:async()=>({data:[row]}),single:async()=>({data:row})})};
 const nil={default:()=>null};
 const deps={'next/link':{default:({href,children})=>React.createElement('a',{href},children)},'next/navigation':{redirect(){throw Error('Unexpected redirect');}},
 '@/utils/supabase/server':{createClient:async()=>db},'@/lib/photoPacks':{getPhotoPackForHistory:()=>({title:'Pack',photos:2,image:'/catalog-stand-in.jpg'})},
 '@/lib/marketingAttribution':{sanitizeAttributionSnapshot:()=>({}),attributionAnalyticsParams:()=>({})},
 '@/lib/photoshoots/api':{resultImageUrls:async()=>Array.from({length:count},(_,i)=>'https://synthetic.invalid/'+i+'.jpg')}};
 const exports={};
 const code=ts.transpileModule(fs.readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 vm.runInNewContext(code,{exports,require:n=>n==='react/jsx-runtime'?require(n):deps[n]??(n.endsWith('.css')?{default:{}}:nil),console});
 const tree=await exports.default({searchParams:Promise.resolve({}),params:Promise.resolve({id:'synthetic'})});
 return renderToStaticMarkup(tree);
}
test('lost and partial completed media notify owner and offer reupload without stock result substitution',async()=>{
 for(const count of [0,1]){
  const html=await render('src/app/account/generated/page.tsx',count);
  assert.match(html,/История заказа сохранена/);assert.match(html,/href="\/account\/profile"/);
  assert(!html.includes('/catalog-stand-in.jpg'));
 }
 const full=await render('src/app/account/generated/page.tsx',2);
 assert(!full.includes('Часть сохранённых фотографий недоступна'));
});
test('result detail preserves available results and explains missing files with profile remediation',async()=>{
 const empty=await render('src/app/dashboard/result/[id]/page.tsx',0);
 assert.match(empty,/История заказа сохранена/);assert.match(empty,/href="\/account\/profile"/);
 const partial=await render('src/app/dashboard/result/[id]/page.tsx',1);
 assert.match(partial,/Доступные результаты и история заказа сохранены/);
});
