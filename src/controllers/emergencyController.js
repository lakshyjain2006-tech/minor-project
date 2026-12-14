const {db} = require('../config/firebase');
const {validBloodGroups} = require('../utils/donorValidation');
const {requireThat,validId} = require('../middleware/auth');
const {coordinates,canRespond,respond,pledges,day,time} = require('../services/matching');
const requests = db.collection('emergencyRequests');
const donors = db.collection('donors');
const field = value => String(value || '').trim().slice(0,120);

async function create(req,res) {
    const b = req.body;
    const units = Number(b.unitsRequired);
    requireThat(field(b.patientName).length >= 2 && field(b.hospitalName).length >= 2,'Enter a patient and hospital.');
    requireThat(validBloodGroups.includes(b.bloodGroup),'Invalid group.');
    requireThat(Number.isInteger(units) && units>=1 && units<=10,'Select 1 to 10 whole units.');
    const radius = Number(b.radius ?? 25);
    requireThat(radius>=1 && radius<=50,'Choose a radius between 1 and 50 km.');
    const target = b.targetDonorId || null;
    requireThat(!target || (validId(target) && units===1),'Direct requests are limited to one unit.');
    const hospital = validId(b.hospitalId) ? (await db.collection('hospitals').doc(b.hospitalId).get()).data() : null;
    if (b.hospitalId) requireThat(hospital?.verificationStatus==='verified' && hospital.status==='active','Choose a verified hospital.');
    const location = hospital?.location || coordinates(b);
    requireThat(!b.contactPhone || /^[6-9]\d{9}$/.test(b.contactPhone),'Invalid phone.');
    const data = {
        ownerUid:req.user.uid,patientName:field(b.patientName),age:field(b.age),gender:field(b.gender),
        bloodGroup:b.bloodGroup,unitsRequired:units,hospitalName:hospital?.hospitalName || field(b.hospitalName),
        hospitalId:hospital ? b.hospitalId:null,city:hospital?.city || field(b.city),ward:field(b.ward),
        urgencyLevel:['CRITICAL','URGENT','ROUTINE'].includes(b.urgencyLevel)? b.urgencyLevel:'URGENT',
        contactPhone:field(b.contactPhone),targetDonorId:target,location,radius,status:'active',
        fulfilled:false,unitsPledged:0,donorResponses:[],createdAt:new Date(),updatedAt:new Date(),
        expiresAt:new Date(Date.now()+day)
    };
    if (target) {
        const donor = (await donors.doc(target).get()).data();
        requireThat(donor?.ownerUid && donor.ownerUid!==req.user.uid && canRespond(data,donor,target),'Donor unavailable or outside the search area.',409);
    }
    const ref = await requests.add(data);
    res.status(201).json({success:true,requestId:ref.id,guest:req.user.guest===true});
}

async function answer(req,res) {
    const {donorId,response} = req.body;
    requireThat(validId(donorId) && validId(req.params.id),'Invalid request.');
    const ref = requests.doc(req.params.id), donor = donors.doc(donorId);
    await db.runTransaction(async tx=>{
        const [rs,ds] = await tx.getAll(ref,donor);
        requireThat(rs.exists && ds.exists,'Record not found.',404);
        const r = rs.data(), d = ds.data();
        requireThat(d.ownerUid===req.user.uid && r.ownerUid!==req.user.uid,'Cannot respond to this request.',403);
        if (response==='withdrawn') {
            requireThat(d.currentEmergencyId===ref.id && ['active','matched'].includes(r.status) &&
                pledges(r).some(p=>p.donorId===donorId),'No active pledge.',409);
            const donorResponses = r.donorResponses.filter(p=>p.donorId!==donorId);
            tx.update(ref,{donorResponses,unitsPledged:pledges({donorResponses}).length,status:'active',updatedAt:new Date()});
            tx.update(donor,{availability:true,currentEmergencyId:null,currentEmergencyStatus:null});
            return;
        }
        const update = respond(r,d,donorId,response);
        tx.update(ref,update);
        if (response==='accepted') tx.update(donor,{availability:false,currentEmergencyId:ref.id,currentEmergencyStatus:'matched'});
    });
    res.json({success:true});
}

async function closeRequest(ref,action,user) {
    await db.runTransaction(async tx=>{
        const r = (await tx.get(ref)).data();
        requireThat(r,'Request not found.',404);
        const now = new Date(), complete = action==='completed';
        if (action==='expired') {
            if (r.status!=='active' || !r.expiresAt || time(r.expiresAt)>+now) return;
        } else {
            let allowed = r.ownerUid===user.uid || user.admin===true;
            if (complete && r.hospitalId && !user.admin) {
                const h = (await tx.get(db.collection('hospitals').doc(r.hospitalId))).data();
                allowed = h?.ownerUid===user.uid && h.verificationStatus==='verified';
            }
            requireThat(allowed,'Access denied.',403);
        }
        requireThat(['active','matched'].includes(r.status),'Request already closed.',409);
        const ids = [...new Set(pledges(r).map(p=>p.donorId))];
        requireThat(!complete || (r.status==='matched' && ids.length===r.unitsRequired),'All units must be pledged first.',409);
        const docs = ids.length ? await tx.getAll(...ids.map(id=>donors.doc(id))) : [];
        for (const doc of docs) {
            const d = doc.data();
            requireThat(d?.currentEmergencyId===ref.id,'Assignment has changed.',409);
            const update = {availability:!complete,currentEmergencyId:null,currentEmergencyStatus:null,updatedAt:now};
            if (complete) {
                Object.assign(update,{donationCount:(d.donationCount||0)+1,lastDonationDate:now,nextEligibleDate:new Date(+now+90*day)});
                tx.create(db.collection('donations').doc(),{ownerUid:d.ownerUid,requestId:ref.id,hospitalName:r.hospitalName,createdAt:now});
            }
            tx.update(doc.ref,update);
        }
        tx.update(ref,{status:action,fulfilled:complete,updatedAt:now,unitsPledged:complete ? ids.length:0});
    });
}

function summary(doc) {
    const {bloodGroup,hospitalName,city,urgencyLevel,status,createdAt,unitsRequired,unitsPledged,fulfilled,expiresAt} = doc.data();
    return {id:doc.id,hospitalId:doc.data().hospitalId,bloodGroup,hospitalName,city,urgencyLevel,status,createdAt,unitsRequired,unitsPledged,fulfilled,expiresAt};
}
module.exports = {create,answer,closeRequest,summary};
