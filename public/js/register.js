// =============================================
// BLOOD-BRIDGE — MULTI-STEP DONOR REGISTRATION
// =============================================

let step = 1;
let selectedGroup = '';
let userLat = null;
let userLon = null;

const formData = {};

function esc(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function showError(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
}
function hideError(id) {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
}

function goTo(n) {
    // Update stepper
    document.querySelectorAll('.bb-step').forEach(function (s) {
        const sn = parseInt(s.dataset.step);
        s.classList.remove('active', 'done');
        if (sn === n) s.classList.add('active');
        else if (sn < n) {
            s.classList.add('done');
            s.querySelector('.bb-step-num').textContent = '✓';
        } else {
            s.querySelector('.bb-step-num').textContent = sn;
        }
    });

    ['step1','step2','step3'].forEach(function (id, i) {
        document.getElementById(id).style.display = (i + 1 === n) ? 'block' : 'none';
    });
    step = n;
}

// Blood group selection
document.getElementById('bloodGrid1').addEventListener('click', function (e) {
    const btn = e.target.closest('.bb-blood-btn');
    if (!btn) return;
    document.querySelectorAll('.bb-blood-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedGroup = btn.dataset.group;
});

// Step 1 → 2
document.getElementById('step1Next').addEventListener('click', function () {
    hideError('step1Error');
    const name = document.getElementById('regName').value.trim();
    const phone = document.getElementById('regPhone').value.trim();

    if (!document.getElementById('regEmail').checkValidity()) {
        return showError('step1Error', 'Enter a valid email address.');
    }
    if (!['regAge','regWeight'].every(id=>document.getElementById(id).value && document.getElementById(id).checkValidity())) return showError('step1Error','Enter age (18-65) and weight (45-250 kg).');
    if (!name) return showError('step1Error', 'Full name is required.');
    if (!/^[6-9]\d{9}$/.test(phone)) return showError('step1Error', 'Enter a valid 10-digit Indian mobile number.');
    if (!selectedGroup) return showError('step1Error', 'Please select a blood group.');

    formData.name = name;
    formData.phone = phone;
    formData.email = document.getElementById('regEmail').value.trim();
    formData.bloodGroup = selectedGroup;
    formData.lastDonationDate = document.getElementById('regLastDonation').value || null;

    goTo(2);
});

// Step 2 → 3
document.getElementById('step2Next').addEventListener('click', function () {
    hideError('step2Error');
    formData.city = document.getElementById('regCity').value;
    formData.area = document.getElementById('regArea').value.trim();
    formData.latitude = userLat;
    formData.longitude = userLon;
    formData.availableNow = document.getElementById('regReady').checked;

    buildReview();
    goTo(3);
});

document.getElementById('step2Back').addEventListener('click', function () { goTo(1); });
document.getElementById('step3Back').addEventListener('click', function () { goTo(2); });

// =============================================
// GPS + NOMINATIM REVERSE GEOCODE
// =============================================

document.getElementById('gpsBtn').addEventListener('click', async function () {
    const btn  = this;
    const hint = document.getElementById('gpsHint');
    const box  = document.getElementById('gpsBox');

    if (!navigator.geolocation) {
        hint.textContent = 'Geolocation not supported by your browser.';
        return;
    }

    // Visual feedback — detecting
    box.classList.add('locating');
    box.classList.remove('located');
    btn.style.color  = '#d97706';
    hint.textContent = 'Getting GPS position…';
    btn.disabled     = true;

    navigator.geolocation.getCurrentPosition(
        async function (pos) {
            userLat = pos.coords.latitude;
            userLon = pos.coords.longitude;

            hint.textContent = 'Position found — identifying city & area…';

            try {
                // OpenStreetMap Nominatim — free, no key required
                const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${userLat}&lon=${userLon}&accept-language=en&addressdetails=1`;
                const res  = await fetch(url, { headers: { 'Accept-Language': 'en' } });
                const data = await res.json();
                const addr = data.address || {};

                // ---- Detect city ----
                const detectedCity =
                    addr.city            ||
                    addr.town            ||
                    addr.municipality    ||
                    addr.county          ||
                    addr.state_district  ||
                    addr.state           ||
                    '';

                // ---- Detect neighbourhood / area ----
                const detectedArea =
                    addr.suburb          ||
                    addr.neighbourhood   ||
                    addr.village         ||
                    addr.quarter         ||
                    addr.residential     ||
                    addr.road            ||
                    '';

                // Auto-fill City dropdown
                if (detectedCity) {
                    setDropdownCity(detectedCity);
                }

                // Auto-fill Area input (only if user hasn't typed anything)
                const areaInput = document.getElementById('regArea');
                if (areaInput && detectedArea && !areaInput.value.trim()) {
                    areaInput.value = detectedArea;
                }

                // Update hint text
                const parts = [detectedArea, detectedCity, addr.state].filter(Boolean);
                hint.textContent = parts.length
                    ? `📍 ${parts.join(', ')} — GPS captured.`
                    : `📍 ${userLat.toFixed(4)}, ${userLon.toFixed(4)} — captured.`;

                // Success state
                box.classList.remove('locating');
                box.classList.add('located');
                btn.style.color = '#16a34a';

            } catch (e) {
                console.warn('Nominatim error:', e);
                hint.textContent = `GPS ${userLat.toFixed(4)}, ${userLon.toFixed(4)} — captured. (City auto-detect failed)`;
                box.classList.remove('locating');
                box.classList.add('located');
                btn.style.color = '#16a34a';
            }

            btn.disabled = false;
        },
        function (err) {
            console.error('GPS error:', err);
            hint.textContent = 'Could not get location. Please allow location access and try again.';
            box.classList.remove('locating');
            btn.style.color  = '';
            btn.disabled     = false;
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
});

/** Match detected city string to the nearest option in #regCity dropdown */
function setDropdownCity(detected) {
    const sel = document.getElementById('regCity');
    if (!sel) return;
    const lower = detected.toLowerCase();

    // 1. Exact match (case-insensitive)
    for (const opt of sel.options) {
        if (opt.value.toLowerCase() === lower) { sel.value = opt.value; return; }
    }
    // 2. Partial match — dropdown value inside detected city name, or vice versa
    for (const opt of sel.options) {
        const ov = opt.value.toLowerCase();
        if (ov && (lower.includes(ov) || ov.includes(lower))) { sel.value = opt.value; return; }
    }
    // 3. No match — leave unchanged
}

function buildReview() {
    const grid = document.getElementById('reviewGrid');
    const rows = [
        ['Name', formData.name],
        ['Phone', '+91 ' + formData.phone],
        ['Email', formData.email || '—'],
        ['Blood group', formData.bloodGroup],
        ['City', formData.city],
        ['Last donation', formData.lastDonationDate || 'Never / not said'],
        ['Availability', formData.availableNow ? 'Active & on-call' : 'Paused'],
        ['Location', userLat ? 'GPS ' + userLat.toFixed(3) + ', ' + userLon.toFixed(3) : 'City centre']
    ];
    grid.innerHTML = rows.map(([l, v]) => `
        <div class="bb-review-row">
            <span class="bb-review-label">${esc(l)}</span>
            <span class="bb-review-value">${esc(v)}</span>
        </div>
    `).join('');
}

// Submit
document.getElementById('submitBtn').addEventListener('click', async function () {
    hideError('step3Error');
    if (!document.getElementById('regConsent').checked) {
        return showError('step3Error', 'Please confirm your consent to demo matching.');
    }

    this.disabled = true;
    this.textContent = 'Registering...';

    try {
        const payload = {
            name: formData.name,
            phone: formData.phone,
            email: formData.email || undefined,
            bloodGroup: formData.bloodGroup,
            city: formData.city,
            area: formData.area || undefined,
            latitude: userLat,
            longitude: userLon,
            lastDonationDate: formData.lastDonationDate || null,
            availableNow: formData.availableNow,
            age: +document.getElementById('regAge').value,
            weight: +document.getElementById('regWeight').value,
            consent: document.getElementById('regConsent').checked
        };

        const res = await fetch('/api/donors/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!res.ok) {
            showError('step3Error', data.message || 'Registration failed. Please try again.');
            return;
        }

        // Show success
        document.getElementById('step3').style.display = 'none';
        document.getElementById('stepper').style.display = 'none';
        document.getElementById('registerHeading').style.display = 'none';
        document.getElementById('successCard').style.display = 'block';
        document.getElementById('successCard').focus();

    } catch (e) {
        showError('step3Error', 'Server error. Please try again.');
    } finally {
        this.disabled = false;
        this.textContent = 'Register donor';
    }
});
