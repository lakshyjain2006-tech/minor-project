const express = require("express");

const {
    registerHospital,
    getHospitalById,
    getVerifiedHospitals
} = require("../controllers/hospitalController");


const router =
    express.Router();


// =====================================
// REGISTER HOSPITAL
// =====================================

router.post(
    "/register", require("../middleware/auth").authenticate,
    registerHospital
);


// =====================================
// GET VERIFIED HOSPITALS
// =====================================

router.get(
    "/verified",
    getVerifiedHospitals
);


// =====================================
// GET HOSPITAL BY ID
// =====================================

router.get(
    "/:hospitalId", require("../middleware/auth").authenticate,
    getHospitalById
);


module.exports = router;