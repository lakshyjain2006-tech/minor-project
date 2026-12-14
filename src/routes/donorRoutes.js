const router = require('express').Router();
const {db} = require('../config/firebase');
const {authenticate,requireThat,validId} = require('../middleware/auth');
const {eligible,coordinates,distance} = require('../services/matching');
const {validBloodGroups} = require('../utils/donorValidation');
const {getCompatibleGroups} = require('../utils/bloodCompatibility');
const {registerDonor} = require('../controllers/donorController');
const donors = db.collection('donors');

router.post('/register',registerDonor);

const {activateDonor} = require('../services/donorActivation');
router.post('/verification',authenticate,async(req,res)=>{
    const donor = await activateDonor(req.user);
    requireThat(donor,'No registration found. Sign in with your registration email.',404);
    res.set('Cache-Control','no-store').json({
        donorId:donor.id,verificationStatus:donor.verificationStatus,emailVerified:donor.emailVerified
    });
});

async function search(q) {
    let query = donors.where('availability','==',true);
    if (q.city) query = query.where('city','==',q.city);
    if (q.bloodGroup) {
        requireThat(validBloodGroups.includes(q.bloodGroup),'Invalid group.');
        query = q.compatible === 'true' ?
            query.where('bloodGroup','in',getCompatibleGroups(q.bloodGroup)) :
            query.where('bloodGroup','==',q.bloodGroup);
    }
    const origin = q.latitude != null || q.longitude != null ? coordinates(q) : null;
    const radius = Number(q.radius || 25);
    requireThat(radius > 0 && radius <= 500,'Invalid radius.');
    const rows = [];
    let docs;
    if(origin) {
        const {geohashQueryBounds}=require('geofire-common');
        const bounds=geohashQueryBounds([origin.latitude,origin.longitude],radius*1000);
        const pages=await Promise.all(bounds.map(([start,end])=>donors.orderBy('location.geohash').startAt(start).endAt(end).get()));
        const unique=new Map(pages.flatMap(page=>page.docs.map(doc=>[doc.id,doc])));
        const groups=q.compatible==='true'?getCompatibleGroups(q.bloodGroup):[q.bloodGroup];
        docs=[...unique.values()].filter(doc=>(!q.city || doc.data().city===q.city) &&
            (!q.bloodGroup || groups.includes(doc.data().bloodGroup)));
    }else docs=(await query.get()).docs;
    for (const doc of docs) {
        const d = doc.data();
        if (!d.ownerUid || !eligible(d)) continue;
        const km = origin ? distance(origin,d.location) : null;
        if (km !== null && km > radius) continue;
        rows.push({id:doc.id,name:String(d.name).split(' ')[0],city:d.city,bloodGroup:d.bloodGroup,
            donationCount:d.donationCount,available:true,verified:true,
            latitude:+d.location.latitude.toFixed(2),longitude:+d.location.longitude.toFixed(2),
            distance:km === null ? null : +km.toFixed(1)});
    }
    return rows.sort((a,b)=>a.distance-b.distance);
}
router.get('/',async (req,res)=>{
    const rows = await search(req.query);
    const offset = Math.max(0,parseInt(req.query.offset,10)||0);
    res.json({success:true,donors:rows.slice(offset,offset+50),total:rows.length});
});
router.get('/count',async (req,res)=>{
    const rows = await search({...req.query,compatible:req.query.exact==='true'?'false':'true'});
    res.json({success:true,count:rows.length});
});
router.get('/stats',async (req,res)=>{
    const [ds,rs] = await Promise.all([donors.get(),db.collection('emergencyRequests').get()]);
    const all = ds.docs.map(d=>d.data()).filter(d=>d.ownerUid), requests = rs.docs.map(d=>d.data()).filter(r=>r.ownerUid);
    const byBloodGroup = Object.fromEntries(validBloodGroups.map(g=>[g,all.filter(d=>d.bloodGroup===g).length]));
    const open = requests.filter(r=>['active','matched'].includes(r.status));
    res.json({success:true,totalDonors:all.length,activeDonors:all.filter(d=>eligible(d)).length,
        verifiedDonors:all.filter(d=>d.emailVerified===true).length,
        openEmergencies:open.length,unitsPledged:open.reduce((n,r)=>n+(r.unitsPledged||0),0),
        requestsFulfilled:requests.filter(r=>r.status==='completed').length,byBloodGroup});
});
router.patch('/:id/availability',authenticate,async(req,res)=>{
    requireThat(validId(req.params.id) && typeof req.body.available==='boolean','Invalid status.');
    const ref = donors.doc(req.params.id);
    await db.runTransaction(async tx=>{
        const d = (await tx.get(ref)).data();
        requireThat(d?.ownerUid===req.user.uid,'Access denied.',403);
        requireThat(d.emailVerified===true,'Donor verification required.',403);
        requireThat(!d.currentEmergencyId,'You have an active pledge.',409);
        tx.update(ref,{availability:req.body.available,updatedAt:new Date()});
    });
    res.json({success:true});
});
router.patch('/:id',authenticate,async(req,res)=>{
    requireThat(validId(req.params.id),'Invalid donor.');
    const ref = donors.doc(req.params.id);
    const donor=(await ref.get()).data();
    requireThat(donor?.ownerUid===req.user.uid && donor.emailVerified===true,'Access denied.',403);
    const name = String(req.body.name || '').trim();
    requireThat(name.length>=2 && name.length<=80,'Invalid name.');
    await ref.update({name,updatedAt:new Date()});
    res.json({success:true});
});
module.exports = router;
