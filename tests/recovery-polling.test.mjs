import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const ts=createRequire(import.meta.url)(process.env.RECOVERY_TYPESCRIPT || 'typescript');
function load(file,env={},deps={}) {
 const exports={};
 const code=ts.transpileModule(fs.readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(code,{exports,process:{env},require:n=>{if(n==='@/lib/safe-error-log')return load('src/lib/safe-error-log.ts');if(!(n in deps))throw Error('Unexpected import '+n);return deps[n];},
  Buffer,Response,Request,URL,AbortSignal,setTimeout,clearTimeout,fetch:()=>{throw Error('Unmocked network');},console});
 return exports;
}
const user='11111111-1111-4111-8111-111111111111',order='22222222-2222-4222-8222-222222222222';
const env={RECOVERY_GENERATION_MODE:'approved-polling-v1',RECOVERY_GENERATION_USER_ID:user,RECOVERY_GENERATION_PHOTOSHOOT_ID:order};
function fixture(mode='ok') {
 const runner=load('src/lib/ai/recovery-polling.ts');
 const events=[],ids=[],saved=[];let creates=0,claimed=false;
 const provider=load('src/lib/ai/image-generation-provider.ts');
 const deps={pollMs:0,deadlineMs:1000,requestMs:100,
  claim:async()=>{if(claimed)return false;claimed=true;return true;},
  prepare:async()=>[{},{}],
  recordPrediction:async xs=>{events.push('record');ids.splice(0,ids.length,...xs);if(mode==='record-fail')throw Error('DB');},
  diagnosticId:()=>{},
  saveResult:async(output,i,signal)=>{
   events.push('save');const urls=provider.normalizeReplicateOutputUrls(output);
   assert.equal(urls.length,1);assert(!signal.aborted);
   const r=await provider.downloadReplicateImage(urls[0],async()=>new Response(new Uint8Array([255,216,255]),{headers:{'content-type':'image/jpeg'}}));
   assert.equal(r.buffer.length,3);saved.push(`photoshoots/generations/${order}/recovery/result_${i}.jpg`);return saved.at(-1);
  },
  complete:async keys=>{events.push('complete');assert.equal(keys.length,2);},
  fetcher:async(url,init)=>{
   assert.equal(init.redirect,'error');assert(init.signal);assert(!init.signal.aborted);
   if(init.method==='POST'){
    creates++;events.push('create');const body=JSON.parse(init.body);
    assert.deepEqual(Object.keys(body),['input']); // no webhook, no SDK.
    if(mode==='429')return new Response('',{status:429});
    if(mode==='5xx')return new Response('',{status:503});
    if(mode==='ambiguous')throw Error('Connection lost after send');
    if(mode==='malformed')return Response.json({status:'processing'});
    return Response.json({id:'p'+creates,status:'processing'});
   }
   assert.equal(ids.at(-1),'p'+creates);events.push('poll');
   if(mode==='timeout'){await new Promise(r=>setTimeout(r,150));throw Error('late response');}
   return Response.json({id:'p'+creates,status:mode==='failed'?'failed':'succeeded',output:'https://replicate.delivery/test/result.jpg'});
  }};
 return {run:()=>runner.runRecoveryPolling('synthetic',deps),deps,events,ids,saved,get creates(){return creates;}};
}
test('recovery requires exact mode, account and order; forbidden credentials rejected',()=>{
 assert.equal(load('src/lib/ai/recovery-polling.ts').recoveryPollingTarget(),null);
 for(const bad of [{...env,RECOVERY_GENERATION_MODE:'yes'},{...env,RECOVERY_GENERATION_PHOTOSHOOT_ID:''},{...env,CLOUDPAYMENTS_API_SECRET:'synthetic'},{...env,REPLICATE_WEBHOOK_SIGNING_SECRET:'synthetic'}])
  assert.throws(()=>load('src/lib/ai/recovery-polling.ts',bad).recoveryPollingTarget());
 assert.throws(()=>load('src/lib/ai/recovery-polling.ts',env).requireRecoveryTarget('other',order));
});
test('two creates, persisted IDs before poll, real output parser/download, two saves then complete; claim prevents redispatch',async()=>{
 const f=fixture();const result=await f.run();assert.equal(f.creates,2);assert.equal(result.resultImages.length,2);
 assert.deepEqual(f.events,['create','record','poll','save','create','record','poll','save','complete']);
 assert.equal((await f.run()).claimed,false);assert.equal(f.creates,2);
});
test('429, 5xx, ambiguous and malformed CREATE never retry or complete',async()=>{
 for(const mode of ['429','5xx','ambiguous','malformed']){const f=fixture(mode);await assert.rejects(f.run());assert.equal(f.creates,1);assert(!f.events.includes('complete'));}
});
test('failed prediction and DB persistence failure stop before second CREATE; ID retained',async()=>{
 for(const mode of ['failed','record-fail']){const f=fixture(mode);await assert.rejects(f.run());assert.equal(f.creates,1);assert.equal(f.ids[0],'p1');}
});
test('request timeout and overall deadline stop before second CREATE',async()=>{
 for(const deadline of [false,true]){const f=fixture('timeout');f.deps.requestMs=deadline?500:10;f.deps.deadlineMs=deadline?10:1000;
  await assert.rejects(f.run());assert.equal(f.creates,1);assert(!f.events.includes('complete'));}
});
test('wrong count and save/finish failures never report success',async()=>{
 const f=fixture();f.deps.prepare=async()=>[{}, {}, {}];await assert.rejects(f.run());assert.equal(f.creates,0);
 for(const stage of ['saveResult','complete']){const f=fixture();f.deps[stage]=async()=>{throw Error('synthetic failure');};await assert.rejects(f.run());assert(f.creates<=2);}
});
test('only mockPayment can enter recovery orchestration; default flow stays asynchronous',async()=>{
 let starts=0,options;
 const client={auth:{getUser:async()=>({data:{user:{id:user}}})},from:()=>({select(){return this;},eq(){return this;},single:async()=>({data:{id:order}})})};
 const deps={'@/lib/ai/mvp-generation-adapter':{startMvpGenerationForPhotoshoot:async(_id,o)=>{starts++;options=o;return {}; }},
  '@/lib/photoshoots/status':{},'@/utils/supabase/admin':{},'@/utils/supabase/server':{createClient:async()=>client},
  '@/lib/ai/generation-log':{logGenerationEvent(){}},'@/lib/storage-availability':{}};
 const recovery=load('src/lib/ai/recovery-polling.ts',env);deps['@/lib/ai/recovery-polling']=recovery;
 const orchestration=load('src/lib/photoshoots/orchestration.ts',env,deps);
 await assert.rejects(orchestration.startQueuedPhotoshootGeneration(order,user));assert.equal(starts,0);
 await orchestration.startQueuedPhotoshootGeneration(order,user,'mockPayment');assert.equal(starts,1);assert.equal(options.recoveryPolling,true);
 deps['@/lib/ai/recovery-polling']=load('src/lib/ai/recovery-polling.ts');
 await load('src/lib/photoshoots/orchestration.ts',{},deps).startQueuedPhotoshootGeneration(order,user);
 assert.equal(options.waitForCompletion,false);assert.equal(options.recoveryPolling,false);
});

test('adapter persists two private S3 results and finishes once; repeat order never dispatches',async()=>{
 let state='queued',generation_id=null,creates=0,finished=0;
 const stored=[],persisted=[],recordedIds=[];
 const row=()=>({id:order,user_id:user,status:state,generation_id,style_id:'autumn-route',payment_source:'crystals',requested_images_count:2,result_images:[],persona_snapshot:{photos:['personas/synthetic/reference.jpg']}});
 const query=()=>{let update;return {
  select(){return this;},eq(){return this;},single:async()=>({data:row()}),
  update(value){update=value;return this;},
  abortSignal:async()=>{generation_id=update.generation_id;recordedIds.push(generation_id);return {data:[{id:order}]};},
 };};
 const db={from:query,rpc:(name,args)=>({abortSignal:async()=>{
  if(name==='claim_photoshoot_generation'){const claimed=state==='queued';if(claimed)state='generating';return {data:claimed};}
  if(name==='record_photoshoot_result_images'){persisted.push(...args.p_result_images);return {};}
  if(name==='finish_photoshoot_generation'){assert.equal(persisted.length,2);state='completed';finished++;return {};}
  throw Error('Unexpected RPC');
 }})};
 class Get {constructor(input){this.input=input;}}
 class Put {constructor(input){this.input=input;}}
 const recovery=load('src/lib/ai/recovery-polling.ts',env);
 const provider=load('src/lib/ai/image-generation-provider.ts');
 const contract=load('src/lib/ai/generation-count-contract.ts');
 const short=load('src/lib/ai/short-pack-prompts.ts',{}, {'node:crypto':createRequire(import.meta.url)('node:crypto')});
 const deps={
  '@aws-sdk/client-s3':{GetObjectCommand:Get,PutObjectCommand:Put},
  '@/lib/storage-availability':{requireAvailableReferences:async()=>{}},
  '@aws-sdk/s3-request-presigner':{getSignedUrl:async()=> 'https://synthetic.invalid/reference'},
  replicate:class{constructor(){throw Error('Retrying SDK must never be constructed');}},
  sharp:{default:()=>({rotate(){return this;},resize(){return this;},jpeg(){return this;},toBuffer:async()=>({data:Buffer.from('synthetic'),info:{width:768,height:896}})})},
  '@/lib/ai/recovery-polling':{...recovery,runRecoveryPolling:(token,d)=>recovery.runRecoveryPolling(token,{...d,pollMs:0,fetcher:async(_url,init)=>{
   assert.equal(init.method,'POST');creates++;assert(!JSON.parse(init.body).webhook);
   return Response.json({id:'pred'+creates,status:'succeeded',output:'https://replicate.delivery/test.jpg'});
  }})},
  '@/lib/env':{getReplicateApiToken:()=> 'synthetic',getS3BucketName:()=> 'private-synthetic'},
  '@/lib/ai/hero-composition-catalog':{},'@/lib/ai/generation-log':{logGenerationEvent(){}},
  '@/lib/ai/image-generation-provider':{...provider,downloadReplicateImage:(url)=>provider.downloadReplicateImage(url,async()=>new Response(Buffer.from('jpeg'),{headers:{'content-type':'image/jpeg'}}))},
  '@/lib/ai/generation-count-contract':contract,
  '@/lib/ai/persona-reference-policy':{selectPersonaReferenceKeys:keys=>keys.slice(0,1)},
  '@/lib/ai/short-pack-prompts':short,'@/lib/ai/prompt-system-quality':{},
  '@/lib/s3':{s3Client:{send:async(command,options)=>{
   assert(options.abortSignal);
   if(command instanceof Get)return {Body:{transformToByteArray:async()=>new Uint8Array([1,2,3])}};
   assert.equal(command.input.ACL,'private');stored.push(command.input.Key);return {};
  }}},
  '@/lib/photoshoots/status':{},'@/utils/supabase/admin':{createServiceRoleClient:()=>db},
  '@/utils/supabase/server':{createClient:async()=>db},
  '@/lib/legal/consents':{REQUIRED_ORDER_CONSENTS:[]},'@/lib/legal/server':{requireCurrentConsents:async()=>{}},
 };
 const adapter=load('src/lib/ai/mvp-generation-adapter.ts',env,deps);
 const result=await adapter.startMvpGenerationForPhotoshoot(order,{userId:user,recoveryPolling:true});
 assert.equal(creates,2);assert.equal(finished,1);assert.equal(result.resultImages.length,2);
 assert.equal(stored.length,3);assert.equal(persisted.length,2);assert.deepEqual(recordedIds,['pred1','pred1,pred2']);
 await adapter.startMvpGenerationForPhotoshoot(order,{userId:user,recoveryPolling:true});
 assert.equal(creates,2);assert.equal(finished,1);
});

test('prepayment recovery guard rejects wrong order or wrong pack before wallet RPC',async()=>{
 let payments=0;
 const db={from:()=>({select(){return this;},eq(){return this;},single:async()=>({data:{id:order,style_id:'wrong',requested_images_count:2}})})};
 const deps={'@/lib/ai/mvp-generation-adapter':{},'@/lib/photoshoots/status':{confirmMockPhotoshootPayment:async()=>{payments++;}},
  '@/utils/supabase/admin':{},'@/utils/supabase/server':{createClient:async()=>db},'@/lib/ai/generation-log':{},
  '@/lib/storage-availability':{},'@/lib/ai/recovery-polling':load('src/lib/ai/recovery-polling.ts',env)};
 const o=load('src/lib/photoshoots/orchestration.ts',env,deps);
 await assert.rejects(o.confirmMockPaymentAndQueue('foreign',user));
 await assert.rejects(o.confirmMockPaymentAndQueue(order,user));assert.equal(payments,0);
});

test('runtime guard is disarmed by default and only permits explicitly scoped polling credentials',()=>{
 const code=fs.readFileSync(new URL('../ops/recovery/recovery-runtime-guard.cjs',import.meta.url),'utf8');
 const run=e=>vm.runInNewContext(code,{require:()=>({createRequire:()=>()=>({loadEnvConfig(){}})}),
  process:{env:e,cwd:()=>'/synthetic',exit:()=>{throw Error('GUARD_REJECT');}},console:{log(){},error(){}}});
 run({CLOUDPAYMENTS_RUB_CHECKOUT_MODE:'off'});
 run({...env,REPLICATE_API_TOKEN:'synthetic',CLOUDPAYMENTS_RUB_CHECKOUT_MODE:'off'});
 for(const e of [{REPLICATE_API_TOKEN:'synthetic'},{...env},{...env,REPLICATE_API_TOKEN:'synthetic',CLOUDPAYMENTS_API_SECRET:'synthetic'}])assert.throws(()=>run({...e,CLOUDPAYMENTS_RUB_CHECKOUT_MODE:'off'}));
});
