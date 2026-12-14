const CITY_COORDS = {
    // Major Metros
    'Bengaluru': [12.9716, 77.5946], 'Mumbai': [19.0760, 72.8777],
    'Delhi': [28.6139, 77.2090], 'New Delhi': [28.6139, 77.2090],
    'Chennai': [13.0827, 80.2707], 'Hyderabad': [17.3850, 78.4867],
    'Kolkata': [22.5726, 88.3639], 'Pune': [18.5204, 73.8567],
    'Ahmedabad': [23.0225, 72.5714],
    // Andhra Pradesh
    'Visakhapatnam': [17.6868, 83.2185], 'Vijayawada': [16.5062, 80.6480],
    'Guntur': [16.3067, 80.4365], 'Nellore': [14.4426, 79.9865],
    'Kurnool': [15.8281, 78.0373], 'Tirupati': [13.6288, 79.4192],
    'Rajahmundry': [17.0005, 81.8040], 'Kakinada': [16.9891, 82.2475],
    'Anantapur': [14.6819, 77.6006], 'Kadapa': [14.4673, 78.8242],
    // Arunachal Pradesh
    'Itanagar': [27.0844, 93.6053],
    // Assam
    'Guwahati': [26.1445, 91.7362], 'Silchar': [24.8333, 92.7789],
    'Dibrugarh': [27.4728, 94.9120], 'Jorhat': [26.7509, 94.2037],
    'Tezpur': [26.6338, 92.7926],
    // Bihar
    'Patna': [25.5941, 85.1376], 'Gaya': [24.7955, 85.0002],
    'Bhagalpur': [25.2425, 86.9842], 'Muzaffarpur': [26.1197, 85.3910],
    'Darbhanga': [26.1542, 85.8918],
    // Chhattisgarh
    'Raipur': [21.2514, 81.6296], 'Bhilai': [21.1938, 81.3509],
    'Bilaspur': [22.0797, 82.1409], 'Korba': [22.3595, 82.7501],
    'Durg': [21.1904, 81.2849],
    // Goa
    'Panaji': [15.4989, 73.8278], 'Margao': [15.2832, 73.9862],
    'Vasco da Gama': [15.3983, 73.8109],
    // Gujarat
    'Surat': [21.1702, 72.8311], 'Vadodara': [22.3072, 73.1812],
    'Rajkot': [22.3039, 70.8022], 'Bhavnagar': [21.7645, 72.1519],
    'Jamnagar': [22.4707, 70.0577], 'Gandhinagar': [23.2156, 72.6369],
    'Anand': [22.5645, 72.9289],
    // Haryana
    'Faridabad': [28.4089, 77.3178], 'Gurugram': [28.4595, 77.0266],
    'Panipat': [29.3909, 76.9635], 'Ambala': [30.3782, 76.7767],
    'Hisar': [29.1492, 75.7217], 'Rohtak': [28.8955, 76.6066],
    'Karnal': [29.6857, 76.9905], 'Sonipat': [28.9931, 77.0151],
    // Himachal Pradesh
    'Shimla': [31.1048, 77.1734], 'Dharamshala': [32.2190, 76.3234],
    'Mandi': [31.7085, 76.9318], 'Solan': [30.9045, 77.0967],
    // Jharkhand
    'Ranchi': [23.3441, 85.3096], 'Jamshedpur': [22.8046, 86.2029],
    'Dhanbad': [23.7957, 86.4304], 'Bokaro': [23.6693, 85.9915],
    // Karnataka
    'Mysuru': [12.2958, 76.6394], 'Hubli': [15.3647, 75.1240],
    'Mangaluru': [12.9141, 74.8560], 'Belagavi': [15.8497, 74.4977],
    'Davangere': [14.4644, 75.9218], 'Ballari': [15.1394, 76.9214],
    'Tumkur': [13.3410, 77.1010], 'Shivamogga': [13.9299, 75.5681],
    // Kerala
    'Thiruvananthapuram': [8.5241, 76.9366], 'Kochi': [9.9312, 76.2673],
    'Kozhikode': [11.2588, 75.7804], 'Thrissur': [10.5276, 76.2144],
    'Kollam': [8.8932, 76.6141], 'Palakkad': [10.7867, 76.6548],
    'Alappuzha': [9.4981, 76.3388], 'Kannur': [11.8745, 75.3704],
    // Madhya Pradesh
    'Indore': [22.7196, 75.8577], 'Bhopal': [23.2599, 77.4126],
    'Jabalpur': [23.1815, 79.9864], 'Gwalior': [26.2183, 78.1828],
    'Ujjain': [23.1765, 75.7885],
    // Maharashtra
    'Nagpur': [21.1458, 79.0882], 'Thane': [19.2183, 72.9781],
    'Nashik': [19.9975, 73.7898], 'Aurangabad': [19.8762, 75.3433],
    'Solapur': [17.6805, 75.9064], 'Kolhapur': [16.7050, 74.2433],
    'Amravati': [20.9374, 77.7796], 'Navi Mumbai': [19.0330, 73.0297],
    'Pimpri-Chinchwad': [18.6279, 73.7998],
    // Manipur
    'Imphal': [24.8170, 93.9368],
    // Meghalaya
    'Shillong': [25.5788, 91.8933],
    // Mizoram
    'Aizawl': [23.7307, 92.7173],
    // Nagaland
    'Kohima': [25.6751, 94.1086], 'Dimapur': [25.9087, 93.7279],
    // Odisha
    'Bhubaneswar': [20.2961, 85.8245], 'Cuttack': [20.4625, 85.8830],
    'Rourkela': [22.2604, 84.8536], 'Berhampur': [19.3150, 84.7941],
    'Sambalpur': [21.4669, 83.9757],
    // Punjab
    'Ludhiana': [30.9010, 75.8573], 'Amritsar': [31.6340, 74.8723],
    'Jalandhar': [31.3260, 75.5762], 'Patiala': [30.3398, 76.3869],
    'Bathinda': [30.2110, 74.9455], 'Mohali': [30.7046, 76.7179],
    // Rajasthan
    'Jaipur': [26.9124, 75.7873], 'Jodhpur': [26.2389, 73.0243],
    'Kota': [25.2138, 75.8648], 'Bikaner': [28.0229, 73.3119],
    'Ajmer': [26.4499, 74.6399], 'Udaipur': [24.5854, 73.7125],
    // Sikkim
    'Gangtok': [27.3314, 88.6138],
    // Tamil Nadu
    'Coimbatore': [11.0168, 76.9558], 'Madurai': [9.9252, 78.1198],
    'Tiruchirappalli': [10.7905, 78.7047], 'Salem': [11.6643, 78.1460],
    'Tirunelveli': [8.7139, 77.7567], 'Tiruppur': [11.1085, 77.3411],
    'Erode': [11.3410, 77.7172], 'Vellore': [12.9165, 79.1325],
    'Thanjavur': [10.7870, 79.1378],
    // Telangana
    'Warangal': [17.9784, 79.5941], 'Nizamabad': [18.6725, 78.0941],
    'Karimnagar': [18.4386, 79.1288], 'Khammam': [17.2473, 80.1514],
    // Tripura
    'Agartala': [23.8315, 91.2868],
    // Uttar Pradesh
    'Lucknow': [26.8467, 80.9462], 'Kanpur': [26.4499, 80.3319],
    'Agra': [27.1767, 78.0081], 'Varanasi': [25.3176, 82.9739],
    'Allahabad': [25.4358, 81.8463], 'Meerut': [28.9845, 77.7064],
    'Noida': [28.5355, 77.3910], 'Ghaziabad': [28.6692, 77.4538],
    'Bareilly': [28.3670, 79.4304], 'Aligarh': [27.8974, 78.0880],
    'Moradabad': [28.8386, 78.7733], 'Gorakhpur': [26.7606, 83.3732],
    // Uttarakhand
    'Dehradun': [30.3165, 78.0322], 'Haridwar': [29.9457, 78.1642],
    'Roorkee': [29.8543, 77.8880], 'Haldwani': [29.2183, 79.5130],
    // West Bengal
    'Howrah': [22.5958, 88.2636], 'Durgapur': [23.5204, 87.3119],
    'Asansol': [23.6833, 86.9833], 'Siliguri': [26.7271, 88.3953],
    'Bardhaman': [23.2324, 87.8615],
    // Union Territories
    'Chandigarh': [30.7333, 76.7794], 'Puducherry': [11.9416, 79.8083],
    'Srinagar': [34.0837, 74.7973], 'Jammu': [32.7266, 74.8570],
    'Leh': [34.1526, 77.5771], 'Port Blair': [11.6234, 92.7265],
    'Daman': [20.3974, 72.8328], 'Silvassa': [20.2740, 72.9960],
};


// =====================================
// CALCULATE NEXT ELIGIBLE DATE
// =====================================
module.exports = CITY_COORDS;
