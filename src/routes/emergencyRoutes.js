const router = require('express').Router();
const {db} = require('../config/firebase');
const {authenticate,requireThat,validId} = require('../middleware/auth');
const {create,answer,closeRequest,summary} = require('../controllers/emergencyController');
const requests = db.collection('emergencyRequests');

router.get(['/','/recent'],async(req,res)=>{
    const limit = Math.min(100,Math.max(1,parseInt(req.query.limit,10)||30));
    const docs = (await requests.orderBy('createdAt','desc').get()).docs;
    const rows = docs.filter(doc=>doc.data().ownerUid && !doc.data().targetDonorId &&
        (req.path!=='/recent' || doc.data().status==='active')).slice(0,limit).map(summary);
    res.json({success:true,requests:rows});
});
// Guest authority is restricted to requests created in this browser.
const {randomBytes,createHash}=require('node:crypto');
function guestId(req,res,createNew=false){
    let token=req.get('cookie')?.split(/;\s*/).find(v=>v.startsWith('bbGuest='))?.slice(8);
    if (!/^[a-f0-9]{64}$/.test(token || '')) {
        if (!createNew) return null;
        token=randomBytes(32).toString('hex');
    }
    if (createNew) res.cookie('bbGuest',token,{
        httpOnly:true,sameSite:'strict',secure:req.secure || req.get('x-forwarded-proto')==='https',
        maxAge:7*86400000,path:'/api/emergency'
    });
    return 'guest:'+createHash('sha256').update(token).digest('hex');
}
function requester(req,res,next){
    if (req.get('Authorization') || req.get('X-Demo')) return authenticate(req,res,next);
    requireThat(req.is('application/json'),'Send a JSON request.',415);
    const uid=guestId(req,res,req.path==='/create');
    requireThat(uid,'Sign in or use the browser that posted this request.',401);
    req.user={uid,guest:true};
    next();
}
router.get('/guest',async(req,res)=>{
    const uid=guestId(req,res);
    const docs=uid?(await requests.where('ownerUid','==',uid).get()).docs:[];
    res.set('Cache-Control','no-store').json({requests:docs.map(summary)});
});
router.post('/create',requester,create);
router.post('/:id/respond',authenticate,answer);
for (const [route,state] of [['cancel','cancelled'],['complete','completed']]) {
    router.post('/:id/'+route,requester,async(req,res)=>{
        requireThat(validId(req.params.id),'Invalid request.');
        await closeRequest(requests.doc(req.params.id),state,req.user);
        res.json({success:true,status:state});
    });
}
module.exports = router;
