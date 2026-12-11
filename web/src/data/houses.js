// houses.js - the listings, copied from shared/js/data/data.js as an ES module.
// Source: Google Maps (name, address, phone, rating). Rent and amenities are rarely published,
// so p (rent) is null unless a source states it. Never fill it in with a guess.
// Short keys: n name, a area, s school, d straight-line km from campus, t type, p rent,
// r rating, rc rating count, v verified, f featured, am amenities, ds description, c contact,
// map Google Maps link. Keep in step with data.js until the API serves every field.

export const HOUSES = [
  {"id":1,"ref":"b6648126-3345-4020-9aca-ee0b8206676c","n":"Shades of Gray Boarding House","a":"Purok 11-A","addr":"Purok 11-A, Iligan City","s":"MSU-IIT","d":0.3,"t":"Boarding house","p":null,"r":5,"rc":2,"v":0,"f":0,"am":[],"ds":"Boarding house near MSU-IIT. Rent, rules and amenities are not published online; contact the owner. Distance is approximate (straight line).","o":"Contact the owner","c":"+63 955 801 7633","rev":[],"h":207,"map":"https://maps.google.com/?cid=15221126364451988573","src":"Google Maps"},
  {"id":2,"ref":"1d318bf6-4fe6-4398-a7e7-5a608157ee27","n":"JR Boys Boarding House","a":"West Bend St","addr":"0004 West Bend Street, Iligan City","s":"MSU-IIT","d":0.3,"t":"Boarding house","p":null,"r":4.1,"rc":9,"v":0,"f":0,"am":[],"ds":"Boarding house for boys near the campus. Several Google reviewers report very weak internet. Rent not published. Distance is approximate (straight line).","o":"Contact the owner","c":"Not listed","rev":[],"h":214,"map":"https://maps.google.com/?cid=4293044795033112767","src":"Google Maps","facts":{"gender":["male"],"wifi":false}},
  {"id":3,"ref":"73e6d8f5-af1f-42ce-abe8-4f8c486c54e8","n":"T&D Dormitory","a":"Purok 17","addr":"4 Purok 17, Iligan City","s":"MSU-IIT","d":0.3,"t":"Dormitory","p":null,"r":5,"rc":1,"v":0,"f":0,"am":[],"ds":"Dormitory near MSU-IIT. Rent, rules and amenities are not published online; contact the owner. Distance is approximate (straight line).","o":"Contact the owner","c":"+63 917 320 5777","rev":[],"h":221,"map":"https://maps.google.com/?cid=16141211749888586219","src":"Google Maps"},
  {"id":4,"ref":"ba0febaa-8983-42c0-957c-5df71942d243","n":"Amerah Dormitory","a":"San Miguel","addr":"San Miguel, Iligan City","s":"MSU-IIT","d":0.5,"t":"Dormitory","p":null,"r":4.6,"rc":5,"v":0,"f":0,"am":[],"ds":"Dormitory in San Miguel near MSU-IIT. Rent, rules and amenities are not published online. Distance is approximate (straight line).","o":"Contact the owner","c":"Not listed","rev":[],"h":228,"map":"https://maps.google.com/?cid=8059142077211554064","src":"Google Maps"},
  {"id":5,"ref":"a176aaa9-1cc5-44bd-b8da-cd74aa5f96a0","n":"Gonzales-Deanon Boarding House D","a":"Atis St","addr":"Atis St, Iligan City","s":"MSU-IIT","d":0.3,"t":"Boarding house","p":4000,"r":4.3,"rc":7,"v":0,"f":0,"am":["CR inside","Wi-Fi hotspot","Washing machines","Water dispenser","Motorcycle parking"],"ds":"Whole room with a private bathroom. Rent and amenities are as reported by a Google reviewer, so please confirm with the owner. Distance is approximate (straight line).","o":"Contact the owner","c":"Not listed","rev":[],"h":235,"map":"https://maps.google.com/?cid=11666300241217549446","src":"Google Maps","facts":{"wifi":true}},
  {"id":6,"ref":"a5fab920-84b0-422c-a31d-e6c5f0d7c856","n":"St. Gerard Dormitory","a":"Purok 17","addr":"Lot 1-E, Block 3, Purok 17, Iligan City","s":"MSU-IIT","d":0.2,"t":"Dormitory","p":null,"r":5,"rc":2,"v":0,"f":0,"am":[],"ds":"Dormitory near MSU-IIT. Rent, rules and amenities are not published online; contact the owner. Distance is approximate (straight line).","o":"Contact the owner","c":"+63 936 187 1986","rev":[],"h":242,"map":"https://maps.google.com/?cid=6280096357002306547","src":"Google Maps"},
  {"id":7,"ref":"387b528e-0273-4e59-ba8f-6b728f7aa4f8","n":"Brylle's Dormitory","a":"Tibanga","addr":"66RW+F4M, Iligan City","s":"MSU-IIT","d":0.2,"t":"Dormitory","p":null,"r":5,"rc":1,"v":0,"f":0,"am":[],"ds":"Dormitory near MSU-IIT. Rent, rules and amenities are not published online. Distance is approximate (straight line).","o":"Contact the owner","c":"Not listed","rev":[],"h":249,"map":"https://www.google.com/maps/search/Brylle's+Dormitory+Iligan+City","src":"Google Maps"},
  {"id":8,"ref":"04fcd546-4216-4409-b5f7-8452c26c2ef7","n":"Saada Ladies Dormitory","a":"Jamille Sheker Rd","addr":"62 Jamille Sheker Rd, Iligan City","s":"MSU-IIT","d":0.8,"t":"Dormitory","p":null,"r":4.5,"rc":11,"v":0,"f":0,"am":[],"ds":"Ladies' dormitory (name suggests female-only; confirm). Rent and amenities are not published online. Distance is approximate (straight line).","o":"Contact the owner","c":"+63 976 011 4276","rev":[],"h":256,"map":"https://maps.google.com/?cid=3034594474124705108","src":"Google Maps","facts":{"gender":["female"]}},
  {"id":9,"ref":"1067a0b8-81cd-487a-9401-7aaeec826711","n":"MB Ladies Dormitory","a":"M. Obach St","addr":"M. Obach St, Iligan City","s":"MSU-IIT","d":1.3,"t":"Dormitory","p":null,"r":5,"rc":1,"v":0,"f":0,"am":[],"ds":"Ladies' dormitory (name suggests female-only; confirm). Rent and amenities are not published online. Distance is approximate (straight line).","o":"Contact the owner","c":"+63 961 516 5298","rev":[],"h":263,"map":"https://maps.google.com/?cid=2250755492067725672","src":"Google Maps","facts":{"gender":["female"]}},
  {"id":10,"ref":"e7569791-040b-4f01-8cc6-35282b98c0ea","n":"Flora's Residence Hall","a":"White Plains St","addr":"White Plains St, Iligan City","s":"MSU-IIT","d":0.6,"t":"Dormitory","p":null,"r":5,"rc":1,"v":0,"f":0,"am":[],"ds":"Residence hall near MSU-IIT. A Google reviewer describes it as peaceful and secure. Rent not published. Distance is approximate (straight line).","o":"Contact the owner","c":"+63 915 278 0331","rev":[],"h":270,"map":"https://maps.google.com/?cid=13676722370361259378","src":"Google Maps","facts":{"env":true}},
  {"id":11,"ref":"3789ba30-bf92-4322-8d99-f5fc0bb624bb","n":"Uy Pad Residences","a":"Miguelito Sheker Ln","addr":"Miguelito Sheker Ln, Iligan City","s":"MSU-IIT","d":0.6,"t":"Apartment","p":null,"r":5,"rc":4,"v":0,"f":0,"am":[],"ds":"Apartment-style pads. Reviewers mention friendly neighbors and walkable restaurants, shops and a church. Rent not published. Distance is approximate (straight line).","o":"Contact the owner","c":"+63 930 425 7618","rev":[],"h":277,"map":"https://maps.google.com/?cid=6245106056044571615","src":"Google Maps","facts":{"env":true}},
  {"id":12,"ref":"cd38e43a-eb15-464f-a3ae-cf0a5277c9d5","n":"M Residences","a":"Champaca St","addr":"Champaca St, Iligan City","s":"MSU-IIT","d":1.1,"t":"Apartment","p":null,"r":4.6,"rc":9,"v":0,"f":0,"am":["Parking","Gated"],"ds":"Pods and apartments. Reviewers mention a gate, parking and security. Rent not published. Distance is approximate (straight line).","o":"Contact the owner","c":"Not listed","rev":[],"h":284,"map":"https://maps.google.com/?cid=9061563678893465072","src":"Google Maps","facts":{"env":true}},
  {"id":13,"ref":"5a4c7cfe-740b-4b18-9b57-06ef011263bd","n":"Valera Residence Hall","a":"Champaca St","addr":"Champaca St, Iligan City","s":"MSU-IIT","d":1.2,"t":"Dormitory","p":null,"r":3.7,"rc":3,"v":0,"f":0,"am":[],"ds":"Residence hall on Champaca St. Rent, rules and amenities are not published online. Distance is approximate (straight line).","o":"Contact the owner","c":"+63 917 617 8053","rev":[],"h":291,"map":"https://maps.google.com/?cid=9469455030104355457","src":"Google Maps"},
];

