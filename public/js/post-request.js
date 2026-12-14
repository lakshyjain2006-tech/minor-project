let selectedBloodGroup = '';
let selectedUrgency = 'CRITICAL';
let units = 1;

function esc(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function avatarColor(bg) {
    const c = { 'O-':'#dc2626','O+':'#e05d2d','A-':'#7c3aed','A+':'#6d28d9','B-':'#2563eb','B+':'#1d4ed8','AB-':'#0891b2','AB+':'#0e7490' };
    return c[bg] || '#e01f3c';
}

// =============================================
// READ URL PARAMS — pre-fill from donor card
// =============================================

(function prefillFromParams() {
    const params = new URLSearchParams(window.location.search);
    const bg         = params.get('bloodGroup');
    const city       = params.get('city');
    const donorName  = params.get('donorName');
    const donorId    = params.get('donorId');
    const area       = params.get('area');

    window._requestedDonorId=donorId;
    // Show donor context banner
    if (donorName) {
        const banner = document.getElementById('donorContextBanner');
        const initials = donorName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

        document.getElementById('ctxAvatar').textContent = initials;
        document.getElementById('ctxAvatar').style.background = bg ? avatarColor(bg) : '#e01f3c';
        document.getElementById('ctxName').textContent = 'Requesting: ' + donorName;
        document.getElementById('ctxSub').textContent  = [bg, area || city].filter(Boolean).join(' · ') + ' · Blood group pre-selected';

        if (banner) banner.style.display = 'flex';
    }

    // Pre-select blood group button
    if (bg && /^[ABO]{1,2}[+-]$/.test(bg)) {
        const btn = document.querySelector(`#pBloodGrid .bb-blood-btn[data-group="${bg}"]`);
        if (btn) {
            document.querySelectorAll('#pBloodGrid .bb-blood-btn').forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            selectedBloodGroup = bg;
            // Trigger pre-match after cities are loaded
            setTimeout(updatePreMatch, 300);
        }
    }

    // Pre-select city in dropdown (wait for cities.js to populate it)
    if (city) {
        setTimeout(function () {
            const sel = document.getElementById('pCity');
            if (!sel) return;
            const lower = city.toLowerCase();
            for (const opt of sel.options) {
                if (opt.value.toLowerCase() === lower) { sel.value = opt.value; break; }
            }
            if (selectedBloodGroup) updatePreMatch();
        }, 200);
    }

    // Pre-fill patient name if passed
    const patientParam = params.get('patient');
    if (patientParam) {
        const pn = document.getElementById('pPatientName');
        if (pn && !pn.value) pn.value = patientParam;
    }

    // Pre-fill hospital if passed
    const hospitalParam = params.get('hospital');
    if (hospitalParam) {
        const ph = document.getElementById('pHospital');
        if (ph && !ph.value) ph.value = hospitalParam;
    }
})();

function showToast(msg, type) {
    const t = document.getElementById('postToast');
    if (!t) return;
    t.textContent = msg;
    t.style.display = 'block';
    if (type === 'error') {
        t.style.background = '#fee2e2'; t.style.borderColor = '#fca5a5'; t.style.color = '#991b1b';
    } else {
        t.style.background = '#dcfce7'; t.style.borderColor = '#86efac'; t.style.color = '#166534';
    }
    setTimeout(() => { t.style.display = 'none'; }, 4000);
}

// Blood group selection
document.getElementById('pBloodGrid').addEventListener('click', function (e) {
    const btn = e.target.closest('.bb-blood-btn');
    if (!btn) return;
    document.querySelectorAll('#pBloodGrid .bb-blood-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedBloodGroup = btn.dataset.group;
    updatePreMatch();
});

// Units
document.getElementById('unitMinus').addEventListener('click', function () {
    if (units > 1) { units--; document.getElementById('unitVal').textContent = units; }
});
document.getElementById('unitPlus').addEventListener('click', function () {
    if (!window._requestedDonorId && units < 10) { units++; document.getElementById('unitVal').textContent = units; }
});

// Urgency tabs
document.getElementById('urgencyTabs').addEventListener('click', function (e) {
    const tab = e.target.closest('.bb-urgency-tab');
    if (!tab) return;
    document.querySelectorAll('.bb-urgency-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    selectedUrgency = tab.dataset.urgency;
});

// Live pre-match preview
async function updatePreMatch() {
    if (!selectedBloodGroup) return;
    const body = document.getElementById('prematchBody');
    body.innerHTML = 'Loading...';
    try {
        const city = document.getElementById('pCity').value;
        const res = await fetch(`/api/donors/count?bloodGroup=${encodeURIComponent(selectedBloodGroup)}&city=${encodeURIComponent(city)}`);
        const data = await res.json();
        if(!res.ok)throw Error();
        const count = data.count || data.total || 0;
        body.innerHTML = `
            <div class="bb-prematch-count">${count}</div>
            <div>compatible donor${count !== 1 ? 's' : ''} in ${esc(city)} for <strong>${esc(selectedBloodGroup)}</strong> available in this city.</div>
        `;
    } catch (e) {
        body.innerHTML = `Select a blood group and city to see matching donors.`;
    }
}

document.getElementById('pCity').addEventListener('change', function () {
    if (selectedBloodGroup) updatePreMatch();
});

// Form submit
document.getElementById('postForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const errEl = document.getElementById('postError');
    errEl.style.display = 'none';

    const patientName = document.getElementById('pPatientName').value.trim();
    const hospital = document.getElementById('pHospital').value.trim();
    const phone = document.getElementById('pPhone').value.trim();

    if (!patientName) { errEl.textContent = 'Patient name is required.'; errEl.style.display = 'block'; return; }
    if (!selectedBloodGroup) { errEl.textContent = 'Please select a blood group.'; errEl.style.display = 'block'; return; }
    if (!hospital) { errEl.textContent = 'Hospital name is required.'; errEl.style.display = 'block'; return; }
    if (phone && !/^[6-9]\d{9}$/.test(phone)) { errEl.textContent = 'Enter a valid 10-digit phone number.'; errEl.style.display = 'block'; return; }

    const btn = document.getElementById('postSubmitBtn');
    btn.disabled = true;
    btn.textContent = 'Posting...';

    try {
        const city = document.getElementById('pCity').value;


        const payload = {
            patientName,
            age: document.getElementById('pAge').value ? Number(document.getElementById('pAge').value) : undefined,
            gender: document.getElementById('pGender').value || undefined,
            bloodGroup: selectedBloodGroup,
            unitsRequired: units,
            hospitalName: hospital,
            ward: document.getElementById('pWard').value.trim() || undefined,
            city,
            urgencyLevel: selectedUrgency,
            contactPhone: phone || undefined,
            targetDonorId: window._requestedDonorId || undefined,
            hospitalId: hospitalOptions.get(hospital)?.id,
            radius: 25
        };

        const res = await postBloodRequest({
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!res.ok) {
            errEl.textContent = data.message || 'Failed to post request.';
            errEl.style.display = 'block';
            return;
        }

        if (data.guest) {
            window.location.replace('/post-request.html?posted='+encodeURIComponent(data.requestId)+'#guestRequests');
            return;
        }
        showToast('✅ Emergency request posted! Track responses on your dashboard.');
        setTimeout(() => { window.location.href = '/donor-dashboard.html'; }, 2000);

    } catch (err) {
        errEl.textContent = 'Server error. Please try again.';
        errEl.style.display = 'block';
    } finally {
        btn.disabled = false;
        btn.textContent = 'Post emergency request';
    }
});

const hospitalOptions = new Map();
const hospitalInput = document.getElementById('pHospital');
fetch('/api/hospitals/verified').then(r=>r.json()).then(({hospitals})=>{
    for(const h of hospitals){
        const label = h.hospitalName+' ('+h.city+')';
        hospitalOptions.set(label,h);
        document.getElementById('verifiedHospital').append(new Option(label,label));
    }
    hospitalInput.addEventListener('input',()=>{
        const h=hospitalOptions.get(hospitalInput.value.trim());
        if(h){
            document.getElementById('pCity').value=h.city;
            updatePreMatch();
        }
    });
}).catch(()=>{hospitalInput.title='Directory unavailable. Enter a hospital manually.'});

const guestPanel=document.getElementById('guestRequests');
const guestList=document.getElementById('guestList');
async function loadGuestRequests(){
    try {
        const result=await fetch('/api/emergency/guest',{cache:'no-store'});
        if (!result.ok) throw Error();
        const {requests}=await result.json();
        guestPanel.hidden=!requests.length;
        guestList.replaceChildren();
        for(const r of requests){
            const row=document.createElement('div');
            row.className='bb-guest-row';
            const label=document.createElement('span');
            label.textContent=[r.hospitalName,r.city,r.bloodGroup,r.status,r.unitsPledged+'/'+r.unitsRequired+' pledged'].join(' ? ');
            row.append(label);
            function action(op,title){
                const button=document.createElement('button');
                button.type='button';
                button.textContent=title;
                button.onclick=async()=>{
                    if (!confirm(title+'?')) return;
                    button.disabled=true;
                    try {
                        const response=await fetch('/api/emergency/'+r.id+'/'+op,{
                            method:'POST',headers:{'Content-Type':'application/json'},body:'{}'
                        });
                        if(!response.ok) throw Error();
                        await loadGuestRequests();
                    } catch {showToast('Could not update request. Refresh and try again.','error')}
                    finally {button.disabled=false}
                };
                row.append(button);
            }
            if (r.status==='matched' && !r.hospitalId) action('complete','Confirm demo donations');
            if (['active','matched'].includes(r.status)) action('cancel','Cancel request');
            guestList.append(row);
        }
    } catch {
        guestPanel.hidden=false;
        guestList.textContent='Could not load guest requests. Try Refresh.';
    }
}
document.getElementById('refreshGuest').onclick=loadGuestRequests;
loadGuestRequests().then(()=>{
    if(location.hash!=='#guestRequests') return;
    if(new URLSearchParams(location.search).has('posted')){
        showToast('Request posted. Track pledges in this browser.');
        history.replaceState(null,'','/post-request.html#guestRequests');
    }
    if(!guestPanel.hidden) guestPanel.scrollIntoView({block:'center'});
});
