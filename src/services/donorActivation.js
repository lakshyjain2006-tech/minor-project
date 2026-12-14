const {db} = require('../config/firebase');
const {requireThat} = require('../middleware/auth');
const {geohashForLocation} = require('geofire-common');

// Called only with the authenticated Firebase identity, never form fields.
async function activateDonor(user) {
    const email = user.email?.trim().toLowerCase();
    requireThat(user.uid && email && user.email_verified === true, 'Verify your email first.', 403);
    const donors = db.collection('donors');
    return db.runTransaction(async tx => {
        const owned = await tx.get(donors.where('ownerUid','==',user.uid).limit(1));
        let doc = owned.docs[0];
        if (!doc) {
            const pending = await tx.get(donors.where('claimEmail','==',email).limit(1));
            doc = pending.docs[0];
            if (!doc || doc.data().ownerUid !== null || doc.data().verificationStatus !== 'pending') return null;
        }
        const data = doc.data();
        const changes = {};
        if (!data.ownerUid) Object.assign(changes,{ownerUid:user.uid,claimEmail:null});
        if (data.emailVerified !== true || data.verificationStatus !== 'verified') {
            Object.assign(changes,{emailVerified:true,verificationStatus:'verified'});
        }
        // Preserve explicit breaks and active assignments when upgrading older profiles.
        if (data.availability == null) changes.availability = !data.currentEmergencyId;
        const loc = data.location;
        if (loc && !loc.geohash && Number.isFinite(loc.latitude) && Number.isFinite(loc.longitude)
            && Math.abs(loc.latitude)<=90 && Math.abs(loc.longitude)<=180) {
            changes.location = {...loc,geohash:geohashForLocation([loc.latitude,loc.longitude])};
        }
        if (Object.keys(changes).length) tx.update(doc.ref,{...changes,updatedAt:new Date()});
        return {...data,...changes,id:doc.id};
    });
}
module.exports = {activateDonor};
