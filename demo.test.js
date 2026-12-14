const test = require('node:test');
const assert = require('node:assert/strict');
const demo = require('./demo');

test('synthetic demo donors are active on dashboard and nearby map search', async t => {
    const server = demo.listen(0,'127.0.0.1');
    t.after(()=>server.close());
    await require('node:events').once(server,'listening');
    async function api(path,uid){
        const response = await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,
            {headers:{'X-Demo':uid}});
        assert.equal(response.status,200);
        return response.json();
    }
    for(const uid of ['maya','dev']){
        const {donor,dispatches} = await api('account',uid);
        assert.equal(donor.name.toLowerCase(),uid);
        assert.equal(donor.synthetic,true);
        assert.equal(donor.emailVerified,true);
        assert.equal(donor.matchingStatus,'active');
        assert.equal(dispatches.length,1);
    }
    const result = await api('donors?latitude=28.6139&longitude=77.209&radius=25&compatible=true','maya');
    assert.deepEqual(result.donors.map(d=>d.name).sort(),['Dev','Maya']);
});

test('guest posts, tracks and closes requests from the same browser',async t=>{
    const server=demo.listen(0,'127.0.0.1');
    t.after(()=>server.close());
    await require('node:events').once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port;
    const api=base+'/api/emergency/';
    const post=(path,body={},headers={})=>fetch(api+path,{method:'POST',
        headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
    const data={patientName:'Synthetic patient',hospitalName:'Demo centre',city:'Delhi',unitsRequired:1,bloodGroup:'A+'};
    const created=await post('create',data);
    assert.equal(created.status,201);
    const cookie=created.headers.get('set-cookie').split(';')[0];
    const {requestId,guest}=await created.json();
    assert.equal(guest,true);
    const list=async headers=>(await (await fetch(api+'guest',{headers})).json()).requests;
    assert.equal((await list({})).length,0);
    assert.equal((await list({cookie}))[0].id,requestId);
    const other=await post('create',{...data,targetDonorId:'dev'});
    const otherCookie=other.headers.get('set-cookie').split(';')[0];
    assert.equal((await post(requestId+'/cancel',{},{cookie:otherCookie})).status,403);
    assert.equal((await post(requestId+'/respond',{},{cookie})).status,401);
    const account=await (await fetch(base+'/api/account',{headers:{'X-Demo':'maya'}})).json();
    assert.ok(account.dispatches.some(r=>r.id===requestId));
    assert.equal((await post(requestId+'/respond',{donorId:'maya',response:'accepted'},{'X-Demo':'maya'})).status,200);
    assert.equal((await list({cookie}))[0].status,'matched');
    assert.equal((await post(requestId+'/complete',{},{cookie})).status,200);
    assert.equal((await post((await other.json()).requestId+'/cancel',{},{cookie:otherCookie})).status,200);
});

test('guest form and direct request load without sign-in',async()=>{
    for(const pathname of ['/post-request.html','/donors.html']){
        const context={location:{pathname},fetch:async url=>url};
        require('node:vm').runInNewContext(require('fs').readFileSync('public/js/session.js','utf8'),context);
        assert.equal(await context.postBloodRequest({}),'/api/emergency/create');
    }
});
