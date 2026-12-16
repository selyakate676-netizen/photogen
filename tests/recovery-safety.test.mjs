import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ts = require(process.env.RECOVERY_TYPESCRIPT || 'typescript');
function load(file, deps) {
  deps = { '@/lib/safe-error-log': file === 'src/lib/safe-error-log.ts' ? undefined : load('src/lib/safe-error-log.ts', {}), ...deps };
  const code = ts.transpileModule(fs.readFileSync(new URL('../'+file, import.meta.url),'utf8'),
    {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports={};
  class NR extends Response {
    static json(body,init){return Response.json(body,init);}
    static redirect(url,init){return new Response(null,{...(typeof init==='number'?{status:init}:init),status:typeof init==='number'?init:init?.status??307,headers:{...init?.headers,Location:String(url)}});}
  }
  vm.runInNewContext(code,{exports,require:n=>n==='next/server'?{NextResponse:NR}:deps[n]??(()=>{throw Error('Unexpected import '+n);})(),Response,Request,URL,AbortSignal,process:{env:{NEXT_PUBLIC_SITE_URL:'https://photogenlab.ru',NODE_ENV:'production'}},console});
  return exports;
}
test('foreign and anonymous mutation requests never reach writes or S3, both directions',async()=>{
  for(const user of [null,{id:'test1'},{id:'test2'}]) for(const [file,method] of [
    ['[personaId]/route.ts','PATCH'],['[personaId]/route.ts','DELETE'],
    ['[personaId]/photos/[photoId]/route.ts','DELETE'],['[personaId]/photos/reorder/route.ts','PUT'],['[personaId]/default/route.ts','POST']]){
    let calls=0;const danger=()=>{calls++;throw Error('Mutation reached');};
    const deps={'@/lib/personas/api':{authenticatedDb:async()=>({user,db:{from:danger,rpc:danger}}),ownsPersona:async()=>false,ownsPersonaPhoto:async()=>false,UUID_RE:/^[a-f0-9-]{36}$/,deletePrivateObjects:danger}};
    const route=load('src/app/api/personas/'+file,deps);
    const res=await route[method](new Request('https://photogenlab.ru/',{method}),{params:Promise.resolve({personaId:'11111111-1111-4111-8111-111111111111',photoId:'22222222-2222-4222-8222-222222222222'})});
    assert.equal(res.status,user?404:401);assert.equal(calls,0);
  }
});
test('missing references block, transient storage errors fail closed',async()=>{
  let outcome='ok',calls=0;
  const media=load('src/lib/storage-availability.ts',{'@aws-sdk/client-s3':{HeadObjectCommand:class{constructor(x){this.input=x;}}},'@/lib/s3':{s3Client:{send:async()=>{calls++;if(outcome==='missing')throw {$metadata:{httpStatusCode:404}};if(outcome==='error')throw {$metadata:{httpStatusCode:403}};}}},'@/lib/env':{getS3BucketName:()=> 'test'}});
  assert.equal(await media.privateObjectAvailable('personas/test/photo.png'),true);
  outcome='missing';assert.equal(await media.privateObjectAvailable('personas/test/photo.png'),false);
  await assert.rejects(media.requireAvailableReferences(['personas/test/photo.png']),/REFERENCE_MEDIA_UNAVAILABLE/);
  outcome='error';await assert.rejects(media.privateObjectAvailable('personas/test/photo.png'),/STORAGE_CHECK_UNAVAILABLE/);
  const before=calls;assert.equal(await media.privateObjectAvailable('https://evil.example/x'),false);assert.equal(calls,before);
  await assert.rejects(media.requireAvailableReferences([]),/REFERENCE_MEDIA_UNAVAILABLE/);
});
test('confirmation GET does not consume token; POST checks origin and verifies once',async()=>{
  let calls=0;
  const route=load('src/app/auth/confirm/route.ts',{'@/utils/supabase/server':{createClient:async()=>({auth:{verifyOtp:async()=>{calls++;return {error:null};}}})},'@/lib/auth/callback-origin':{callbackOrigin:()=> 'https://photogenlab.ru'}});
  const hash='a'.repeat(64);
  const get=await route.GET(new Request('https://photogenlab.ru/auth/confirm?token_hash='+hash));
  assert.equal(get.status,200);assert.equal(calls,0);assert.equal(get.headers.get('referrer-policy'),'origin');
  assert.match(await get.text(), /form method="post" action="\/auth\/confirm"/);
  const nginx=fs.readFileSync(new URL('../ops/recovery/nginx.conf',import.meta.url),'utf8');
  // The method guard contains a brace: inspect through the include instead.
  assert.match(nginx.split('location = /auth/confirm {')[1].split('include ')[0], /add_header Referrer-Policy origin always/);
  assert.match(nginx.split('location = /auth/confirm {')[1].split('include ')[0], /proxy_hide_header Referrer-Policy/);
  const req=origin=>new Request('https://photogenlab.ru/auth/confirm',{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded'},body:'token_hash='+hash});
  assert.equal((await route.POST(req('https://evil.example'))).status,403);assert.equal(calls,0);
  for(const origin of ['null','https://www.photogenlab.ru','http://photogenlab.ru']) {
    assert.equal((await route.POST(req(origin))).status,403);assert.equal(calls,0);
  }
  const absent=new Request('https://photogenlab.ru/auth/confirm',{method:'POST',headers:{'referer':'https://photogenlab.ru/','x-forwarded-host':'photogenlab.ru','x-forwarded-proto':'https'},body:'token_hash='+hash});
  assert.equal((await route.POST(absent)).status,403);assert.equal(calls,0);
  const post=await route.POST(req('https://photogenlab.ru'));assert.equal(post.status,303);assert.equal(calls,1);assert.equal(new URL(post.headers.get('location')).origin,'https://photogenlab.ru');
});
test('logout uses canonical 303, handles signout failure, invalidates layout',async()=>{
  let fail=false,revalidated=0;
  const route=load('src/app/auth/signout/route.ts',{'@/utils/supabase/server':{createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:'test'}}}),signOut:async()=>({error:fail?{}:null})}})},'next/cache':{revalidatePath:()=>{revalidated++;}},'@/lib/auth/callback-origin':{callbackOrigin:()=> 'https://photogenlab.ru'}});
  const r=await route.POST(new Request('http://localhost:3001/auth/signout',{method:'POST',headers:{'x-forwarded-host':'evil.example'}}));assert.equal(r.status,303);assert.equal(r.headers.get('location'),'https://photogenlab.ru/login');assert.equal(revalidated,1);
  fail=true;assert.equal((await route.POST(new Request('https://photogenlab.ru/auth/signout',{method:'POST'}))).status,503);
});

