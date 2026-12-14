// =============================================
// BLOOD-BRIDGE — EMERGENCY BULLETIN BOARD
// =============================================

let allRequests = [];
let activeStatus = 'open';

function timeAgo(ts) {
    let d;
    if (ts && ts._seconds) d = new Date(ts._seconds * 1000);
    else d = new Date(ts);
    const diff = Date.now() - d.getTime();
    const h = Math.floor(diff / 3.6e6);
    if (h < 1) return 'just now';
    if (h < 24) return h + ' hrs ago';
    return Math.floor(h / 24) + ' days ago';
}

function esc(s) {
    return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function getUrgencyLabel(r) {
    const level = (r.urgencyLevel || r.urgency || '').toUpperCase();
    if (level.includes('CRITICAL')) return 'CRITICAL';
    if (level.includes('URGENT')) return 'URGENT';
    if (level.includes('ROUTINE')) return 'ROUTINE';
    return 'URGENT';
}

async function fetchRequests() {
    document.getElementById('boardLoading').style.display = 'block';
    clearGrid();
    try {
        const res = await fetch('/api/emergency?limit=50');
        if(!res.ok)throw Error();
        const data = await res.json();
        allRequests = data.requests || data || [];
    } catch (e) {
        document.getElementById('boardLoading').textContent='Unable to load requests. Please retry.'; return;
    }
    document.getElementById('boardLoading').style.display = 'none';
    renderRequests();
}

function clearGrid() {
    const grid = document.getElementById('boardGrid');
    grid.querySelectorAll('.bb-req-card, .bb-board-empty').forEach(el => el.remove());
}

function renderRequests() {
    clearGrid();
    const grid = document.getElementById('boardGrid');
    const city = document.getElementById('boardCity').value;
    const bg = document.getElementById('boardBloodGroup').value;
    const search = document.getElementById('boardSearch').value.trim().toLowerCase();

    let reqs = allRequests.filter(function (r) {
        if (['cancelled','expired'].includes(r.status)) return false;
        if (city && r.city !== city) return false;
        if (bg && r.bloodGroup !== bg) return false;
        if (search) {
            const haystack = [r.patientName, r.hospitalName, r.city, r.bloodGroup].join(' ').toLowerCase();
            if (!haystack.includes(search)) return false;
        }
        if (activeStatus === 'open') return r.status === 'active' || (!r.fulfilled && !r.cancelled);
        if (activeStatus === 'fulfilled') return r.status === 'completed' || !!r.fulfilled;
        if (activeStatus === 'critical') return !r.fulfilled && getUrgencyLabel(r) === 'CRITICAL';
        if (activeStatus === 'urgent') return !r.fulfilled && getUrgencyLabel(r) === 'URGENT';
        if (activeStatus === 'routine') return !r.fulfilled && getUrgencyLabel(r) === 'ROUTINE';
        return true; // 'all'
    });

    if (reqs.length === 0) {
        const em = document.createElement('div');
        em.className = 'bb-board-empty';
        em.textContent = 'No requests found.';
        grid.appendChild(em);
        return;
    }

    reqs.forEach(function (r) {
        const urgency = getUrgencyLabel(r);
        const pledged = r.unitsPledged || r.acceptedCount || 0;
        const needed = r.unitsRequired || r.unitsNeeded || 1;
        const fillPct = Math.min(100, Math.round((pledged / needed) * 100));
        const responses = pledged;
        const ago = r.createdAt ? timeAgo(r.createdAt) : '';

        const hospital = [r.hospitalName, r.ward, r.city].filter(Boolean).join(' · ');
        const patient = esc(r.status==='completed'?'Completed':r.status==='matched'?'All units pledged':'Accepting pledges');

        // Build URL that pre-fills the post-request form with this request's details
        const reqParams = new URLSearchParams({
            bloodGroup: r.bloodGroup || '',
            city:       r.city       || '',
            hospital:   r.hospitalName || '',
            patient:    r.patientName  || '',
            requestId:  r.id           || ''
        });

        const card = document.createElement('div');
        card.className = `bb-req-card urgent-${urgency.toLowerCase()}`;
        card.innerHTML = `
            <div class="bb-req-card-top">
                <div class="bb-req-top-left">
                    <span class="bb-req-blood">${esc(r.bloodGroup)}</span>
                    <span class="bb-urgency-badge ${urgency}">${urgency}</span>
                </div>
                <span class="bb-req-time">${ago}</span>
            </div>
            <div class="bb-req-patient">${patient}</div>
            <div class="bb-req-hospital">
                <span>🏥</span>
                <span>${esc(hospital)}</span>
            </div>
            <div class="bb-req-progress">
                <div class="bb-req-progress-label">${pledged}/${needed} units pledged</div>
                <div class="bb-req-progress-bar">
                    <div class="bb-req-progress-fill" style="width:${fillPct}%"></div>
                </div>
            </div>
            <div class="bb-req-card-footer">
                <span class="bb-req-meta">${urgency} · ${responses} pledge${responses !== 1 ? 's' : ''}</span>
                ${r.status==="active"?`<a class="bb-view-btn" href="/donor-dashboard.html?request=${encodeURIComponent(r.id)}">I Can Help</a>`:""}
            </div>
        `;
        grid.appendChild(card);
    });
}

// Status tabs
document.getElementById('statusTabs').addEventListener('click', function (e) {
    const tab = e.target.closest('.bb-status-tab');
    if (!tab) return;
    document.querySelectorAll('.bb-status-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    activeStatus = tab.dataset.status;
    renderRequests();
});

document.getElementById('boardCity').addEventListener('change', renderRequests);
document.getElementById('boardBloodGroup').addEventListener('change', renderRequests);
document.getElementById('boardSearch').addEventListener('input', renderRequests);

fetchRequests();

new EventSource('/api/events').onmessage=fetchRequests;
