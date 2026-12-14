const express = require("express");

const path = require("path");

// =====================================
// LOAD ENVIRONMENT
// =====================================

require("./config/env");


// =====================================
// FIREBASE
// =====================================

const {
    db
} = require("./config/firebase");


// =====================================
// ROUTES
// =====================================



const donorRoutes =
    require("./routes/donorRoutes");

const locationRoutes =
    require("./routes/locationRoutes");

const emergencyRoutes =
    require("./routes/emergencyRoutes");

const hospitalRoutes =
    require("./routes/hospitalRoutes");

const documentRoutes =
    require("./routes/documentRoutes");




// =====================================
// APP
// =====================================

const app =
    express();


// =====================================
// MIDDLEWARE
// =====================================

app.disable('x-powered-by');
if (process.env.RAILWAY_ENVIRONMENT_ID) app.set('trust proxy', 1);
const limits = new Map();
setInterval(()=>limits.clear(),60000).unref();
app.use('/api',(req,res,next)=>{
    const key=req.ip+'-'+(req.method==='GET'?'read':'write');
    const count=(limits.get(key)||0)+1;
    limits.set(key,count);
    if(count>(req.method==='GET'?360:50))return res.status(429).json({message:'Too many requests. Retry in a minute.'});
    next();
});
app.use((req,res,next)=>{
    res.set({'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'SAMEORIGIN'});
    next();
});

app.use(
    express.json()
);

app.use(
    express.urlencoded({
        extended: true
    })
);


// =====================================
// STATIC FRONTEND
// =====================================

app.use(
    express.static(
        path.join(
            __dirname,
            "../public"
        )
    )
);


// =====================================
// API ROUTES
// =====================================

const {authenticate} = require('./middleware/auth');
const events = require('./services/events');
app.get('/api/events',events.stream);
app.get('/api/health',(_,res)=>res.json({ok:true}));
app.use('/api/chat',require('./routes/chat'));
app.use('/api/account',require('./routes/account'));

app.use(
    "/api/donors",
    donorRoutes
);

app.use(
    "/api/location",
    locationRoutes
);

app.use(
    "/api/emergency",
    emergencyRoutes
);

app.use(
    "/api/hospitals",
    hospitalRoutes
);

app.use(
    "/api/documents", authenticate,
    documentRoutes
);

app.use('/api',(req,res)=>res.status(404).json({message:'Route not found.'}));
app.use((err,req,res,next)=>{
    const status = err.name==='MulterError' ? 400 : (err.status || 500);
    if(status>=500) console.error('Request failed',req.method,err.code || err.name);
    res.status(status).json({success:false,message:status>=500 ? 'Service temporarily unavailable.' : err.message});
});


// =====================================
// HOME — serve index.html
// =====================================

app.get(
    "/",
    (req, res) => {
        res.sendFile(
            path.join(__dirname, "../public/index.html")
        );
    }
);


// =====================================
// SERVER
// =====================================

const PORT = process.env.PORT || 3336;
if(require.main===module) {
    app.listen(PORT,()=>{console.log('Blood Bridge listening on',PORT);events.start()});
}
module.exports=app;
