const test = require('node:test');
const assert = require('node:assert/strict');
// Only the external token verifier is simulated. Exercise the real auth middleware.
require.cache[require.resolve('firebase-admin/auth')]={exports:{getAuth:()=>({
    verifyIdToken:async token=>{
        const uid=token.split('.')[0];
        return {uid,email:uid+'@example.invalid',email_verified:!token.endsWith('.pending')};
    }
})}};
const {coordinates,respond,canRespond,day} = require('./src/services/matching');
const location = coordinates({city:'Delhi',latitude:null,longitude:null});
const donor = {location,ownerUid:'demo',emailVerified:true,verificationStatus:'verified',availability:true,healthEligible:true,bloodGroup:'O-'};
const request = {ownerUid:'owner',location,city:'Delhi',bloodGroup:'A+',status:'active',radius:25,unitsRequired:4};
test('missing GPS resolves city and unknown cities fail explicitly',()=>{
    assert.equal(location.latitude,28.6139);
    assert.throws(()=>coordinates({city:'Unknown'}));
    assert.throws(()=>coordinates({latitude:0,longitude:0}));
});
test('consistent eligibility, range, targeting and expiry',()=>{
    assert.ok(canRespond(request,donor,'a'));
    for(const changes of [{availability:false},{emailVerified:false},{ownerUid:null},
        {nextEligibleDate:new Date(Date.now()+day)},{lastDonationDate:new Date()},
        {currentEmergencyId:'busy'},{bloodGroup:'B+'},{location:coordinates({city:'Mumbai'})}])
        assert.ok(!canRespond(request,{...donor,...changes},'a'));
    assert.ok(!canRespond({...request,targetDonorId:'b'},donor,'a'));
    assert.ok(!canRespond({...request,expiresAt:new Date(0)},donor,'a'));
});
test('four distinct acceptances required for four units',()=>{
    let row=request;
    for(let i=1;i<=4;i++){
        row={...row,...respond(row,donor,String(i),'accepted')};
        assert.equal(row.status,i===4?'matched':'active');
        assert.equal(row.unitsPledged,i);
        assert.throws(()=>respond(row,donor,String(i),'accepted'));
    }
    assert.throws(()=>respond(row,donor,'extra','accepted'));
});

