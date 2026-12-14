let sessionPromise;
function loadSession(){
    return sessionPromise??=(async()=>{
    const base = 'https://www.gstatic.com/firebasejs/12.0.0/';
    const [app,sdk] = await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js')]);
    const auth = sdk.getAuth(app.initializeApp(firebaseConfig));
    await auth.authStateReady();
    return {auth,sdk};
})();
}
function signInPage(){
    location.replace('/login.html?next='+encodeURIComponent(location.pathname+location.search));
}
async function accountFetch(url,options={},beforeLogin) {
    const {auth}=await loadSession();
    const user=auth.currentUser;
    if(!user || !user.emailVerified) {
        beforeLogin?.();
        signInPage();
        throw new Error('Please sign in.');
    }
    const target = new URL(url,location.origin);
    if(target.origin!==location.origin || !target.pathname.startsWith('/api/')) throw new Error('Invalid request.');
    const headers=new Headers(options.headers);
    headers.set('Authorization','Bearer '+await user.getIdToken());
    return fetch(target,{...options,headers});
}
async function postBloodRequest(options) {
    let user;
    try { user=(await loadSession()).auth.currentUser; }
    catch { /* Guest posting works even when the Firebase SDK is offline. */ }
    if (user?.emailVerified) return accountFetch('/api/emergency/create',options);
    return fetch('/api/emergency/create',options);
}
const publicForm = ['/post-request.html','/hospital.html','/donors.html','/register.html'].includes(location.pathname);
if(!publicForm && location.pathname!=='/login.html'){
    loadSession().then(({auth})=>{
        if(!auth.currentUser?.emailVerified) signInPage();
    }).catch(()=>alert('Sign-in service unavailable. Check your connection and reload.'));
}

const session = publicForm ? null : loadSession();
