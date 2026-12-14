// =============================================
// BLOOD-BRIDGE — INDIA CITY LIST
// Populates any <select> with data-city-select
// =============================================

const BB_CITIES = [
    // Major Metros (shown first without group)
    { group: 'Major Metro Cities', cities: ['Bengaluru','Mumbai','Delhi','Chennai','Hyderabad','Kolkata','Pune','Ahmedabad'] },
    { group: 'Andhra Pradesh',     cities: ['Visakhapatnam','Vijayawada','Guntur','Nellore','Kurnool','Tirupati','Rajahmundry','Kakinada','Anantapur','Kadapa','Ongole','Eluru','Nandyal','Chittoor'] },
    { group: 'Arunachal Pradesh',  cities: ['Itanagar','Naharlagun','Pasighat'] },
    { group: 'Assam',              cities: ['Guwahati','Silchar','Dibrugarh','Jorhat','Tezpur','Nagaon','Tinsukia','Bongaigaon'] },
    { group: 'Bihar',              cities: ['Patna','Gaya','Bhagalpur','Muzaffarpur','Darbhanga','Purnia','Ara','Begusarai','Katihar','Munger','Chapra','Saharsa','Hajipur'] },
    { group: 'Chhattisgarh',       cities: ['Raipur','Bhilai','Bilaspur','Korba','Durg','Rajnandgaon','Jagdalpur','Raigarh'] },
    { group: 'Goa',                cities: ['Panaji','Margao','Vasco da Gama','Mapusa','Ponda'] },
    { group: 'Gujarat',            cities: ['Ahmedabad','Surat','Vadodara','Rajkot','Bhavnagar','Jamnagar','Gandhinagar','Anand','Bharuch','Junagadh','Nadiad','Morbi','Surendranagar','Mehsana'] },
    { group: 'Haryana',            cities: ['Faridabad','Gurugram','Panipat','Ambala','Hisar','Rohtak','Karnal','Sonipat','Yamunanagar','Bhiwani','Rewari','Panchkula','Sirsa','Jind'] },
    { group: 'Himachal Pradesh',   cities: ['Shimla','Dharamshala','Mandi','Solan','Kullu','Hamirpur','Una','Bilaspur (HP)','Chamba'] },
    { group: 'Jharkhand',          cities: ['Ranchi','Jamshedpur','Dhanbad','Bokaro','Deoghar','Phusro','Hazaribagh','Giridih','Ramgarh','Medininagar'] },
    { group: 'Karnataka',          cities: ['Bengaluru','Mysuru','Hubli','Mangaluru','Belagavi','Davangere','Ballari','Tumkur','Shivamogga','Bidar','Vijayapura','Raichur','Kalaburagi','Hassan','Udupi','Chikmagalur','Chitradurga'] },
    { group: 'Kerala',             cities: ['Thiruvananthapuram','Kochi','Kozhikode','Thrissur','Kollam','Palakkad','Alappuzha','Kannur','Kasaragod','Kottayam','Malappuram','Pathanamthitta','Idukki','Wayanad'] },
    { group: 'Madhya Pradesh',     cities: ['Indore','Bhopal','Jabalpur','Gwalior','Ujjain','Sagar','Rewa','Satna','Dewas','Murwara','Singrauli','Ratlam','Burhanpur','Bhind','Chhindwara','Morena','Vidisha'] },
    { group: 'Maharashtra',        cities: ['Mumbai','Pune','Nagpur','Thane','Nashik','Aurangabad','Solapur','Kolhapur','Amravati','Navi Mumbai','Pimpri-Chinchwad','Kalyan','Mira-Bhayander','Vasai-Virar','Nanded','Sangli','Jalgaon','Akola','Latur','Dhule','Ahmednagar','Chandrapur'] },
    { group: 'Manipur',            cities: ['Imphal','Thoubal','Bishnupur','Churachandpur'] },
    { group: 'Meghalaya',          cities: ['Shillong','Tura','Nongstoin'] },
    { group: 'Mizoram',            cities: ['Aizawl','Lunglei','Champhai'] },
    { group: 'Nagaland',           cities: ['Kohima','Dimapur','Mokokchung','Tuensang'] },
    { group: 'Odisha',             cities: ['Bhubaneswar','Cuttack','Rourkela','Berhampur','Sambalpur','Puri','Balasore','Baripada','Bhadrak','Jeypore'] },
    { group: 'Punjab',             cities: ['Ludhiana','Amritsar','Jalandhar','Patiala','Bathinda','Mohali','Hoshiarpur','Gurdaspur','Pathankot','Moga','Barnala','Firozpur'] },
    { group: 'Rajasthan',          cities: ['Jaipur','Jodhpur','Kota','Bikaner','Ajmer','Udaipur','Bhilwara','Alwar','Bharatpur','Sikar','Pali','Sri Ganganagar','Barmer','Tonk','Churu','Jhunjhunu'] },
    { group: 'Sikkim',             cities: ['Gangtok','Namchi','Jorethang'] },
    { group: 'Tamil Nadu',         cities: ['Chennai','Coimbatore','Madurai','Tiruchirappalli','Salem','Tirunelveli','Tiruppur','Erode','Vellore','Thanjavur','Dindigul','Thoothukudi','Nagercoil','Cuddalore','Kanchipuram','Sivakasi','Villupuram','Krishnagiri','Hosur'] },
    { group: 'Telangana',          cities: ['Hyderabad','Warangal','Nizamabad','Karimnagar','Khammam','Ramagundam','Mahbubnagar','Nalgonda','Adilabad','Suryapet','Miryalaguda'] },
    { group: 'Tripura',            cities: ['Agartala','Dharmanagar','Udaipur (Tripura)','Kailasahar'] },
    { group: 'Uttar Pradesh',      cities: ['Lucknow','Kanpur','Agra','Varanasi','Allahabad','Meerut','Noida','Ghaziabad','Bareilly','Aligarh','Moradabad','Gorakhpur','Saharanpur','Firozabad','Jhansi','Mathura','Rampur','Shahjahanpur','Farrukhabad','Ayodhya','Muzaffarnagar','Hapur','Etawah','Mirzapur','Bulandshahr','Loni','Hardoi'] },
    { group: 'Uttarakhand',        cities: ['Dehradun','Haridwar','Roorkee','Haldwani','Rudrapur','Kashipur','Rishikesh','Nainital','Almora','Pithoragarh'] },
    { group: 'West Bengal',        cities: ['Kolkata','Howrah','Durgapur','Asansol','Siliguri','Bardhaman','Malda','Baharampur','Habra','Kharagpur','Shantipur','Dankuni','Haldia','Cooch Behar','Darjeeling','Jalpaiguri'] },
    { group: 'Union Territories',  cities: ['New Delhi','Chandigarh','Puducherry','Srinagar','Jammu','Leh','Kargil','Port Blair','Daman','Diu','Silvassa','Dadra','Kavaratti'] },
];