// No Firebase connections. Exercise the real Express routers with a serialized transaction double.
const {db,collections}=require('./demo-store');
require.cache[require.resolve('./src/config/firebase')]={exports:{db}};
const app=require('./src/server');
test('authenticated HTTP lifecycle, isolation, withdrawal and completion',async t=>{
    const server=app.listen(0,'127.0.0.1');
    t.after(()=>server.close());
    await new Promise(resolve=>server.once('listening',resolve));
    const base='http://127.0.0.1:'+server.address().port;
    async function call(path,uid,body,status=200,method=body?'POST':'GET'){
        const res=await fetch(base+'/api/'+path,{method,headers:{Authorization:uid?'Bearer '+uid:'','Content-Type':'application/json'},body:JSON.stringify(body)});
        const data=await res.json();
        assert.equal(res.status,status,path+' '+JSON.stringify(data));
        return data;
    }
    for(const page of require('fs').readdirSync('public').filter(f=>f.endsWith('.html'))){
        const response=await fetch(base+'/'+page);
        assert.ok(response.ok);await response.text();
    }
    await call('account','',undefined,401,'GET');
    await call('donors/register','',{},400);
    await call('test/add','',{},404);
    const profile={name:'Example',phone:'9876543210',bloodGroup:'O-',city:'Delhi',age:30,weight:60,consent:true,latitude:null,longitude:null};
    const registered=await call('donors/register','',{...profile,email:'A@example.invalid',verificationStatus:'verified',ownerUid:'fake'},201);
    assert.equal(registered.verificationStatus,'pending');
    const duplicate=await call('donors/register','',{...profile,email:'a@example.invalid',phone:'9876543211'},409);
    assert.match(duplicate.message,/email is already registered/);
    await call('donors/verification','',{},401);
    await call('donors/verification','b',{},404);
    await call('account','b',undefined,403);
    await call('donors/verification','a.pending',{},403);
    await call('account','a.pending',undefined,403);
    assert.equal((await call('donors','')).total,0);
    const result=await call('donors/verification','a',{});
    const a=result.donorId;
    assert.equal(result.verificationStatus,'verified');
    const account=await call('account','a');
    assert.equal(account.donor.emailVerified,true);
    assert.equal(account.donor.name,'Example');
    assert.equal(account.donor.matchingStatus,'active');
    assert.equal(account.donor.eligible,true);
    await call('donors/'+a+'/availability','a',{available:false},200,'PATCH');
    assert.equal((await call('account','a')).donor.matchingStatus,'paused');
    assert.equal((await call('donors','')).total,0);
    await call('donors/'+a+'/availability','a',{available:true},200,'PATCH');
    await call('donors/register','',{...profile,email:'b@example.invalid',name:'Second member'},201);
    const b=(await call('account','b')).donor.id;
    assert.notEqual(a,b);
    assert.equal(collections.donors.get(a).phone,collections.donors.get(b).phone);
    assert.equal(collections.donors.get(a).ownerUid,'a');
    assert.equal(collections.donors.get(b).ownerUid,'b');
    assert.equal((await call('account','b')).donor.id,b);
    await call('donors/'+a+'/availability','b',{available:false},403,'PATCH');
    const payload={...request,unitsRequired:2,hospitalName:'Sample hospital',patientName:'Private name'};
    const {requestId:id}=await call('emergency/create','owner',payload,201);
    const path='emergency/'+id+'/';
    const accept=donorId=>({donorId,response:'accepted'});
    // Reproduce an existing UID-linked profile left pending by the old endpoint.
    const legacy=collections.donors.get(b);
    delete legacy.emailVerified;
    delete legacy.location.geohash;
    Object.assign(legacy,{verificationStatus:'pending',eligibilityStatus:'ineligible',healthEligible:false});
    const upgraded=(await call('account','b')).donor;
    assert.equal(upgraded.name,'Second member');
    assert.equal(upgraded.matchingStatus,'active');
    assert.ok(upgraded.location.geohash);
    assert.equal((await call('donors/stats','')).activeDonors,2);
    assert.equal((await call('donors/count?bloodGroup=A%2B','')).count,2);
    assert.equal((await call('donors?bloodGroup=A%2B&compatible=true','')).donors.length,2);
    assert.equal((await call('account','a')).dispatches.length,1);
    const nearby=(await call('donors?latitude=28.6139&longitude=77.209&radius=10','')).donors;
    assert.equal(nearby.length,2);
    checkMarkers(nearby);
    assert.equal((await call('donors?latitude=19.076&longitude=72.8777&radius=10','')).donors.length,0);
    assert.ok(!JSON.stringify(await call('emergency','')).includes('Private name'));
    await call(path+'respond','b',accept(a),403);
    await call(path+'respond','a',accept(a));
    await call(path+'complete','owner',{},409);
    await call(path+'respond','a',{donorId:a,response:'withdrawn'});
    await Promise.all([call(path+'respond','a',accept(a)),call(path+'respond','b',accept(b))]);
    await call(path+'complete','a',{},403);
    await call(path+'complete','owner',{});
    await call(path+'complete','owner',{},409);
    assert.equal(collections.donations.size,2);
    assert.equal(collections.donors.get(a).availability,false);
    assert.ok(collections.donors.get(a).nextEligibleDate>Date.now());
    const {requestId:cancel}=await call('emergency/create','owner',payload,201);
    await call('emergency/'+cancel+'/cancel','owner',{});
    assert.equal(collections.emergencyRequests.get(cancel).status,'cancelled');
    const hospital={hospitalName:'Example Hospital',registrationNumber:'DEMO',phone:'9876543219',city:'Delhi',address:'Demo road',...location};
    const {hospitalId}=await call('hospitals/register','hospital',hospital,201);
    await call('hospitals/'+hospitalId,'owner',undefined,403);
    const stock={group:'A+',units:2};
    await call('account/inventory/'+hospitalId,'hospital',stock,403,'PATCH');
    Object.assign(collections.hospitals.get(hospitalId),{verificationStatus:'verified',status:'active'});
    await call('account/inventory/'+hospitalId,'hospital',stock,200,'PATCH');
    assert.equal((await call('account','hospital')).hospitals[0].inventory['A+'],2);
    Object.assign(collections.donors.get(a),{availability:true,lastDonationDate:null,nextEligibleDate:null});
    const {requestId:direct}=await call('emergency/create','owner',{...payload,unitsRequired:1,targetDonorId:a,hospitalId},201);
    await call('emergency/'+direct+'/respond','a',accept(a));
    await call('emergency/'+direct+'/complete','owner',{},403);
    await call('emergency/'+direct+'/complete','hospital',{});
    assert.equal((await call('account','a')).history.length,2);
});

