// Separate local process. Never imported by the Firebase application.
const express = require('express');
const {db}=require('./demo-store');
const {coordinates,day}=require('./src/services/matching');
const city='Delhi',location=coordinates({city});
const accounts=['requester','maya','dev','hospital','admin'];
const demo=express();
require.cache[require.resolve('./src/config/firebase')]={exports:{db}};
require('./src/middleware/auth').authenticate=(req,res,next)=>{
    const uid=req.get('X-Demo');
    if(!accounts.includes(uid))return res.status(401).json({message:'Select a demo profile.'});
    req.user={uid,email_verified:true,email:uid+'@example.invalid',admin:uid==='admin'};
    next();
};
for(const uid of ['maya','dev']){
    db.collection('donors').doc(uid).put({ownerUid:uid,name:uid==='maya'?'Maya':'Dev',city,location,
        bloodGroup:uid==='maya'?'A+':'O-',donationCount:0,availability:true,emailVerified:true,synthetic:true,verificationStatus:'verified'});
}
db.collection('hospitals').doc('central').put({ownerUid:'hospital',hospitalName:'Central Demo Hospital',
    city,location,verificationStatus:'verified',status:'active',inventory:{'A+':4}});
db.collection('emergencyRequests').doc('sample').put({ownerUid:'requester',hospitalId:'central',hospitalName:'Central Demo Hospital',
    city,location,patientName:'Sample patient',bloodGroup:'A+',unitsRequired:2,unitsPledged:0,status:'active',
    donorResponses:[],radius:25,urgencyLevel:'URGENT',createdAt:new Date(),expiresAt:new Date(Date.now()+day)});
demo.use((req,res,next)=>{
    if(req.hostname!=='127.0.0.1')return res.sendStatus(403);
    res.set('Cache-Control','no-store');
    if(req.method!=='GET')res.on('finish',()=>require('./src/services/events').notify());
    next();
});
demo.get('/login.html',(_,res)=>res.send(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Demo accounts · Blood Bridge</title><link rel="stylesheet" href="/css/portal.css">
<main class="login"><a class="brand" href="/">Blood<span>Bridge</span></a><section><small>LOCAL SIMULATION</small>
<script>
const requested = new URLSearchParams(location.search).get('next') || '';
const demoDestination = requested.split('?')[0] === '/post-request.html' ? requested : '/donor-dashboard.html';
</script>
<h1>Choose a profile</h1><p>Try synthetic donors Maya and Dev in separate tabs. Accept the same request, then confirm it as the hospital.</p>
${accounts.map((a,i)=>'<p><button onclick="sessionStorage.demo=\''+a+'\';location.href=demoDestination">'+['Requester','Maya · A+ donor','Dev · O− donor','Hospital','Administrator'][i]+'</button></p>').join('')}
</section><p>Fictional data only. Restart the demo to reset.</p></main><script src="/js/cities.js"></script><script src="/js/chat.js"></script>`));
demo.get('/js/session.js',(_,res)=>res.type('js').send(`
if(location.pathname==='/donor-dashboard.html' && !sessionStorage.demo){
    sessionStorage.demo='maya';
}
const profile=sessionStorage.demo;
if(!profile && !['/post-request.html','/donors.html'].includes(location.pathname))location.replace('/login.html?next='+encodeURIComponent(location.pathname+location.search));
const session=Promise.resolve({auth:{currentUser:{email:profile+'@example.invalid'}},sdk:{signOut:()=>sessionStorage.removeItem('demo')}});
function postBloodRequest(options){
    return profile ? accountFetch('/api/emergency/create',options) : fetch('/api/emergency/create',options);
}
function accountFetch(url,options={}){
    if(!profile){location.assign('/login.html');throw Error('Choose a demo account.')}
    return fetch(url,{...options,headers:{...options.headers,'X-Demo':profile}});
}`));
demo.use('/api/documents/upload',(_,res)=>res.status(403).json({message:'File storage is disabled in the simulation.'}));
demo.use(require('./src/server'));
if (require.main === module) {
    const port = Number(process.env.DEMO_PORT || 3347);
    demo.listen(port,'127.0.0.1',()=>console.log('Demo at http://127.0.0.1:'+port+'/donor-dashboard.html'));
}
module.exports = demo;