/**
 * Populate a <select> element with India city options.
 * @param {HTMLSelectElement} el
 * @param {object} opts
 * @param {string}  opts.placeholder   - Text for blank first option (default "any")
 * @param {boolean} opts.required      - If true, no blank option
 * @param {string}  opts.defaultCity   - Pre-selected city (default "Bengaluru")
 */
function populateCitySelect(el, opts) {
    opts = opts || {};
    const placeholder = opts.placeholder !== undefined ? opts.placeholder : 'any';
    const required    = !!opts.required;
    const defaultCity = opts.defaultCity || '';

    el.innerHTML = '';

    if (!required) {
        const blank = document.createElement('option');
        blank.value = '';
        blank.textContent = placeholder;
        el.appendChild(blank);
    }

    BB_CITIES.forEach(function (group) {
        const og = document.createElement('optgroup');
        og.label = group.group;
        group.cities.forEach(function (city) {
            const opt = document.createElement('option');
            opt.value = city;
            opt.textContent = city;
            if (city === defaultCity) opt.selected = true;
            og.appendChild(opt);
        });
        el.appendChild(og);
    });
}

// Auto-populate any element with data-city-select attribute on DOM ready
(function () {
    function autoPopulate() {
        document.querySelectorAll('[data-city-select]').forEach(function (el) {
            const opts = {
                placeholder:  el.dataset.placeholder !== undefined ? el.dataset.placeholder : 'any',
                required:     el.dataset.required === 'true',
                defaultCity:  el.dataset.default || ''
            };
            populateCitySelect(el, opts);
        });
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', autoPopulate);
    } else {
        autoPopulate();
    }
})();