test('missing reference blocks payment creation before service client or RPC',async()=>{
  let writes=0;
  const chain={select(){return chain;},eq(){return chain;},single:async()=>({data:{id:'test',persona_snapshot:{photos:['personas/test/missing.png']}},error:null})};
  const route=load('src/app/api/payments/cloudpayments/create/route.ts',{
    '@/lib/env':{getCloudPaymentsPublicId:()=>{writes++;throw Error();}},
    '@/lib/payments/cloudpayments-gate':{isCloudPaymentsRubCheckoutAllowed:()=>true},
    '@/utils/supabase/admin':{createServiceRoleClient:()=>{writes++;throw Error();}},
    '@/utils/supabase/server':{createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:'test'}}})},from:()=>chain})},
    '@/lib/legal/consents':{REQUIRED_ORDER_CONSENTS:[]},
    '@/lib/legal/server':{requireCurrentConsents:async()=>{}},
    '@/lib/storage-availability':{snapshotReferenceKeys:()=>['personas/test/missing.png'],requireAvailableReferences:async()=>{throw new Error('REFERENCE_MEDIA_UNAVAILABLE');}},
  });
  const r=await route.POST(new Request('https://photogenlab.ru/api/payments/cloudpayments/create',{method:'POST',body:JSON.stringify({photoshootId:'test'})}));
  assert.equal(r.status,409);assert.equal(writes,0);
});
