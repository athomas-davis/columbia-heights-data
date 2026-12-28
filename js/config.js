/* Settings. Plain values only; nothing else needs editing when a layer number changes. */
(function (root) {
  var cfg = {
    base: 'https://maps2.dcgis.dc.gov/dcgis/rest/services/',
    anc: '1A',
    firstYear: 2025,            // earliest year offered; each year is compared with the one before it
    newYearStarts: 2,           // until February, open on the full year just ended
    savedUrl: 'data/saved.json',// daily copy made by .github/workflows/daily-data.yml
    savedMaxHours: 36,          // older than this, the page asks DC directly
    concurrency: 5, backupMs: 3500, timeoutMs: 15000, tries: 5,

    // DC publishes one layer per calendar year for these three. A year missing here is found by name.
    yearly: {
      requests: { service: 'DCGIS_DATA/ServiceRequests/MapServer', name: /Service Requests.*?(20\d\d)|311.*?(20\d\d)/i, ids: { 2024: 16, 2025: 18, 2026: 21, 2027: 22 } },
      crime: { service: 'FEEDS/MPD/MapServer', name: /Crime Incidents - (20\d\d)/i, ids: { 2024: 6, 2025: 7, 2026: 41, 2027: 8 } },
      permits: { service: 'FEEDS/DCRA/MapServer', name: /Building Permits - (20\d\d)/i, ids: { 2024: 16, 2025: 17, 2026: 18, 2027: 19 } }
    },
    layers: {
      districts: 'DCGIS_DATA/Administrative_Other_Boundaries_WebMercator/MapServer/55',
      crashes: 'DCGIS_DATA/Public_Safety_WebMercator/MapServer/24',
      trees: 'DCGIS_DATA/Urban_Tree_Canopy/MapServer/23',
      canopy: 'DCGIS_DATA/Urban_Tree_Canopy/MapServer/1',
      canopyCity: 'DCGIS_DATA/Urban_Tree_Canopy/MapServer/4',
      affordable: 'DCGIS_DATA/Property_and_Land_WebMercator/MapServer/62',
      vacant: 'DCGIS_DATA/Property_and_Land_WebMercator/MapServer/82',
      licenses: 'FEEDS/DCRA/MapServer/13',
      liquor: 'DCGIS_DATA/Business_Licensing_and_Grants_WebMercator/MapServer/5',
      bikeshare: 'DCGIS_DATA/Transportation_Bikes_Trails_WebMercator/MapServer/5',
      bikelanes: 'DCGIS_DATA/Transportation_Bikes_Trails_WebMercator/MapServer/2',
      bus: 'DCGIS_DATA/Transportation_Rail_Bus_WebMercator/MapServer/53',
      cans: 'DCGIS_DATA/Public_Service_WebMercator/MapServer/10',
      census: 'DCGIS_DATA/Demographic_WebMercator/MapServer/0',
      parks: 'DCGIS_DATA/Recreation_WebMercator/MapServer/9',
      recreation: 'DCGIS_DATA/Recreation_WebMercator/MapServer/4',
      schools: 'DCGIS_DATA/Education_WebMercator/MapServer/25',
      childcare: 'DCGIS_DATA/Public_Service_WebMercator/MapServer/33',
      clinics: 'DCGIS_DATA/Health_WebMercator/MapServer/7',
      pharmacies: 'DCGIS_DATA/Business_Goods_and_Service_WebMercator/MapServer/9',
      groceries: 'DCGIS_DATA/Business_Goods_and_Service_WebMercator/MapServer/4',
      markets: 'DCGIS_DATA/Business_Goods_and_Service_WebMercator/MapServer/2'
    },

    // The 311 request types that make up "Cleanup". Same groups as the Clean and Green
    // dashboard, without its tree, sidewalk repair, lighting and playground requests.
    cleanup: {
      'Trash and recycling': ['Trash Collection - Missed', 'Recycling Collection - Missed', 'Public Space Litter Can-Collection', 'Public Space Litter Can Repair', 'Public Space Litter Can Installation', 'Public Space Litter Can Removal', 'DGS - Overflowing Recycling Can', 'Street Cleaning', 'Signed Street Sweeping Missed', 'Container Removal', 'Missed Curbside Compost Collection', 'Alley Cleaning'],
      'Dumping and bulk items': ['Illegal Dumping', 'Bulk Collection', 'Sanitation Enforcement', 'Vacant Lot - Public Property Only', 'DOB - Vacant Private Property Inspection', 'Abandoned Bicycle'],
      'Graffiti and posters': ['Graffiti Removal', 'Illegal Poster'],
      'Rodents and animal waste': ['DC Health Rodent & Vector Control', 'Rodent Inspection and Treatment', 'Rat Replacement Containers', 'Dead Animal Collection', 'Pet Waste Complaint']
    },
    offenses: {
      'THEFT/OTHER': 'Theft', 'THEFT F/AUTO': 'Theft from a vehicle', 'MOTOR VEHICLE THEFT': 'Stolen vehicle', 'BURGLARY': 'Burglary', 'ARSON': 'Arson',
      'ROBBERY': 'Robbery', 'ASSAULT W/DANGEROUS WEAPON': 'Assault with a dangerous weapon', 'SEX ABUSE': 'Sexual abuse', 'HOMICIDE': 'Homicide'
    },
    violent: ['ROBBERY', 'ASSAULT W/DANGEROUS WEAPON', 'SEX ABUSE', 'HOMICIDE']
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = cfg; else root.CH_CFG = cfg;
})(typeof window !== 'undefined' ? window : globalThis);
