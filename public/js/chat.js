(() => {
    const cities = typeof BB_CITIES === 'undefined' ? [] :
        BB_CITIES.flatMap(g=>g.cities).sort((a,b)=>b.length-a.length);
    const search = '/donors.html';
    const dashboard = '/donor-dashboard.html';
    const menu = ['Find donors','Post a request','Become a donor','Matching help'];
    let finding = false;
    async function reply(message) {
        const q = message.toLowerCase().trim().replace(/−/g,'-');
        const wasFinding = finding;
        finding = false;
        const group = q.match(/\b(ab|a|b|o)\s*(\+|-|positive\b|negative\b|pos\b|neg\b)/);
        const words = ' '+q.replace(/[^a-z0-9]+/g,' ').trim()+' ';
        const city = cities.find(c=>words.includes(' '+c.toLowerCase()+' '));
        if (/\b(ambulance|bleeding|life threatening|real emergency|urgent help)\b/.test(q))
            return ['For a real emergency, contact local emergency services immediately. This academic demo cannot arrange care or dispatch help.'];
        if (/\b(medical|eligible|eligibility|safe|medicine|symptoms?|pregnant|disease|can i donate|compatibility|compatible)\b/.test(q))
            return ['This demo cannot assess medical suitability or blood compatibility. Please ask a qualified clinician or blood bank. I can help with website features.',null,null,menu];
        if (/document|upload|certificate/.test(q) && !q.includes('hospital'))
            return ['Donor documents are optional. Open My Profile → Documents to upload a fictional sample. The local simulation disables file storage.','My dashboard',dashboard];
        if (/hospital|inventory/.test(q))
            return ['Register a demo hospital, then submit its sample documents for review. Verified hospitals can manage inventory from the dashboard.','Register hospital','/hospital.html',['My dashboard']];
        if (/inactive|matching|verification|verify|email|pause|on.call|activate/.test(q))
            return ['Verify your registered email, sign in and open the dashboard. Demo matching activates automatically. Check availability, location, current pledges and the simulated cooldown if it is paused. No donor documents or admin approval are needed.','My dashboard',dashboard,['Documents','Find donors']];
        if (/register|sign up|become|join|volunteer|donate/.test(q))
            return ['Register with fictional donor details. Verify your email and sign in with the same address to activate demo matching.','Register as a donor','/register.html',['Matching help']];
        if (/dashboard|history|profile|pledge|withdraw/.test(q))
            return ['Your dashboard shows nearby requests, current pledges and donation history. Open My Profile to edit your name.','Open dashboard',dashboard];
        if (/login|log in|sign in|password/.test(q))
            return ['Sign in using your registered email or Google account. Use the password reset option on the sign-in page if needed.','Sign in','/login.html'];
        if (/board|open requests|view requests|browse requests/.test(q))
            return ['Browse simulated requests by urgency and location. No real emergency services are connected.','Request board','/emergency.html'];
        if (/post|create|submit|raise|request blood|blood request|emergency|urgent/.test(q))
            return ['For a real emergency, contact local emergency services. For the demo, enter a fictional patient, hospital, group and units. You review and submit the request yourself.','Post a request','/post-request.html',['View requests']];
        if (/near me|nearby|gps|map/.test(q) && !city && !group)
            return ['Open donor search and use the location control, or choose a city manually. Select Search to see the map.','Find nearby donors',search];
        if (/\b(all donors|all cities|everyone)\b/.test(q))
            return ['See all available demo donors on the map.','View all donors',search+'?from=chat'];
        if (group || city) {
            const bloodGroup = group && group[1].toUpperCase()+(/^(p|\+)/.test(group[2])?'+':'-');
            const params = new URLSearchParams();
            if (bloodGroup) params.set('bloodGroup',bloodGroup);
            if (city) params.set('city',city);
            const url = search+'?from=chat&'+params;
            const scope = (bloodGroup?' '+bloodGroup:'')+' demo donors'+(city?' in '+city:' across all cities');
            try {
                const response = await fetch('/api/donors/count?exact=true&'+params,{signal:AbortSignal.timeout(6000),cache:'no-store'});
                if (!response.ok) throw Error();
                const {count} = await response.json();
                if (!Number.isInteger(count)) throw Error();
                return ['Available'+scope+': '+count+'.'+(count?'':' Try a different city or group.'),'Open donor map',url,['Find donors','Post a request']];
            } catch {
                return ['I couldn’t check availability right now. Try the donor search page.','Open donor search',url];
            }
        }
        if (wasFinding || /find|search|donor|blood|need/.test(q)) {
            finding = true;
            return [wasFinding?'I couldn’t match that. Try a listed city or a group such as O−.':'Which city or blood group? You can enter both, like “A+ in Delhi”.',null,null,['A+ in Delhi','O-','All donors']];
        }
        return [/^(hi|hey|hello|help|menu)\b/.test(q)?'What would you like to do?':'I can help with donor search, registration, requests and dashboard settings. Try one of these options.',null,null,menu];
    }

    const history = [];
    async function converse(message,quick) {
        const local=await reply(message);
        // Keep live data, emergency guidance and quick actions deterministic.
        if (quick || finding || local[2]?.includes('from=chat') ||
            /emergency services|cannot assess/.test(local[0]) ||
            /@|\d[\d -]{8,}|AIza|password|api key/i.test(message)) return local;
        try {
            const res=await fetch('/api/chat',{
                method:'POST',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({message,history}),signal:AbortSignal.timeout(23500)
            });
            if (!res.ok) return local;
            const {answer}=await res.json();
            if (typeof answer==='string' && answer.trim()) return [answer,local[1],local[2],local[3],true];
        } catch { /* Continue with the built-in guide when offline. */ }
        return local;
    }
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = host.attachShadow({mode:'open'});
    root.innerHTML = '<link rel="stylesheet" href="/css/chat.css">'+
        '<button id="launch" aria-expanded="false" aria-controls="panel" aria-label="Open BloodBridge chat"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a9 9 0 0 1-13 8L3 21l1.4-5A9 9 0 1 1 21 11.5Z"/><path d="M8 10h8M8 14h5"/></svg><span>Ask Bridge</span></button>'+
        '<section id="panel" role="dialog" aria-label="BloodBridge chat" hidden>'+
        '<header><div><strong>Bridge</strong><small>BloodBridge · Demo assistant</small></div><button id="reset">Reset</button><button id="close" aria-label="Close chat">×</button></header>'+
        '<div id="log" role="log" aria-label="Messages" aria-live="polite"></div>'+
        '<form><input aria-label="Message Bridge" placeholder="Ask about BloodBridge…" maxlength="200" autocomplete="off" required><button aria-label="Send message">↑</button></form>'+
        '<footer>Demo only · Use fictional details</footer></section>';
    const get = selector=>root.querySelector(selector);
    const log=get('#log'), input=get('input'), launch=get('#launch'), panel=get('#panel');
    let turn=0;
    function toggle(open){
        panel.hidden=!open;
        launch.hidden=open;
        launch.setAttribute('aria-expanded',String(open));
        (open?input:launch).focus();
    }
    function add(tag,text,parent) {
        const el=document.createElement(tag);
        el.textContent=text;
        parent.appendChild(el);
        return el;
    }
    function show([text,label,url,choices],user=false) {
        const bubble=add('div',text,log);
        bubble.className=user?'user':'bot';
        if (url) add('a',label+' →',bubble).href=url;
        if (choices) {
            const options=add('div','',log);
            options.className='choices';
            for (const option of choices) add('button',option,options).onclick=()=>send(option,true);
        }
        log.scrollTop=log.scrollHeight;
        return bubble;
    }
    function reset(){
        turn++;
        history.length=0;
        finding=false;
        log.replaceChildren();
        input.value='';
        input.disabled=false;
        show(['Hi! I’m Bridge. I can check demo donor availability or guide you around the site.',null,null,menu]);
        if (!panel.hidden) input.focus();
    }
    async function send(message,quick=false){
        if (!message || input.disabled) return;
        const id=++turn;
        get('.choices')?.remove();
        show([message],true);
        input.value='';
        input.disabled=true;
        const pending=show(['Checking…']);
        const answer=await converse(message,quick);
        if (id!==turn) return;
        if (answer[4]) {
            history.push({question:message,answer:answer[0]});
            if (history.length>3) history.shift();
        } else history.length=0;
        pending.remove();
        const bubble=show(answer);
        if (answer[4]) add('small','Gemini',bubble);
        input.disabled=false;
        if (!panel.hidden && root.activeElement===null && document.activeElement===document.body) input.focus();
    }
    launch.onclick=()=>toggle(true);
    get('#close').onclick=()=>toggle(false);
    get('#reset').onclick=reset;
    get('form').onsubmit=e=>{e.preventDefault();send(input.value.trim())};
    root.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)});
    reset();
})();
