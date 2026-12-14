// =============================================
// BLOOD-BRIDGE NAVBAR
// =============================================

(function () {

    const next = new URLSearchParams(window.location.search).get('next')?.split('?')[0];
    const currentPath = window.location.pathname === '/login.html' && ['/hospital.html','/hospital-document.html','/register.html','/post-request.html'].includes(next)
        ? next : window.location.pathname;

    function isActive(paths) {
        return paths.some(function (p) {
            return currentPath === p || currentPath.endsWith(p);
        });
    }

    function buildNavbar() {
        const nav = document.createElement('nav');
        nav.className = 'bb-nav';

        const inner = document.createElement('div');
        inner.className = 'bb-nav-inner';

        // Brand
        const brand = document.createElement('a');
        brand.href = '/';
        brand.className = 'bb-nav-brand';
        brand.innerHTML = `
            <div class="bb-nav-logo">🩸</div>
            <span class="bb-nav-brand-name">Blood<span>Bridge</span></span>
        `;

        // Center links
        const ul = document.createElement('ul');
        ul.className = 'bb-nav-links';

        const links = [
            { label: 'Find Donors',        href: '/donors.html',         paths: ['/donors.html'] },
            { label: 'Emergency Requests', href: '/emergency.html',       paths: ['/emergency.html'], dot: true },
            { label: 'Donor Dashboard',    href: '/donor-dashboard.html', paths: ['/donor-dashboard.html', '/login.html'] },
            { label: 'Compatibility Guide',href: '/#compatibility',       paths: [] },
            { label: 'Hospital',           href: '/hospital.html',        paths: ['/hospital.html', '/hospital-document.html'] }
        ];

        links.forEach(function (item) {
            const li = document.createElement('li');
            const a = document.createElement('a');
            a.href = item.href;
            a.textContent = item.label;
            if (isActive(item.paths)) a.classList.add('active');
            if (item.dot) {
                const dot = document.createElement('span');
                dot.className = 'bb-nav-emergency-dot';
                a.appendChild(dot);
            }
            li.appendChild(a);
            ul.appendChild(li);
        });

        // Right actions — no separate Login button; Donor Dashboard in nav IS the login
        const actions = document.createElement('div');
        actions.className = 'bb-nav-actions';

        const registerLink = document.createElement('a');
        registerLink.href = '/register.html';
        registerLink.className = 'bb-btn-ghost';
        registerLink.textContent = 'Register as Donor';
        if (isActive(['/register.html'])) registerLink.classList.add('active');

        const postLink = document.createElement('a');
        postLink.href = '/post-request.html';
        postLink.className = 'bb-btn-red';
        postLink.textContent = 'Post Blood Request';
        if (isActive(['/post-request.html'])) {
            postLink.setAttribute('aria-current','page');
            postLink.href = window.location.pathname === '/login.html'
                ? new URLSearchParams(window.location.search).get('next') : window.location.href;
        }

        actions.appendChild(registerLink);
        actions.appendChild(postLink);

        // Hamburger
        const burger = document.createElement('button');
        burger.className = 'bb-nav-hamburger';
        burger.setAttribute('aria-label', 'Toggle navigation');
        burger.innerHTML = '<span></span><span></span><span></span>';

        const menu = document.createElement('div');
        menu.id = 'bb-navigation';
        menu.className = 'bb-nav-menu';
        burger.type = 'button';
        burger.setAttribute('aria-controls',menu.id);
        burger.setAttribute('aria-expanded','false');
        function setOpen(open) {
            burger.setAttribute('aria-expanded',String(open));
            burger.classList.toggle('open',open);
            menu.classList.toggle('open',open);
        }
        burger.addEventListener('click',()=>setOpen(!menu.classList.contains('open')));
        menu.addEventListener('click',e=>{if(e.target.closest('a')) setOpen(false)});
        nav.addEventListener('keydown',e=>{
            if(e.key==='Escape' && menu.classList.contains('open')){
                setOpen(false);
                burger.focus();
            }
        });
        nav.addEventListener('focusout',e=>{
            if(e.relatedTarget && !nav.contains(e.relatedTarget)) setOpen(false);
        });
        menu.appendChild(ul);
        menu.appendChild(actions);
        inner.appendChild(brand);
        inner.appendChild(burger);
        inner.appendChild(menu);
        nav.appendChild(inner);

        return nav;
    }

    function inject() {
        const navbar = buildNavbar();
        document.body.addEventListener?.('click',e=>{
            const burger=navbar.querySelector('.bb-nav-hamburger.open');
            if(burger && !navbar.contains(e.target)) burger.click();
        });
        const chat = document.createElement('script');
        chat.src = '/js/chat.js';
        if (typeof BB_CITIES === 'undefined') {
            const cities = document.createElement('script');
            cities.src = '/js/cities.js';
            cities.onload = cities.onerror = () => document.body.appendChild(chat);
            document.body.appendChild(cities);
        } else document.body.appendChild(chat);
        const body = document.body;
        if (body.firstChild) body.insertBefore(navbar, body.firstChild);
        else body.appendChild(navbar);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', inject);
    } else {
        inject();
    }

})();
