const $ = id=>document.getElementById(id);
const esc = value=>String(value??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const date = t=>t ? new Date(t._seconds ? t._seconds*1000 : t).toLocaleDateString('en-IN'):'—';
const groups=['A+','A-','B+','B-','AB+','AB-','O+','O-'];
let state,version=0,pending=false;
let toastTimer;
function notice(text,error=false){
    const toast=$('bbToast');
    toast.setAttribute('data-error', String(error));
    toast.textContent=text;
    toast.style.display=text?'block':'none';
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>toast.style.display='none',4000);
}
$('switchProfile').onclick=async()=>{
    const {auth,sdk}=await session;
    await sdk.signOut(auth);
    location.replace('/login.html');
};
const section=(title,body)=>'<div class="bb-dispatch-item"><div class="bb-dispatch-patient">'+title+'</div>'+body+'</div>';
const metrics=items=>items.map(([label,n])=>'<div class="bb-dispatch-top">'+esc(label)+'<strong>'+esc(n)+'</strong></div>').join('');
const action=(label,op,id)=>'<button class="'+(['rejected','cancel','withdrawn'].includes(op)?'bb-reject-btn':'bb-accept-btn')+'" data-op="'+op+'" data-id="'+esc(id)+'">'+label+'</button>';
function rows(list,mode){
    return list.map(r=>{
        let controls='';
        const open=['matched','active'].includes(r.status);
        if(mode==='dispatch') controls=action('Accept','accepted',r.id)+action('Decline','rejected',r.id);
        if(mode==='assigned') controls=action('Withdraw','withdrawn',r.id);
        if(mode==='owned' && open) controls=action('Cancel request','cancel',r.id);
        if(r.status==='matched' && (mode==='hospital'||(mode==='owned'&&!r.hospitalId))) controls+=action('Confirm all donations','complete',r.id);
        const details=[r.city,r.urgencyLevel,r.status,r.distance!=null?r.distance+' km':'',r.ward,r.contactPhone].filter(Boolean);
        return '<div class="bb-dispatch-item"><div class="bb-dispatch-top"><span class="bb-dispatch-blood">'+esc(r.bloodGroup)+'</span><span class="bb-dispatch-time">'+esc(r.urgencyLevel)+'</span></div>'+
            '<div class="bb-dispatch-patient">'+esc(r.hospitalName)+'</div><div class="bb-dispatch-hospital">'+esc(details.filter(x=>x!==r.urgencyLevel).join(' / '))+' &middot; '+Number(r.unitsPledged)+'/'+Number(r.unitsRequired)+' pledged</div>'+
            '<div class="bb-dispatch-btns">'+controls+'</div></div>';
    }).join('')||'<p>Nothing here yet.</p>';
}
function upload(type,id){
    const options=type==='donor'?['blood_group_report','medical_report']:['hospital_registration_certificate','hospital_license','blood_bank_certificate'];
    const title=type==='donor'?'Documents (OPTIONAL)':'Submit a sample document for review';
    const hint=type==='donor'?'<p>Use fictional samples only. Uploads and reviews do not affect demo matching.</p>':'';
    return '<details><summary>'+title+'</summary>'+hint+'<form data-form="upload">'+
        '<input type="hidden" name="ownerId" value="'+esc(id)+'"><input type="hidden" name="ownerType" value="'+type+'">'+
        '<select aria-label="Document type" name="documentType">'+options.map(o=>'<option value="'+o+'">'+o.replaceAll('_',' ')+'</option>').join('')+'</select>'+
        '<input aria-label="Sample file" type="file" name="document" required accept=".pdf,.jpg,.jpeg,.png"><button class="bb-accept-btn">Upload · 5 MB max</button></form></details>';
}
function hospital(h){
    const verified=h.verificationStatus==='verified';
    return section(esc(h.hospitalName)+' · '+esc(h.verificationStatus),verified?
        '<p>Simulated inventory · Updated '+date(h.inventoryUpdatedAt)+'</p>'+metrics(groups.map(g=>[g,h.inventory?.[g]??0]))+
        '<details><summary>Update stock</summary><form data-form="stock" data-id="'+esc(h.id)+'"><select name="group" aria-label="Group">'+groups.map(g=>'<option>'+g+'</option>').join('')+'</select>'+
        '<label>Units<input name="units" type="number" min="0" max="10000" required></label><button>Save stock</button></form></details>':upload('hospital',h.id));
}
let view='alerts';
const text=(id,value)=>$(id).textContent=value;
function render(s){
    const d=s.donor;
    const name=d?.name || s.hospitals[0]?.hospitalName || s.email;
    $('dashboardWrap').style.display='block';
    $('verifyPhone').disabled=$('logDonation').disabled=false;
    text('profileAvatar',name.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase());
    text('profileName',name);
    text('profileSub',d?[d.bloodGroup,d.city,d.synthetic?'Synthetic demo donor':d.phone].filter(Boolean).join(' / '):s.email);
    text('statsBadge',d?.bloodGroup || (s.admin?'A':'BB'));
    text('statsName',name);
    const verified = d ? d.emailVerified : s.emailVerified;
    $('statsVerified').setAttribute('data-verified',String(verified));
    text('statsVerified',verified?'Email verified':'Email not verified');
    const matchingEnabled = !!d?.emailVerified;
    $('statusActive').hidden = !matchingEnabled;
    $('statusBreak').hidden = !matchingEnabled;
    text('statusActive',d?.eligible ? 'Active & On-Call' : 'Set available');
    text('statsDonations',d?.donationCount || 0);
    text('statsLives',s.assigned.length);
    text('statsSince',d?.createdAt ? new Date(d.createdAt._seconds ? d.createdAt._seconds*1000 : d.createdAt).toLocaleDateString('en-IN',{month:'short',year:'numeric'}) : '-');
    const labels = {
        active:'ACTIVE', assigned:'Pledge in progress', paused:'Taking a break',
        cooldown:d?.nextEligibleDate?'Demo interval until '+date(d.nextEligibleDate):'Demo interval in progress',
        location:'Location required', unverified:'Verify your email'
    };
    text('statsEligible',d?'Demo matching: '+(labels[d.matchingStatus] || 'Unavailable'):'No donor profile');
    $('statusActive').disabled=!d || !matchingEnabled || !!d.currentEmergencyId || d.availability;
    $('statusBreak').disabled=!d || !matchingEnabled || !!d.currentEmergencyId || !d.availability;
    const body=$('dispatchBody');
    const header=body.previousElementSibling.firstChild;
    header.textContent='Nearby requests ';
    let html='';
    if(view==='profile'){
        header.textContent='My profile ';
        html=d?section('Donor details',!matchingEnabled?esc(d.name)+' &middot; '+esc(s.email):'<form data-form="profile"><input name="name" aria-label="Name" value="'+esc(d.name)+'" required><button class="bb-quick-btn">Save</button></form>'):section('Donor profile','<a href="/register.html">Register as a donor</a>');
    if(d) html+=section('Academic demo','<p>Email verification does not establish medical eligibility.</p>'+upload('donor',d.id));
    }else if(view==='history'){
        header.textContent='Donation history ';
        html=s.history.map(h=>section(esc(h.hospitalName),date(h.createdAt))).join('')||'<div class="bb-dispatch-empty">No confirmed donations yet.</div>';
    }else{
        if(s.assigned.length)html+=rows(s.assigned,'assigned');
        if(s.dispatches.length)html+=rows(s.dispatches,'dispatch');
        if(!d)header.textContent='Account activity ';
        if(s.owned.length)html+=section('My requests',rows(s.owned,'owned'));
        if(s.hospitalRequests.length)html+=section('Hospital requests',rows(s.hospitalRequests,'hospital'));
        if(s.admin)html+=section('Platform overview',metrics(Object.entries(s.analytics))+'<a href="/admin-verification.html">Document review</a>');
        if(!d && !s.hospitals.length && !s.admin)html+=section('Get started','<a href="/register.html">Register as a donor</a> or <a href="/post-request.html">post a request</a>');
    }
    if(view!=='history')html+=s.hospitals.map(hospital).join('');
    if(view!=='alerts')html+='<button class="bb-quick-btn" data-op="back">Back to dispatches</button>';
    const empty = d && !d.eligible
        ? esc(labels[d.matchingStatus] || 'Matching unavailable')
        : 'No matching dispatches yet.';
    body.innerHTML=html||'<div class="bb-dispatch-empty">'+empty+'</div>';
}
$('verifyPhone').onclick=()=>{view='profile';render(state)};
$('logDonation').onclick=()=>{view='history';render(state)};
for(const id of ['statusActive','statusBreak']){
    $(id).onclick=()=>save('donors/'+state.donor.id+'/availability',{available:id==='statusActive'},'PATCH');
}
async function refresh(force=false) {
    if(!force && document.querySelector('details[open]')) {pending=true;return}
    const n=++version;
    try {
        const res=await accountFetch('/api/account'), data=await res.json();
        if(n!==version)return;
        if(data.code==='DONOR_PENDING'){
            $('dashboardWrap').style.display='none';
            location.replace('/donor-verification.html');
            return;
        }
        if(!res.ok)throw Error(data.message);
        if(!state || $('bbToast').textContent.startsWith('Reconnecting'))notice('');
        else if(data.dispatches.some(r=>!state.dispatches.some(old=>old.id===r.id)))notice('New nearby request available.');
        const focus=new URLSearchParams(location.search).get('request');
        if(focus) {
            data.dispatches.sort((a,b)=>Number(b.id===focus)-Number(a.id===focus));
            if(!data.dispatches.some(r=>r.id===focus))notice('Selected request unavailable for this profile.');
        }
        state=data;render(state);
    } catch(e){notice(e.message,true);if(!state){$('dashboardWrap').style.display='block';text('dispatchBody',e.message);for(const key of ['verifyPhone','logDonation','statusActive','statusBreak'])$(key).disabled=true}}
}
async function save(path,body,method='POST'){
    try{
        const options=body instanceof FormData?{body}:{body:JSON.stringify(body),headers:{'Content-Type':'application/json'}};
        const res=await accountFetch('/api/'+path,{method,...options});
        const data=await res.json();
        if(!res.ok)throw Error(data.message);
        notice(data.message||'Saved.');
        await refresh(true);
    }catch(e){notice(e.message,true)}
}
$('dispatchBody').onclick=e=>{
    const {op,id}=e.target.dataset;
    if(!op)return;
    if(op==='back'){view='alerts';render(state);return}
    if(['complete','cancel'].includes(op)){
        if(confirm(op==='complete'?'Confirm that every pledged unit was donated in this simulation?':'Cancel this request?'))save('emergency/'+id+'/'+op,{});
    }else save('emergency/'+id+'/respond',{response:op,donorId:state.donor.id});
};
$('dispatchBody').onsubmit=e=>{
    e.preventDefault();
    const form=e.target, data=new FormData(form);
    if(form.dataset.form==='upload'){
        if(data.get('document').size>5*1024*1024)return notice('Choose a file up to 5 MB.',true);
        return save('documents/upload',data);
    }
    if(form.dataset.form==='profile')return save('donors/'+state.donor.id,{name:data.get('name')},'PATCH');
    save('account/inventory/'+form.dataset.id,{group:data.get('group'),units:+data.get('units')},'PATCH');
};
$('dispatchBody').addEventListener('toggle',()=>{if(pending&&!document.querySelector('details[open]')){pending=false;refresh()}},true);
refresh();
const live=new EventSource('/api/events');
live.onmessage=()=>refresh();
live.onopen=()=>refresh();
live.onerror=()=>notice('Reconnecting to live updates…');
