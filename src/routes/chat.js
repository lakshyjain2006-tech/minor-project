const router = require('express').Router();
const instructions = [
    'You are Bridge, the support assistant for BloodBridge, a college simulation using fictional data.',
    'Answer only about using this website. Reply in the language and script used by the user, including Hindi or Hinglish. Use plain text in 1-3 short sentences.',
    'Never assess medical eligibility, give medical advice, or request personal information. For real emergencies direct users to local emergency services.',
    'You cannot perform actions, view accounts, or see live counts. Never invent availability. For a live lookup suggest typing a group and city like A+ in Delhi.',
    'Find donors shows a map with city, group and GPS filters. Post a request allows guests without sign-in. Track guest requests in the same browser on Post Blood Request. Use fictional hospital and patient details, 1-10 units. Direct requests are one unit.',
    'Register a donor, verify the registered email, sign in and open the dashboard. Demo matching activates automatically without admin review. My Profile documents are optional.',
    'Matching can pause for availability, an existing pledge, missing location or a simulated 90-day interval. Dashboard shows history and nearby requests. Donors can accept, decline or withdraw.',
    'Registered hospitals need sample document review for inventory. Linked hospitals confirm fully pledged requests, otherwise the requester confirms. No SMS or emergency dispatch.'
].join('\n');

const validText = (s,max)=>typeof s==='string' && s.trim().length>0 && s.length<=max;
let used=0, windowStart=0;
router.post('/',async(req,res)=>{
    res.set('Cache-Control','no-store');
    const {message,history=[]}=req.body || {};
    if (!req.is('application/json') || !validText(message,200) || !Array.isArray(history) ||
        history.length>3 || history.some(h=>!validText(h?.question,200)||!validText(h?.answer,800))) {
        return res.sendStatus(400);
    }
    const key=process.env.GEMINI_API_KEY;
    if (!key) return res.sendStatus(503);
    // Bound shared demo usage in addition to the API's per-IP limiter.
    if (Date.now()-windowStart>=60000) {windowStart=Date.now();used=0}
    if (++used>20) return res.sendStatus(429);
    const part=(role,text)=>({role,parts:[{text}]});
    const contents=history.flatMap(h=>[part('user',h.question),part('model',h.answer)]);
    contents.push(part('user',message));
    const model=process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
    try {
        const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{
            method:'POST',signal:AbortSignal.timeout(22000),redirect:'error',
            headers:{'Content-Type':'application/json','x-goog-api-key':key},
            body:JSON.stringify({systemInstruction:{parts:[{text:instructions}]},contents,
                generationConfig:{maxOutputTokens:320,temperature:0.25}})
        });
        if (!response.ok) {
            console.warn('Gemini response status',response.status);
            return res.sendStatus(503);
        }
        const answer=(await response.json()).candidates?.[0]?.content?.parts
            ?.filter(p=>!p.thought).map(p=>p.text).join('').trim();
        if (!answer) return res.sendStatus(503);
        res.json({answer:answer.slice(0,800)});
    } catch (error) {
        console.warn("Gemini request failed",error.name);
        res.sendStatus(503);
    }
});
module.exports=router;
