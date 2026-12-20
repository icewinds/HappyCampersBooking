// Demo directory of real Western Cape campsites, used only to show how a
// location search could work. None of these campsites has joined Happy Campers,
// so the finder shows them as demo listings and never takes bookings for them.
// Locations are approximate (town or farm area), good enough for a drive-time estimate.
window.HC_DIRECTORY = (() => {
  const maps = (q) => 'https://www.google.com/maps/search/' + encodeURIComponent(q);
  const L = (name, area, lat, lng, rating, reviews, kinds, q) => ({ name, area, lat, lng, rating, reviews, kinds, maps: maps(q || name + ' ' + area) });
  const listings = [
    L('Van Puttensvlei Holiday Cottages and Caravan Park', "Lambert's Bay", -32.11, 18.36, 4.5, 88, ['Caravan', 'Cottages']),
    L('Van Zylsrus Caravan Park', 'Kuils River, Cape Town', -33.90, 18.72, 4.6, 96, ['Caravan']),
    L('Skilpadbessie Eko-Kamp', 'Stilbaai', -34.37, 21.42, 4.9, 34, ['Camping'], 'Skilpadbessie Eko Kamp Stilbaai'),
    L('Cedar Escape / Bosrivier Campsite', 'Citrusdal', -32.59, 19.01, 4.7, 66, ['Camping'], 'Cedar Escape Citrusdal'),
    L('Breede Otter Campsite', 'Scherpenheuwel, Worcester', -33.72, 19.62, 4.5, 70, ['Camping', 'River']),
    L('Die Ark Longstay Campground', 'Koringberg', -33.02, 18.67, 4.4, 44, ['Camping', 'Rooms']),
    L('Towerkraaltjie Caravan Park', 'Ladismith', -33.49, 21.27, 4.8, 55, ['Caravan']),
    L('Khomeesdrif Camping Site', 'Riviersonderend', -34.15, 19.91, 4.4, 226, ['Camping', 'River']),
    L('Crodinie Kampplek', 'Swellendam', -34.02, 20.44, 4.4, 64, ['Camping']),
    L('Altydwater Campsite', 'Worcester (R101)', -33.64, 19.40, 4.1, 180, ['Camping']),
    L('Kleine Eike Greyton', 'Greyton', -34.05, 19.61, 4.7, 174, ['Camping', 'Cottages']),
    L('Kraalskloof Accommodation', 'Breede River, Robertson', -33.83, 20.00, 4.9, 57, ['Camping', 'River']),
    L('Baden Boskamp', 'Montagu', -33.78, 20.10, 4.7, 80, ['Camping'], 'Baden Boskamp Montagu'),
    L('River Goose Camp Site', 'Bonnievale', -33.94, 20.10, 4.4, 116, ['Camping', 'River']),
    L('Camp Sallie @ De Pakhuys', 'Clanwilliam', -32.13, 19.06, 4.6, 45, ['Camping'], 'Camp Sallie De Pakhuys'),
  ];
  const places = [
    ['Cape Town', -33.925, 18.424], ['Stellenbosch', -33.934, 18.861], ['Paarl', -33.734, 18.962],
    ['Worcester', -33.646, 19.448], ['Hermanus', -34.418, 19.235], ['Swellendam', -34.022, 20.441],
    ['Mossel Bay', -34.183, 22.146], ['George', -33.963, 22.461], ['Oudtshoorn', -33.592, 22.203],
    ['Knysna', -34.035, 23.048], ['Clanwilliam', -32.179, 18.891], ['Saldanha', -33.011, 17.944],
  ].map(([name, lat, lng]) => ({ name, lat, lng }));
  return { listings, places, asOf: 'December 2026' };
})();