test('page scripts parse together and referenced assets exist',()=>{
    const fs=require('fs'),vm=require('vm');
    for(const file of fs.readdirSync('public').filter(name=>name.endsWith('.html'))){
        const html=fs.readFileSync('public/'+file,'utf8');
        const scripts=[];
        for(const tag of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)){
            const src=tag[1].match(/src="\/?(js\/.*?)"/)?.[1];
            scripts.push(src?fs.readFileSync('public/'+src,'utf8'):tag[2]);
        }
        new vm.Script(scripts.join('\n;\n'),{filename:file});
        for(const [,path] of html.matchAll(/(?:href|src)="\/?([\w./-]+\.(?:js|css|html))"/g)){
            assert.ok(fs.existsSync('public/'+path),file+' references '+path);
        }
    }
});

test('original dashboard controls display authenticated alerts and history',()=>{
    const fs=require('node:fs'),vm=require('node:vm');
    const html=fs.readFileSync('public/donor-dashboard.html','utf8');
    const nodes=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,{
        style:{},setAttribute(){},previousElementSibling:{firstChild:{}},addEventListener(){}
    }]));
    const context={document:{getElementById:id=>nodes[id],querySelector:()=>null},
        EventSource:class{},accountFetch:()=>new Promise(()=>{}),clearTimeout,setTimeout};
    vm.runInNewContext(fs.readFileSync('public/js/donor-dashboard-new.js','utf8'),context);
    context.sample={donor:{name:'Maya',emailVerified:true,matchingStatus:'active',bloodGroup:'A+',eligible:true,availability:true},
        dispatches:[{id:'test',hospitalName:'Demo Hospital',unitsPledged:0,unitsRequired:2}],
        owned:[],assigned:[],hospitals:[],hospitalRequests:[],history:[]};
    vm.runInNewContext('state=sample;render(state)',context);
    assert.equal(nodes.profileName.textContent,'Maya');
    assert.match(nodes.dispatchBody.innerHTML,/bb-accept-btn/);
    nodes.logDonation.onclick();
    assert.match(nodes.dispatchBody.innerHTML,/No confirmed donations/);
    nodes.verifyPhone.onclick();
    assert.match(nodes.dispatchBody.innerHTML,/Documents \(OPTIONAL\)/);
    assert.match(nodes.dispatchBody.innerHTML,/type="file"/);
    assert.equal(nodes.statsVerified.textContent,'Email verified');
    assert.match(nodes.statsEligible.textContent,/ACTIVE/);
    context.sample.donor.matchingStatus='paused';
    context.sample.donor.availability=false;
    context.sample.donor.eligible=false;
    context.sample.dispatches=[];
    vm.runInNewContext("view='alerts';render(state)",context);
    assert.equal(nodes.statusActive.hidden,false);
    assert.equal(nodes.statsName.textContent,'Maya');
    assert.match(nodes.dispatchBody.innerHTML,/Taking a break/);
    assert.doesNotMatch(nodes.dispatchBody.innerHTML,/type="file"/);
    nodes.verifyPhone.onclick();
    assert.match(nodes.dispatchBody.innerHTML,/Documents \(OPTIONAL\)/);
});

test('map pages send the site origin to the canonical tile host',()=>{
    const fs=require('node:fs');
    for(const name of ['hospital','donors']){
        const html=fs.readFileSync('public/'+name+'.html','utf8');
        const js=fs.readFileSync('public/js/'+name+'.js','utf8');
        assert.ok(html.includes('name="referrer" content="strict-origin-when-cross-origin"'));
        assert.ok(js.includes('https://tile.openstreetmap.org/{z}/{x}/{y}.png'));
        assert.ok(js.includes("referrerPolicy: 'strict-origin-when-cross-origin'"));
        assert.ok(js.includes('https://www.openstreetmap.org/copyright'));
    }
});

test('registration submits without Firebase and stays on the confirmation screen',async()=>{
    const vm=require('node:vm'),fs=require('node:fs'),nodes={};
    const element=id=>nodes[id]??={style:{},focus(){this.focused=true},addEventListener(k,fn){this[k]=fn}};
    const calls=[];
    const page={document:{getElementById:element},fetch:async(url,options)=>{
        calls.push([url,JSON.parse(options.body).email]);
        return {ok:true,json:async()=>({success:true,verificationStatus:'pending'})};
    }};
    vm.createContext(page);
    vm.runInContext(fs.readFileSync('public/js/register.js','utf8'),page);
    vm.runInContext("Object.assign(formData,{name:'Sample',email:'a@example.invalid',bloodGroup:'A+',city:'Delhi'})",page);
    element('regConsent').checked=true;
    await element('submitBtn').click();
    assert.deepEqual(calls,[['/api/donors/register','a@example.invalid']]);
    assert.equal(element('successCard').focused,true);
    assert.equal(element('submitBtn').textContent,'Register donor');
});

