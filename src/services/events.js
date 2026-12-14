const {db} = require('../config/firebase');
const {closeRequest} = require('../controllers/emergencyController');
const clients = new Set();
let timer;
function notify() {
    if (timer) return;
    timer = setTimeout(()=>{
        for(const res of clients) res.write('data: refresh\n\n');
        timer = null;
    },300);
}
function stream(req,res) {
    res.set({'Content-Type':'text/event-stream','Cache-Control':'no-cache','X-Accel-Buffering':'no'});
    res.write('retry: 5000\n\n');
    clients.add(res);
    const keepAlive = setInterval(()=>res.write(': ping\n\n'),20000);
    res.on('close',()=>{clients.delete(res);clearInterval(keepAlive)});
}
function start() {
    for(const name of ['emergencyRequests','donors','hospitals']) {
        function watch() {
            db.collection(name).onSnapshot(notify,()=>{
                console.warn('Live updates unavailable for',name);
                setTimeout(watch,30000).unref();
            });
        }
        watch();
    }
    setInterval(async()=>{
        try {
            const snap = await db.collection('emergencyRequests').where('status','==','active').get();
            for(const doc of snap.docs) {
                if(doc.data().expiresAt?.toMillis() <= Date.now()) await closeRequest(doc.ref,'expired');
            }
        } catch { console.warn('Expiry check failed'); }
    },60000).unref();
}
module.exports = {stream,start,notify};
