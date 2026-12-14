// =============================================
// BLOOD-BRIDGE — FIND DONORS PAGE
// =============================================

// ---- Blood compatibility ----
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

// ---- State ----
let displayedDonors = [];
let allDonors    = [];
let userLat      = null;
let userLon      = null;
let userCity     = '';
let selectedGroup = 'all';
let hasSearched  = false;

// ---- Map state ----
let map          = null;
let donorMarkers = [];   // { marker, donorIndex }
let userMarker   = null;

// ---- Helpers ----
function esc(s) {
    return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function avatarColor(bg) {
    const c = { 'O-':'#dc2626','O+':'#e05d2d','A-':'#7c3aed','A+':'#6d28d9','B-':'#2563eb','B+':'#1d4ed8','AB-':'#0891b2','AB+':'#0e7490' };
    return c[bg] || '#e01f3c';
}

// =============================================
// MAP INITIALISATION
// =============================================

function initMap(centerLat, centerLon) {
    if (map) {
        map.setView([centerLat, centerLon], 12);
        return;
    }
    map = L.map('donorMap').setView([centerLat, centerLon], 12);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        referrerPolicy: 'strict-origin-when-cross-origin',
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 18
    }).addTo(map);
}

function clearMapMarkers() {
    donorMarkers.forEach(function (dm) { map.removeLayer(dm.marker); });
    donorMarkers = [];
}

function requesterDistance(km) {
    if (!Number.isFinite(km)) return '';
    if (km === 0) return 'Under 100 m from you';
    return (km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km') + ' from you';
}

function addDonorMarker(donor, index) {
    const lat = donor.location?.latitude  ?? donor.latitude;
    const lon = donor.location?.longitude ?? donor.longitude;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;

    // Custom coloured circle marker
    const icon = L.divIcon({
        className: '',
        html: `<div style="
            width:34px;height:34px;border-radius:50%;
            background:${avatarColor(donor.bloodGroup)};
            color:#fff;font-size:11px;font-weight:700;
            display:flex;align-items:center;justify-content:center;
            border:2.5px solid #fff;
            box-shadow:0 2px 8px rgba(0,0,0,.25);
            cursor:pointer;
            font-family:Inter,sans-serif;
        ">${esc(donor.bloodGroup)}</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        popupAnchor: [0, -20]
    });

    const marker = L.marker([lat, lon], { icon }).addTo(map);

    const area = [donor.area, donor.city].filter(Boolean).join(', ');
    const dist = requesterDistance(donor.distance);

    // Build request URL with donor details pre-filled
    const reqParams = new URLSearchParams({
        bloodGroup: donor.bloodGroup,
        city:       donor.city   || '',
        donorId:    donor.id     || '',
        donorName:  donor.name   || '',
        area:       donor.area   || donor.city || ''
    });

    marker.bindPopup(`
        <div class="bb-map-popup">
            <div class="popup-name">${esc(donor.name)}</div>
            <span class="popup-blood">${esc(donor.bloodGroup)}</span>
            <div class="popup-row">📍 ${esc(area || 'Location on file')}</div>
            ${dist ? `<div class="popup-row">📏 ${esc(dist)}</div>` : ''}
            ${donor.donationCount ? `<div class="popup-row">🩸 ${donor.donationCount} donation${donor.donationCount !== 1 ? 's' : ''}</div>` : ''}
            <div class="popup-row" style="margin-top:8px;">
                <a href="/post-request.html?${reqParams.toString()}"
                   style="display:inline-block;padding:6px 14px;background:#e01f3c;color:#fff;border-radius:5px;font-weight:700;font-size:12px;text-decoration:none;">
                   Request this donor →
                </a>
            </div>
        </div>
    `);

    // Click marker → highlight matching list row
    marker.on('click', function () {
        highlightRow(index);
    });

    donorMarkers.push({ marker, index });
}

function placeUserMarker(lat, lon) {
    if (!map) return;
    if (userMarker) map.removeLayer(userMarker);

    const icon = L.divIcon({
        className: '',
        html: `<div style="
            width:20px;height:20px;border-radius:50%;
            background:#2563eb;border:3px solid #fff;
            box-shadow:0 0 0 3px rgba(37,99,235,.4);
        "></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10]
    });

    userMarker = L.marker([lat, lon], { icon })
        .addTo(map)
        .bindPopup('<strong>📍 Your location</strong>');
}

function fitMapToDonors(donors) {
    if (!map) return;
    const points = [];
    if (Number.isFinite(userLat) && Number.isFinite(userLon)) points.push([userLat, userLon]);
    donors.forEach(function (d) {
        const lat = d.location?.latitude  || d.latitude;
        const lon = d.location?.longitude || d.longitude;
        if (lat && lon) points.push([lat, lon]);
    });
    if (points.length > 1) {
        map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 14 });
    } else if (points.length === 1) {
        map.setView(points[0], 13);
    }
}