test('account controls, verification, recovery and return path',async()=>{
    const fs=require('node:fs'),vm=require('node:vm');
    const nodes={};
    for(const [,id] of fs.readFileSync('public/login.html','utf8').matchAll(/id="([^"]+)"/g)){
        nodes[id]={dataset:{},value:'',reportValidity:()=>true,
            addEventListener(type,fn){this[type]=fn},
            setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]}};
    }
    const calls=[];
    const sdk={
        createUserWithEmailAndPassword:async()=>({user:{emailVerified:false}}),
        sendEmailVerification:async()=>calls.push('verify'),
        signOut:async()=>calls.push('logout'),
        sendPasswordResetEmail:async()=>calls.push('reset'),
        signInWithEmailAndPassword:async()=>({user:{emailVerified:true}}),
        GoogleAuthProvider:class{},
        signInWithPopup:async()=>({user:{emailVerified:true}})
    };
    const location={origin:'http://localhost:3336',search:'?next=%2Fdonor-verification.html',replace(url){calls.push(url)}};
    const context={URL,URLSearchParams,location,session:Promise.resolve({auth:{},sdk}),
        document:{getElementById:id=>nodes[id],querySelectorAll:()=>[]}};
    vm.runInNewContext(fs.readFileSync('public/js/login.js','utf8'),context);
    assert.equal(nodes.context.textContent,'Donor verification');
    nodes.toggleMode.onclick();
    assert.equal(nodes.password.autocomplete,'new-password');
    nodes.reveal.onclick();
    assert.equal(nodes.password.type,'text');
    await context.run('email');
    assert.equal(nodes.message.dataset.kind,'success');
    assert.equal(nodes.password.type,'password');
    await nodes.reset.onclick();
    await context.run('email');
    await nodes.google.onclick();
    const path=location.origin+'/donor-verification.html';
    assert.deepEqual(calls,['verify','logout','reset',path,path]);
    const requested='/post-request.html?donorId=demo&bloodGroup=A%2B';
    location.search='?next='+encodeURIComponent(requested);
    const requestContext={...context};
    vm.runInNewContext(fs.readFileSync('public/js/login.js','utf8'),requestContext);
    assert.equal(nodes.context.textContent,'Post a blood request');
    await requestContext.run('email');
    await nodes.google.onclick();
    assert.deepEqual(calls.slice(-2),[location.origin+requested,location.origin+requested]);
    sdk.signInWithEmailAndPassword=async()=>{throw {code:'auth/invalid-credential'}};
    await context.run('email');
    assert.equal(nodes.message.dataset.kind,'error');
});

function checkMarkers(nearby){
    const source=require('node:fs').readFileSync('public/js/donors.js','utf8');
    const markers=[];
    const L={divIcon:o=>o,marker(coords){
        const marker={coords,addTo(){return this},bindPopup(html){this.html=html},on(){}};
        markers.push(marker);
        return marker;
    }};
    require('node:vm').runInNewContext(source.slice(0,source.indexOf('function placeUserMarker'))+
        'nearby.forEach(addDonorMarker)',{L,nearby,URLSearchParams});
    assert.equal(markers.length,2);
    markers.forEach((m,i)=>{
        assert.deepEqual([...m.coords],[28.61,77.21]);
        assert.ok(m.html.includes(nearby[i].name));
        assert.ok(m.html.includes('donorId='+nearby[i].id));
    });
}

test('requester distance uses rounded GPS distances and hides unknown values',()=>{
    const source=require('node:fs').readFileSync('public/js/donors.js','utf8');
    const format=require('node:vm').runInNewContext(source.slice(0,source.indexOf('function placeUserMarker'))+'requesterDistance');
    assert.equal(format(null),'');
    assert.equal(format(0),'Under 100 m from you');
    assert.equal(format(0.5),'500 m from you');
    assert.equal(format(2.3),'2.3 km from you');
});

test('request sign-in highlights Post Blood Request instead of Donor Dashboard',()=>{
    const links=[];
    const document={readyState:'complete',body:{appendChild(){}},createElement(tag){
        const node={classList:new Set(),setAttribute(k,v){this[k]=v},appendChild(){},addEventListener(){}};
        if(tag==='a') links.push(node);
        return node;
    }};
    const location={pathname:'/login.html',search:'?next=%2Fpost-request.html%3FdonorId%3Ddemo'};
    require('node:vm').runInNewContext(require('fs').readFileSync('public/js/navbar.js','utf8'),{document,window:{location},URLSearchParams});
    assert.equal(links.find(a=>a.textContent==='Donor Dashboard').classList.has('active'),false);
    assert.equal(links.find(a=>a['aria-current']==='page').href,'/post-request.html?donorId=demo');
});
