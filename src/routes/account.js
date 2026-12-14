const router = require('express').Router();
const {db} = require('../config/firebase');
const {authenticate,requireThat,validId} = require('../middleware/auth');
const {matchingStatus,canRespond,distance} = require('../services/matching');
const {summary} = require('../controllers/emergencyController');
const {validBloodGroups} = require('../utils/donorValidation');
const {activateDonor} = require('../services/donorActivation');
router.use(authenticate);

router.get('/',async(req,res)=>{
    const uid = req.user.uid;
    const mine = async name => (await db.collection(name).where('ownerUid','==',uid).get()).docs
        .map(doc=>({...doc.data(),id:doc.id}));
    const [donor,hospitals,history] = await Promise.all([
        activateDonor(req.user),mine('hospitals'),mine('donations')
    ]);
    const status = donor && matchingStatus(donor);
    const requestsRef=db.collection('emergencyRequests');
    const queries=[requestsRef.where('ownerUid','==',uid).get()];
    if(status==='active')queries.push(requestsRef.where('status','==','active').get());
    for(const h of hospitals)if(h.verificationStatus==='verified')queries.push(requestsRef.where('hospitalId','==',h.id).get());
    const docs=new Map((await Promise.all(queries)).flatMap(page=>page.docs.map(doc=>[doc.id,doc])));
    if(donor?.currentEmergencyId){
        const current=await requestsRef.doc(donor.currentEmergencyId).get();
        if(current.exists)docs.set(current.id,current);
    }
    if (!donor && !hospitals.length && !req.user.admin && !docs.size) {
        return res.status(403).json({code:'DONOR_PENDING',message:'Register and verify a donor profile first.'});
    }
    const dispatches=[],owned=[],assigned=[],hospitalRequests=[];
    for (const doc of docs.values()) {
        const r = doc.data(), row = summary(doc);
        if (r.ownerUid===uid) owned.push(row);
        if (hospitals.some(h=>h.id===r.hospitalId && h.verificationStatus==='verified')) hospitalRequests.push(row);
        if (!donor) continue;
        if (doc.id===donor.currentEmergencyId) assigned.push({...row,ward:r.ward,contactPhone:r.contactPhone});
        else if (r.ownerUid!==uid && canRespond(r,donor,donor.id)) {
            dispatches.push({...row,distance:+distance(r.location,donor.location).toFixed(1)});
        }
    }
    const rank = {CRITICAL:0,URGENT:1,ROUTINE:2};
    dispatches.sort((a,b)=>rank[a.urgencyLevel]-rank[b.urgencyLevel] || a.distance-b.distance);
    const newest = (a,b)=>b.createdAt?._seconds-a.createdAt?._seconds;
    let analytics;
    if(req.user.admin===true){
        const [donors,hospitalList,documents,requests]=await Promise.all(['donors','hospitals','medicalDocuments','emergencyRequests'].map(name=>db.collection(name).get()));
        analytics={'Registered donors':donors.size,'Hospitals':hospitalList.size,'Open requests':requests.docs.filter(doc=>doc.data().status==='active').length,
            'Completed':requests.docs.filter(doc=>doc.data().status==='completed').length,
            'Awaiting review':documents.docs.filter(doc=>doc.data().verificationStatus==='pending').length};
    }
    res.set('Cache-Control','no-store').json({analytics,email:req.user.email,admin:req.user.admin===true,
        emailVerified:req.user.email_verified,donor:donor ? {...donor,matchingStatus:status,eligible:status==='active'} : null,hospitals,history:history.sort(newest),
        dispatches,owned:owned.sort(newest),assigned,hospitalRequests});
});

router.patch('/inventory/:id',async(req,res)=>{
    const {group,units}=req.body;
    requireThat(validId(req.params.id) && validBloodGroups.includes(group) &&
        Number.isInteger(units) && units>=0 && units<=10000,'Invalid inventory.');
    const ref = db.collection('hospitals').doc(req.params.id);
    await db.runTransaction(async tx=>{
        const h=(await tx.get(ref)).data();
        requireThat(h?.ownerUid===req.user.uid && h.verificationStatus==='verified','Verification required.',403);
        tx.update(ref,{inventory:{...h.inventory,[group]:units},inventoryUpdatedAt:new Date()});
        tx.create(db.collection('inventoryHistory').doc(),{group,units,hospitalId:ref.id,createdAt:new Date()});
    });
    res.json({success:true});
});
module.exports = router;
