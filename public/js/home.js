// =============================================
// BLOOD-BRIDGE HOME PAGE
// =============================================

// Blood compatibility map
const COMPAT = {
    'O-':  ['O-'],
    'O+':  ['O-', 'O+'],
    'A-':  ['O-', 'A-'],
    'A+':  ['O-', 'O+', 'A-', 'A+'],
    'B-':  ['O-', 'B-'],
    'B+':  ['O-', 'O+', 'B-', 'B+'],
    'AB-': ['O-', 'A-', 'B-', 'AB-'],
    'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+']
};
const ALL_GROUPS = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'];

// ---- Compatibility widget ----
function renderCompatibility(group) {
    const compat = COMPAT[group] || [];
    document.getElementById('bbCompatDesc').innerHTML =
        `Patients with <strong>${group}</strong> can safely receive from:`;

    const container = document.getElementById('bbCompatDonors');
    container.innerHTML = '';
    ALL_GROUPS.forEach(function (g) {
        const btn = document.createElement('span');
        btn.className = 'bb-compat-donor' + (compat.includes(g) ? ' compatible' : '');
        btn.textContent = g;
        container.appendChild(btn);
    });
}

document.getElementById('bbCompatTabs').addEventListener('click', function (e) {
    const tab = e.target.closest('.bb-compat-tab');
    if (!tab) return;
    document.querySelectorAll('.bb-compat-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    renderCompatibility(tab.dataset.group);
});

renderCompatibility('O-');

// ---- Load stats from API ----
async function loadStats() {
    try {
        const res = await fetch('/api/donors/stats');
        if (!res.ok) return;
        const data = await res.json();

        const set = (id, val) => { const el = document.getElementById(id); if (el && val !== undefined) el.textContent = val; };

        set('statDonors', data.activeDonors ?? data.totalDonors ?? '—');
        set('statEmergencies', data.openEmergencies ?? '—');
        set('statUnits', data.unitsPledged ?? '—');
        set('statRegistered', data.totalDonors ?? '—');
        set('statVerified', data.verifiedDonors ?? '—');
        set('statOpenEmergencies', data.openEmergencies ?? '—');
        set('statUnitsPledged', data.unitsPledged ?? '—');
        if (data.requestsFulfilled !== undefined) set('statFulfilled', data.requestsFulfilled + ' requests fulfilled');
        else if (data.unitsPledged) set('statFulfilled', data.unitsPledged + ' units pledged total');

        // Donor pool breakdown
        if (data.byBloodGroup) {
            const pool = document.getElementById('bbDonorPool');
            if (pool) {
                pool.textContent = 'Donor pool by group: ' +
                    Object.entries(data.byBloodGroup)
                        .map(([g, c]) => g + '×' + c)
                        .join(' · ');
            }
        }

        // Alert banner
        const openCount = data.openEmergencies || 0;
        document.getElementById('bbAlertBanner').style.display='none';
        if (openCount > 0) {
            const banner = document.getElementById('bbAlertBanner');
            if (banner) {
                document.getElementById('bbAlertText').textContent =
                    openCount + ' open emergency request' + (openCount > 1 ? 's' : '') + ' live right now.';
                banner.style.display = 'flex';
            }
        }
    } catch (e) {
        console.warn('Stats load failed:', e);
    }
}

// ---- Load emergency ticker ----
async function loadTicker() {
    try {
        const res = await fetch('/api/emergency/recent');
        if (!res.ok) return;
        const data = await res.json();
        if (data.requests) {
            const track = document.getElementById('bbTickerTrack');
            track.textContent = data.requests
                .map(r => `● ${r.bloodGroup} needed at ${r.hospitalName || 'Hospital'} — ${r.city || 'India'} · ${r.urgencyLevel || 'URGENT'}`)
                .join('   ');
        }
    } catch (e) { /* silent */ }
}

// ---- Live feed cards ----
async function loadLiveFeed() {
    try {
        const res = await fetch('/api/emergency/recent?limit=3');
        if (!res.ok) return;
        const data = await res.json();
        if (data.requests) {
            const container = document.getElementById('liveFeedItems');
            if (!container) return;
            container.innerHTML = '';
            data.requests.forEach(function (r) {
                const item = document.createElement('div');
                item.className = 'bb-feed-item';
                const ago = r.createdAt ? timeAgo(r.createdAt) : '';
                const badge=document.createElement('span');
                badge.className='bb-feed-bg';badge.textContent=r.bloodGroup;
                item.append(badge, ' '+r.hospitalName+' '+ago);
                container.appendChild(item);
            });
        }
    } catch (e) { /* silent */ }
}

function timeAgo(ts) {
    let d;
    if (ts && ts._seconds) d = new Date(ts._seconds * 1000);
    else d = new Date(ts);
    const diff = Date.now() - d.getTime();
    const h = Math.floor(diff / 36e5);
    if (h < 1) return 'just now';
    if (h < 24) return h + ' hrs ago';
    return Math.floor(h / 24) + ' days ago';
}

loadStats();
loadTicker();
loadLiveFeed();

new EventSource('/api/events').onmessage=()=>{loadStats();loadTicker();loadLiveFeed()};