// The colleges a place can be listed near: the hero's Where, the filter's Near and the owner's
// form all read this list. MSU-IIT first, as most places are near it; the rest A to Z.
export const SCHOOLS = [
  "MSU-IIT",
  "Iligan Capitol College",
  "Iligan Medical Center College",
  "Lyceum of Iligan Foundation",
  "St. Michael's College",
  "St. Peter's College",
];

// Where each school's campus is, as { lat, lng }: the point distances are measured from.
// Each is the centre of the campus as drawn on OpenStreetMap (the id after it is where; open
// https://www.openstreetmap.org/<id> to check). Never fill one in from a guess: a wrong campus
// pin makes every distance from that school wrong. A school set to null has no distances from
// it except the ones typed into listings near it.
export const SCHOOL_PINS = {
  "MSU-IIT": { lat: 8.24158, lng: 124.24351 }, // way/143019364
  "Iligan Capitol College": { lat: 8.22247, lng: 124.24083 }, // way/97189873
  "Iligan Medical Center College": { lat: 8.23132, lng: 124.24912 }, // way/1443528905
  "Lyceum of Iligan Foundation": { lat: 8.21721, lng: 124.23722 }, // way/724025449
  // the main campus ("SMC Iligan"); a second outline near MSU-IIT is way/848236277
  "St. Michael's College": { lat: 8.22844, lng: 124.23951 }, // way/1051458152
  "St. Peter's College": { lat: 8.23179, lng: 124.23648 }, // way/1443528901
};

// Where a map opens when it has no pin to show: central Iligan, zoomed out to the city.
export const ILIGAN = { lat: 8.228, lng: 124.245, zoom: 13 };
export const TYPES = ["Dormitory","Boarding house","Apartment"];
export const AMS = ["Wi-Fi","Aircon","CR inside","Water included"];