// =============================================
// HIGHLIGHT LIST ROW WHEN MAP PIN CLICKED
// =============================================

function highlightRow(index) {
    document.querySelectorAll('.bb-donor-row').forEach(function (r) {
        r.classList.remove('highlighted');
    });
    const row = document.querySelector(`.bb-donor-row[data-index="${index}"]`);
    if (row) {
        row.classList.add('highlighted');
        row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

// =============================================
// GPS + NOMINATIM REVERSE GEOCODE
// =============================================

document.getElementById('useMyLocation').addEventListener('click', function () {
    const btn  = this;
    const hint = document.getElementById('locationHint');

    if (!navigator.geolocation) {
        hint.textContent = 'Geolocation not supported by your browser.';
        return;
    }

    btn.classList.add('locating');
    btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> Locating...`;
    hint.textContent = 'Getting your GPS position…';

    navigator.geolocation.getCurrentPosition(
        async function (pos) {
            userLat = pos.coords.latitude;
            userLon = pos.coords.longitude;

            hint.textContent = 'Position found — identifying city…';

            try {
                // OpenStreetMap Nominatim reverse geocoding (free, no key needed)
                const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${userLat}&lon=${userLon}&accept-language=en`;
                const res  = await fetch(url, {
                    signal: AbortSignal.timeout(4000),
                    headers: { 'Accept-Language': 'en' }
                });
                const data = await res.json();

                // Extract city from address hierarchy
                const addr = data.address || {};
                const detectedCity =
                    addr.city         ||
                    addr.town         ||
                    addr.municipality ||
                    addr.county       ||
                    addr.state_district ||
                    addr.state        ||
                    '';

                if (detectedCity) {
                    // Try to match to our dropdown
                    setDropdownCity(detectedCity);
                    userCity = detectedCity;

                    hint.textContent = `📍 ${detectedCity}${addr.state ? ', ' + addr.state : ''}`;

                    // Show location sidebar card
                    const card = document.getElementById('locationCard');
                    const text = document.getElementById('locationCardText');
                    if (card && text) {
                        text.textContent = `${detectedCity}${addr.state ? ', ' + addr.state : ''} (${userLat.toFixed(4)}, ${userLon.toFixed(4)})`;
                        card.style.display = 'block';
                    }
                } else {
                    hint.textContent = `📍 ${userLat.toFixed(4)}, ${userLon.toFixed(4)}`;
                }

            } catch (e) {
                console.warn('Nominatim error:', e);
                hint.textContent = `📍 ${userLat.toFixed(4)}, ${userLon.toFixed(4)}`;
            }

            btn.classList.remove('locating');
            btn.classList.add('located');
            maybeRefresh();
            btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/></svg> Location set ✓`;
        },
        function (err) {
            btn.classList.remove('locating');
            hint.textContent = 'Could not get location. Please allow access and try again.';
            btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/></svg> Use my location`;
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
});

/** Try to match detected city name to a dropdown option */
function setDropdownCity(detected) {
    const sel = document.getElementById('filterCity');
    if (!sel) return;

    const lower = detected.toLowerCase();
    // First: exact match
    for (const opt of sel.options) {
        if (opt.value.toLowerCase() === lower) { sel.value = opt.value; return; }
    }
    // Second: partial match (city contains detected or vice versa)
    for (const opt of sel.options) {
        const ov = opt.value.toLowerCase();
        if (ov && (lower.includes(ov) || ov.includes(lower))) { sel.value = opt.value; return; }
    }
    // No match — leave dropdown as-is
}

// =============================================
// FETCH DONORS FROM API
// =============================================

let searchVersion = 0;
async function fetchDonors() {
    const version = ++searchVersion;
    document.getElementById('donorLoading').textContent='Searching...';
    document.getElementById('donorLoading').style.display = 'block';
    document.getElementById('donorList').querySelectorAll('.bb-donor-row, .bb-empty').forEach(e => e.remove());

    try {
        const params = new URLSearchParams();
        if (document.getElementById('includeCompat').checked) params.set('compatible','true');
        if (selectedGroup !== 'all') params.set('bloodGroup', selectedGroup);
        const city = document.getElementById('filterCity').value;
        if (city) params.set('city', city);
        if (Number.isFinite(userLat) && Number.isFinite(userLon)) {
            params.set('latitude',  userLat);
            params.set('longitude', userLon);
            params.set('radius',    document.getElementById('filterRadius').value);
        }

        const res  = await fetch('/api/donors?' + params.toString());
        if(!res.ok)throw Error('Search failed');
        const data=await res.json();
        const results=data.donors;
        while(results.length<data.total){
            params.set('offset',results.length);
            const page=await fetch('/api/donors?'+params);
            if(!page.ok) throw Error('Search failed');
            const next=await page.json();
            if(!next.donors.length) break;
            results.push(...next.donors);
        }
        if (version !== searchVersion) return;
        allDonors=results;
    } catch (e) {
        if (version !== searchVersion) return;
        document.getElementById('donorLoading').textContent='Search failed. Try again.';
        allDonors = [];
        clearMapMarkers(); return;
    }

    document.getElementById('donorLoading').style.display = 'none';
    renderDonors();
}

// =============================================
// RENDER DONOR LIST + MAP MARKERS
// =============================================

function renderDonors() {
    const list       = document.getElementById('donorList');
    const nameFilter = document.getElementById('filterName').value.trim().toLowerCase();
    const availFilter= document.getElementById('filterAvail').value;
    const exact      = document.getElementById('exactMatch').checked;
    const compat     = document.getElementById('includeCompat').checked;

    // Clear
    list.querySelectorAll('.bb-donor-row, .bb-empty').forEach(e => e.remove());
    clearMapMarkers();

    // Filter
    let donors = allDonors.filter(function (d) {
        if (nameFilter && !(d.name || '').toLowerCase().includes(nameFilter)) return false;
        if (availFilter === 'available' && d.available === false) return false;
        if (selectedGroup !== 'all') {
            const compatGroups = COMPAT[selectedGroup] || [selectedGroup];
            if (exact && !compat) {
                if (d.bloodGroup !== selectedGroup) return false;
            } else if (compat) {
                if (!compatGroups.includes(d.bloodGroup)) return false;
            }
        }
        return true;
    });

    displayedDonors = donors;
    // Sidebar count
    document.getElementById('sidebarCount').textContent = donors.length;

    if (donors.length === 0) {
        const em = document.createElement('div');
        em.className = 'bb-empty';
        em.textContent = 'No donors found matching your filters.';
        list.appendChild(em);
        if (typeof L !== 'undefined') {
            const located = Number.isFinite(userLat) && Number.isFinite(userLon);
            initMap(located ? userLat : 22.5, located ? userLon : 79);
            if (located) placeUserMarker(userLat,userLon);
            else map.setZoom(4);
            requestAnimationFrame(()=>map.invalidateSize());
        }
        return;
    }

    // Determine map centre
    const firstLat = donors[0].location?.latitude  || donors[0].latitude;
    const firstLon = donors[0].location?.longitude || donors[0].longitude;
    const mapLat   = userLat ?? firstLat ?? 20.5937;
    const mapLon   = userLon ?? firstLon ?? 78.9629;

    initMap(mapLat, mapLon);

    // User marker
    if (Number.isFinite(userLat) && Number.isFinite(userLon)) placeUserMarker(userLat, userLon);

    donors.forEach(function (d, i) {
        // Add map marker
        addDonorMarker(d, i);

        // Build list row
        const initials    = (d.name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
        const donationInfo= d.donationCount
            ? `🩸 ${d.donationCount} donation${d.donationCount !== 1 ? 's' : ''}`
            : '✅ Available for demo matching';
        const distInfo = requesterDistance(d.distance);
        const phone       = d.phone || '';
        const area        = [d.area, d.city].filter(Boolean).join(', ');

        const row = document.createElement('div');
        row.className    = 'bb-donor-row';
        row.dataset.index = i;
        // Build request URL pre-filled with this donor's details
        const reqParams = new URLSearchParams({
            bloodGroup: d.bloodGroup,
            city:       d.city || '',
            donorId:    d.id   || '',
            donorName:  d.name || '',
            area:       d.area || d.city || ''
        });

        row.innerHTML = `
            <div class="bb-donor-avatar" style="background:${avatarColor(d.bloodGroup)}">${esc(initials)}</div>
            <div class="bb-donor-info">
                <div class="bb-donor-name-row">
                    <span class="bb-donor-name">${esc(d.name)}</span>
                    ${d.verified ? '<span class="bb-verified-badge">✓ Email verified</span>' : ''}
                </div>
                <div class="bb-donor-location">${esc(area)}</div>
                <div class="bb-donor-tags">
                    <span class="bb-donor-tag">${esc(donationInfo)}</span>
                    ${distInfo ? `<span class="bb-donor-distance" title="Approximate straight-line distance">${esc(distInfo)}</span>` : ''}
                </div>
            </div>
            <div class="bb-donor-right">
                <span class="bb-blood-badge">${esc(d.bloodGroup)}</span>
                <span class="bb-avail-badge">Available</span>
                ${phone ? `<a class="bb-call-btn" href="tel:${esc(phone)}" onclick="event.stopPropagation()">📞 Call</a>` : ''}
                <button class="bb-request-btn" data-donor-index="${i}" onclick="event.stopPropagation(); openRequestModal(${i})">Request</button>
            </div>
        `;

        // Click row → open popup on map
        row.addEventListener('click', function () {
            const dm = donorMarkers.find(function (m) { return m.index === i; });
            if (dm) {
                dm.marker.openPopup();
                map.panTo(dm.marker.getLatLng(), { animate: true });
            }
            document.querySelectorAll('.bb-donor-row').forEach(r => r.classList.remove('highlighted'));
            row.classList.add('highlighted');
        });

        list.appendChild(row);
    });

    // Fit map bounds to all markers
    fitMapToDonors(donors);

    // Force Leaflet to recalculate size after display:block
    setTimeout(function () { if (map) map.invalidateSize(); }, 100);
}

// =============================================
// SEARCH BUTTON — reveals results
// =============================================

document.getElementById('searchBtn').addEventListener('click', function () {
    // Show results layout, hide placeholder
    document.getElementById('presearch').style.display    = 'none';
    document.getElementById('resultsLayout').style.display = 'grid';
    hasSearched = true;
    fetchDonors();
});

// Allow re-search when filters change ONLY if already searched
function maybeRefresh() {
    if (hasSearched) fetchDonors();
}

// ---- Blood group tabs ----
document.getElementById('groupTabs').addEventListener('click', function (e) {
    const tab = e.target.closest('.bb-group-tab');
    if (!tab) return;
    document.querySelectorAll('.bb-group-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    selectedGroup = tab.dataset.group;
    maybeRefresh();
});

// ---- Dropdown changes ----
['filterCity', 'filterAvail', 'filterRadius'].forEach(function (id) {
    document.getElementById(id).addEventListener('change', maybeRefresh);
});

// ---- Name filter (live, only after search) ----
document.getElementById('filterName').addEventListener('input', function () {
    if (hasSearched) renderDonors();
});

for(const id of ['exactMatch','includeCompat']){
    document.getElementById(id).onchange=function(){
        const other=id==='exactMatch'?'includeCompat':'exactMatch';
        document.getElementById(other).checked=!this.checked;
        for(const key of [id,other])document.getElementById(key+'Label').classList.toggle('checked',document.getElementById(key).checked);
        maybeRefresh();
    };
}
// Enter key on name input triggers search if not yet searched
document.getElementById('filterName').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !hasSearched) {
        document.getElementById('searchBtn').click();
    }
});

