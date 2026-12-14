const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

function assistant(fetch) {
    const context = vm.createContext({URLSearchParams,AbortSignal,fetch,
        document:{readyState:'loading',addEventListener(){}}});
    vm.runInContext(fs.readFileSync('public/js/cities.js','utf8'),context);
    const source = fs.readFileSync('public/js/chat.js','utf8');
    vm.runInContext(source.split('    const host =')[0]+'globalThis.ask=reply;globalThis.chat=converse;})();',context);
    return Object.assign(context.ask,{chat:context.chat});
}

test('chat count and filtered map agree for synthetic Delhi donors',async t=>{
    const server=require('./demo').listen(0,'127.0.0.1');
    t.after(()=>server.close());
    await require('node:events').once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port;
    const ask=assistant(url=>fetch(base+url));
    assert.match((await ask('Find donors'))[0],/Which city/);
    for(const [group,count] of [['A+',1],['O-',1],['AB+',0]]){
        const [answer,,link]=await ask(group+' in Delhi');
        assert.ok(answer.includes('Delhi: '+count+'.'),answer);
        const params=new URL(link,base).searchParams;
        assert.equal(params.get('bloodGroup'),group);
        assert.equal(params.get('city'),'Delhi');
        const data=await (await fetch(base+'/api/donors?'+params)).json();
        assert.equal(data.total,count);
    }
});

test('chat routes help topics and handles unavailable search',async()=>{
    const ask=assistant(async()=>{throw Error('offline')});
    assert.equal((await ask('Post a request'))[2],'/post-request.html');
    assert.equal((await ask('Become a donor'))[2],'/register.html');
    assert.match((await ask('Matching help'))[0],/automatically/);
    assert.match((await ask('Documents'))[0],/optional/);
    assert.match((await ask('Can I donate?'))[0],/cannot assess/);
    assert.match((await ask('A positive in Delhi'))[0],/couldn’t check/);
});

test('Gemini answers typed questions, with local fallback and private quick actions',async()=>{
    let calls=0;
    const {chat}=assistant(async(url,options)=>{
        calls++;
        assert.equal(url,'/api/chat');
        assert.deepEqual(JSON.parse(options.body).history,[]);
        return calls===1?{ok:true,json:async()=>({answer:'Demo response'})}:{ok:false};
    });
    assert.equal((await chat('Kaise shuru karu?'))[0],'Demo response');
    assert.match((await chat('Documents'))[0],/optional/);
    await chat('Become a donor',true);
    await chat('test@example.invalid');
    assert.equal(calls,2);
});

test('chat API validates input and passes bounded history to the model',async t=>{
    const express=require('express');
    const app=express();
    app.use(express.json());
    app.use('/api/chat',require('./src/routes/chat'));
    const server=app.listen(0,'127.0.0.1');
    t.after(()=>server.close());
    await require('node:events').once(server,'listening');
    const original=global.fetch;
    const post=body=>original('http://127.0.0.1:'+server.address().port+'/api/chat',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
    });
    const old=process.env.GEMINI_API_KEY;
    t.after(()=>{if(old===undefined) delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=old});
    delete process.env.GEMINI_API_KEY;
    assert.equal((await post({message:'hello'})).status,503);
    assert.equal((await post({message:'x'.repeat(201)})).status,400);
    process.env.GEMINI_API_KEY='test-only';
    let payload;
    t.mock.method(global,'fetch',async(url,options)=>{
        payload=JSON.parse(options.body);
        return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:'Sample'}]}}]})};
    });
    const response=await post({message:'Next?',history:[{question:'Hello',answer:'Hi'}]});
    assert.deepEqual(await response.json(),{answer:'Sample'});
    assert.deepEqual(payload.contents.map(c=>c.role),['user','model','user']);
});
