const cities = require('../utils/cities');
const { calculateDistance } = require('../utils/distance');
const { isCompatible } = require('../utils/bloodCompatibility');
const { requireThat } = require('../middleware/auth');
const day = 86400000;
const time = value => value?.toMillis?.() ?? new Date(value).getTime();

function coordinates({latitude, longitude, city}) {
    const absent = value => value == null || String(value).trim() === '';
    if (absent(latitude) && absent(longitude)) {
        requireThat(Object.hasOwn(cities, city), 'Choose a mapped city or provide a GPS location.');
        [latitude, longitude] = cities[city];
    }
    requireThat(!absent(latitude) && !absent(longitude) && Math.abs(latitude) <= 90 &&
        Math.abs(longitude) <= 180 && (+latitude || +longitude), 'Invalid coordinates.');
    return {latitude:+latitude, longitude:+longitude};
}

function matchingStatus(d, now = Date.now()) {
    if (!d.ownerUid || d.emailVerified !== true) return 'unverified';
    if (d.currentEmergencyId) return 'assigned';
    if ((d.nextEligibleDate && !(time(d.nextEligibleDate) <= now)) ||
        (d.lastDonationDate && !(time(d.lastDonationDate) <= now - 90 * day))) return 'cooldown';
    if (d.availability !== true) return 'paused';
    const {latitude,longitude} = d.location || {};
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        Math.abs(latitude)>90 || Math.abs(longitude)>180 || !(latitude || longitude)) return 'location';
    return 'active';
}

function eligible(d, now = Date.now()) {
    return matchingStatus(d,now) === 'active';
}

function distance(a,b) {
    return calculateDistance(a.latitude,a.longitude,b.latitude,b.longitude);
}

function canRespond(r,d,id,now = Date.now()) {
    return !!r.ownerUid && r.status === 'active' && (!r.expiresAt || time(r.expiresAt) > now) &&
        eligible(d,now) && (!r.targetDonorId || r.targetDonorId === id) &&
        isCompatible(d.bloodGroup,r.bloodGroup) && r.location &&
        distance(r.location,d.location) <= r.radius &&
        !r.donorResponses?.some(item => item.donorId === id);
}

function pledges(r) {
    return (r.donorResponses || []).filter(item => item.response === 'accepted');
}

function respond(r,d,id,response,now = new Date()) {
    requireThat(['accepted','rejected'].includes(response),'Invalid response.');
    requireThat(canRespond(r,d,id,+now),'This request is no longer available to you.',409);
    const donorResponses = [...(r.donorResponses || []),{donorId:id,response,respondedAt:now}];
    const unitsPledged = pledges({donorResponses}).length;
    requireThat(unitsPledged <= r.unitsRequired,'Already filled.',409);
    return {donorResponses,unitsPledged,status:unitsPledged === r.unitsRequired ? 'matched':'active',updatedAt:now};
}
module.exports = {matchingStatus,coordinates,eligible,distance,canRespond,pledges,respond,day,time};