// =============================================
// REQUEST MODAL
// =============================================

let modalDonor = null;
let modalUnits = 1;
let modalUrgency = 'CRITICAL';

function openRequestModal(donorIndex) {
    const d = displayedDonors[donorIndex];
    if (!d) return;
    modalDonor = d;
    modalUnits = 1;
    modalUrgency = 'CRITICAL';

    // Reset form
    document.getElementById('mPatientName').value = '';
    document.getElementById('mHospital').value = '';
    document.getElementById('mPhone').value = '';
    document.getElementById('mUnitVal').textContent = '1';
    document.getElementById('mError').style.display = 'none';
    document.querySelectorAll('.bb-mf-utab').forEach(t => t.classList.toggle('active', t.dataset.u === 'CRITICAL'));

    // Restore body if it was replaced by success state
    const body = document.getElementById('reqModal').querySelector('.bb-modal-body');
    if (body) body.style.display = '';
    const succ = document.getElementById('reqModal').querySelector('.bb-modal-success');
    if (succ) succ.remove();

    // Fill donor info in header
    const initials = (d.name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    const avatarEl = document.getElementById('reqAvatar');
    avatarEl.textContent = initials;
    avatarEl.style.background = avatarColor(d.bloodGroup);

    document.getElementById('reqDonorName').textContent = d.name || '—';
    const meta = [d.bloodGroup, d.city, d.area, requesterDistance(d.distance), d.verified ? '✓ Email verified' : ''].filter(Boolean).join(' · ');
    document.getElementById('reqDonorMeta').textContent = meta;

    // Open backdrop
    document.getElementById('reqModalBackdrop').classList.add('open');
    document.body.style.overflow = 'hidden';
    document.getElementById('mPatientName').focus();
}

function closeRequestModal() {
    document.getElementById('reqModalBackdrop').classList.remove('open');
    document.body.style.overflow = '';
    modalDonor = null;
}

// Close on backdrop click
document.getElementById('reqModalBackdrop').addEventListener('click', function (e) {
    if (e.target === this) closeRequestModal();
});

// Close button
document.getElementById('reqModalClose').addEventListener('click', closeRequestModal);

// Escape key
document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeRequestModal();
});

