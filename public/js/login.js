const byId = id => document.getElementById(id);
const form = byId('credentials');
const message = byId('message');
const email = byId('email');
const password = byId('password');
const next = new URLSearchParams(location.search).get('next');
const destinations = {
    '/hospital.html': ['Hospital registration', 'Register your hospital and track verification from your account.'],
    '/hospital-document.html': ['Hospital verification', 'Sign in to submit documents for your hospital.'],
    '/donor-verification.html': ['Donor verification', 'Sign in or create an account with the email you registered as a donor.'],
    '/post-request.html': ['Post a blood request', 'Sign in for dashboard tracking or post as a guest from Post Blood Request.'],
    '/admin-verification.html': ['Document review', 'Sign in with your administrator account to review documents.']
};
let destination = new URL('/donor-dashboard.html', location.origin);
try {
    const requested = new URL(next || destination.href, location.origin);
    if (requested.origin === location.origin &&
        (requested.pathname === destination.pathname || Object.hasOwn(destinations, requested.pathname))) {
        destination = requested;
    }
} catch { /* Keep the default dashboard destination. */ }
const context = destinations[destination.pathname];
if (context) {
    byId('context').textContent = context[0];
    byId('description').textContent = context[1];
    document.title = context[0] + ' | BloodBridge';
}

let creating = false;
function status(text, kind = 'info') {
    message.dataset.kind = kind;
    message.textContent = text;
    message.hidden = !text;
}
function setMode(create) {
    creating = create;
    byId('heading').textContent = create ? 'Create account' : 'Welcome back';
    byId('hint').textContent = create ? 'Use your email address or Google to get started.' : 'Sign in to your BloodBridge account.';
    byId('promptText').textContent = create ? 'Already have an account?' : 'New to BloodBridge?';
    byId('toggleMode').textContent = create ? 'Sign in' : 'Create account';
    byId('submitLabel').textContent = create ? 'Create account' : 'Sign in';
    byId('reset').hidden = create;
    password.autocomplete = create ? 'new-password' : 'current-password';
    password.placeholder = create ? 'At least 6 characters' : 'Enter your password';
    password.value = '';
    showPassword(false);
    status('');
}
function showPassword(show) {
    password.type = show ? 'text' : 'password';
    byId('reveal').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    byId('reveal').setAttribute('aria-pressed', String(show));
}
const errors = {
    'auth/invalid-credential': 'Check your email and password, then try again.',
    'auth/email-already-in-use': 'This email already has an account. Sign in or reset your password.',
    'auth/weak-password': 'Choose a stronger password with at least six characters.',
    'auth/popup-blocked': 'Allow pop-ups for this site to continue with Google.',
    'auth/too-many-requests': 'Too many attempts. Please wait before trying again.',
    'auth/unauthorized-domain': 'Sign-in is unavailable on this domain.',
    'auth/network-request-failed': 'Check your connection and try again.'
};
async function run(mode) {
    if (form.getAttribute('aria-busy') === 'true') return;
    if (mode === 'reset' && !email.reportValidity()) return;
    const controls = document.querySelectorAll('.bb-login-card button, .bb-login-card input');
    controls.forEach(el => el.disabled = true);
    form.setAttribute('aria-busy','true');
    status('Please wait…');
    try {
        const {sdk, auth} = await session;
        if (mode === 'reset') {
            await sdk.sendPasswordResetEmail(auth, email.value.trim());
            status('Check your inbox for password reset instructions.', 'success');
            return;
        }
        const result = mode === 'google'
            ? await sdk.signInWithPopup(auth,new sdk.GoogleAuthProvider())
            : await (creating ? sdk.createUserWithEmailAndPassword : sdk.signInWithEmailAndPassword)(
                auth, email.value.trim(), password.value
            );
        if (!result.user.emailVerified) {
            try {
                await sdk.sendEmailVerification(result.user);
            } finally {
                await sdk.signOut(auth);
                setMode(false);
            }
            status('Check your inbox. Verify your email, then sign in again.', 'success');
            return;
        }
        location.replace(destination.href);
    } catch (error) {
        if (error.code === 'auth/popup-closed-by-user') status('');
        else status(errors[error.code] || 'Unable to continue. Please try again.', 'error');
    } finally {
        controls.forEach(el => el.disabled = false);
        form.setAttribute('aria-busy','false');
    }
}
form.addEventListener('submit', e => { e.preventDefault(); run('email'); });
byId('reveal').onclick = () => showPassword(password.type === 'password');
byId('toggleMode').onclick = () => setMode(!creating);
byId('google').onclick = () => run('google');
byId('reset').onclick = () => run('reset');
