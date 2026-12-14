const feedback = document.getElementById('verificationStatus');
const check = document.getElementById('check');


async function checkVerification() {
    check.disabled = true;

    try {
        const {auth} = await session;
        document.getElementById('accountEmail').textContent = auth.currentUser?.email || '';
        const res = await accountFetch('/api/donors/verification', {method:'POST'});
        const data = await res.json();
        if (!res.ok) throw Error(data.message);
        location.replace('/donor-dashboard.html');
    } catch (error) {
        feedback.textContent = error.message;
    } finally {
        check.disabled = false;
    }
}
document.getElementById('switchAccount').onclick = async () => {
    const {auth,sdk} = await session;
    await sdk.signOut(auth);
    location.replace('/login.html?next=%2Fdonor-verification.html');
};
check.onclick = checkVerification;
checkVerification();
