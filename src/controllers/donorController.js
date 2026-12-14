const {db} = require('../config/firebase');
const {geohashForLocation} = require('geofire-common');
const {validateDonor} = require('../utils/donorValidation');
const {coordinates,day} = require('../services/matching');
const {requireThat} = require('../middleware/auth');

async function registerDonor(req,res) {
    const b = req.body || {};
    const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
    requireThat(email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a valid email address.');
    requireThat(typeof b.name === 'string' && typeof b.phone === 'string' &&
        typeof b.city === 'string' && b.city.trim() && b.age && b.weight && (b.consent ?? b.healthEligible) === true,
        'Provide your name, city, phone, age, weight and demo consent.');
    const errors = validateDonor(b);
    requireThat(!errors.length,errors[0]);
    const location = coordinates(b);
    location.geohash = geohashForLocation([location.latitude,location.longitude]);
    const last = b.lastDonationDate ? new Date(b.lastDonationDate) : null;
    const donors = db.collection('donors');
    const ref = donors.doc();
    await db.runTransaction(async tx => {
        // Family members may share a contact number. Each profile has its own email.
        const existing = await tx.get(donors.where('email','==',email).limit(1));
        requireThat(existing.empty,'This email is already registered. Each donor needs a separate email address.',409);
        tx.create(ref,{
            ownerUid:null,claimEmail:email, name:b.name.trim().slice(0,80),phone:b.phone,email,
            bloodGroup:b.bloodGroup,age:Number(b.age),weight:Number(b.weight),
            gender:String(b.gender || '').slice(0,30),city:b.city.trim(),area:String(b.area || '').slice(0,100),
            location,lastDonationDate:last,nextEligibleDate:last ? new Date(+last + 90*day) : null,
            availability:b.availableNow !== false,verificationStatus:'pending',emailVerified:false,
            consent:true,currentEmergencyId:null,donationCount:0,createdAt:new Date()
        });
    });
    res.status(201).json({success:true,verificationStatus:'pending'});
}
module.exports = {registerDonor};