// Units stepper
document.getElementById('mUnitMinus').addEventListener('click', function () {
    if (modalUnits > 1) { modalUnits--; document.getElementById('mUnitVal').textContent = modalUnits; }
});


// Urgency tabs
document.getElementById('mUrgencyTabs').addEventListener('click', function (e) {
    const tab = e.target.closest('.bb-mf-utab');
    if (!tab) return;
    document.querySelectorAll('.bb-mf-utab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    modalUrgency = tab.dataset.u;
});

// Submit
document.getElementById('mSubmitBtn').addEventListener('click', async function () {
    const errEl = document.getElementById('mError');
    errEl.style.display = 'none';

    const patientName = document.getElementById('mPatientName').value.trim();
    const hospital    = document.getElementById('mHospital').value.trim();
    const phone       = document.getElementById('mPhone').value.trim();

    if (!patientName) { errEl.textContent = 'Patient name is required.'; errEl.style.display = 'block'; return; }
    if (!hospital)    { errEl.textContent = 'Hospital name is required.'; errEl.style.display = 'block'; return; }
    if (!phone || !/^[6-9]\d{9}$/.test(phone)) { errEl.textContent = 'Enter a valid 10-digit contact number.'; errEl.style.display = 'block'; return; }

    this.disabled = true;
    this.textContent = 'Sending request…';

    try {
        const res = await postBloodRequest({
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                patientName,
                bloodGroup:    modalDonor.bloodGroup,
                unitsRequired: modalUnits,
                hospitalName:  hospital,
                city:          modalDonor.city || '',
                urgencyLevel:  modalUrgency,
                contactPhone:  phone,
                targetDonorId: modalDonor.id || undefined,

                radius:        25
            })
        });

        const data = await res.json();

        if (!res.ok || !data.success) {
            errEl.textContent = data.message || 'Failed to send request. Please try again.';
            errEl.style.display = 'block';
            return;
        }

        // Show success state inside modal
        const modalEl = document.getElementById('reqModal');
        const bodyEl  = modalEl.querySelector('.bb-modal-body');
        bodyEl.style.display = 'none';

        const donorPhone = modalDonor.phone || '';
        const succEl = document.createElement('div');
        succEl.className = 'bb-modal-success';
        succEl.innerHTML = `
            <div class="bb-modal-success-icon">✅</div>
            <h3>Request sent!</h3>
            ${data.guest ? '<a href="/post-request.html#guestRequests">Track guest request</a>' : ''}
            <p>
                <strong>${esc(modalDonor.name)}</strong> (${esc(modalDonor.bloodGroup)}) can see this direct request on their dashboard.
            </p>
            ${donorPhone ? `<a class="bb-modal-success-phone" href="tel:${esc(donorPhone)}">📞 Call ${esc(modalDonor.name)} directly: ${esc(donorPhone)}</a>` : ''}
            <button class="bb-modal-done-btn" id="mDoneBtn">Done — back to search</button>
        `;
        modalEl.appendChild(succEl);
        document.getElementById('mDoneBtn').addEventListener('click', closeRequestModal);

    } catch (err) {
        errEl.textContent = 'Server error. Please try again.';
        errEl.style.display = 'block';
    } finally {
        this.disabled = false;
        this.textContent = 'Send request to this donor';
    }
});

// Reuse the page controls for exact searches opened from chat.
function openChatSearch() {
    const params = new URLSearchParams(location.search);
    if (params.get('from') !== 'chat') return;
    const group = params.get('bloodGroup');
    const city = params.get('city');
    const select = document.getElementById('filterCity');
    if (city && !Array.from(select.options).some(o => o.value === city)) return;
    if (city) select.value = city;
    if (group && Object.hasOwn(COMPAT,group)) {
        document.querySelector('.bb-group-tab[data-group="'+group+'"]').click();
        document.getElementById('exactMatch').click();
    }
    document.getElementById('searchBtn').click();
}
if (document.readyState==='loading' || document.readyState==='interactive') {
    document.addEventListener('DOMContentLoaded',openChatSearch);
} else openChatSearch();
