/* Settings. Plain values only; nothing else needs editing when a layer number changes. */
(function (root) {
  var cfg = {
    base: 'https://maps2.dcgis.dc.gov/dcgis/rest/services/',
    anc: '1A',
    firstYear: 2025,            // earliest year offered; each year is compared with the one before it
    newYearStarts: 2,           // until February, open on the full year just ended
    savedUrl: 'data/saved.json',// daily copy made by .github/workflows/daily-data.yml
    streetSummary: 'https://raw.githubusercontent.com/athomas-davis/columbia-heights-streets/main/data/summary.json',   // short version of the Street Safety dashboard's figures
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
      vendors: 'DCGIS_DATA/Transportation_Commerce_WebMercator/MapServer/36',   // applications for a sidewalk vending spot
      liquor: 'DCGIS_DATA/Business_Licensing_and_Grants_WebMercator/MapServer/5',
      bikeshare: 'DCGIS_DATA/Transportation_Bikes_Trails_WebMercator/MapServer/5',
      bikelanes: 'DCGIS_DATA/Transportation_Bikes_Trails_WebMercator/MapServer/2',
      bus: 'DCGIS_DATA/Transportation_Rail_Bus_WebMercator/MapServer/53',
      cans: 'DCGIS_DATA/Public_Service_WebMercator/MapServer/10',
      addresses: 'DCGIS_DATA/Location_WebMercator/MapServer/0',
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

    // Fixes to DC's place lists on the Community page. rename: DC's name to the one neighbors use.
    // move: DC has it in the wrong spot. drop: no longer there. add: missing from DC's list.
    placeFixes: {
      parks: {
        // same names as the Clean and Green dashboard
        rename: { 'Columbia Heights': 'Girard Street Park', 'Monroe Park': '11th and Monroe Park (Trolley Park)', 'Triangle Park RES 323A': 'Park Road Triangle Park (RES 323A)' },
        drop: ['Justice Park'],   // DC still lists the old site at 1421 Euclid St NW, now apartments
        add: [
          { name: 'Columbia Heights Dog Park (11th and Bark)', smd: '1A06', x: -77.02844, y: 38.93161 },
          { name: 'Columbia Heights Green', smd: '1A06', x: -77.02784, y: 38.93127 },
          { name: 'Gibbons Park (16th & Park Rd Triangle)', smd: '1A05', x: -77.03622, y: 38.93137 },
          { name: '16th & Irving Triangle Park', smd: '1A03', x: -77.03635, y: 38.92861 }
        ]
      },
      markets: { move: { 'FRESHFARM Columbia Heights': { smd: '1A06', x: -77.0325, y: 38.92965 } } }   // Civic Plaza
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
    dcPeople: 689545,           // 2020 Census, for "share of DC" comparisons
    feedback: '1A06@anc.dc.gov',
    showFeedback: false,        // true brings back the "Tell us how we're doing" band

    // ---- languages offered, the same ones as anc1a.org ----
    languages: [['es', 'Español', 'Spanish'], ['am', 'አማርኛ', 'Amharic'], ['zh-CN', '简体中文', 'Chinese, Simplified'], ['zh-TW', '繁體中文', 'Chinese, Traditional'], ['fr', 'Français', 'French'], ['ko', '한국어', 'Korean'], ['vi', 'Tiếng Việt', 'Vietnamese'], ['ar', 'العربية', 'Arabic'], ['tl', 'Filipino', 'Tagalog']],

    // ---- commissioners. The latest term that has started is used automatically. ----
    terms: [
      { starts: '2025-01-02T12:00:00-05:00', seats: { '1A01': 'Jaspal Bhatia', '1A02': 'Dieter Lehmann Morales', '1A03': { vacant: 'until noon on January 2' }, '1A04': 'Jeremy Sherman', '1A05': 'Christine Miller', '1A06': 'Anthony Thomas-Davis', '1A07': 'Shane McCarthy', '1A08': 'Shira Davidson', '1A09': 'Daniella Kelley', '1A10': 'Billy Easley II' } },
      { starts: '2027-01-02T12:00:00-05:00', seats: { '1A01': 'Jaspal Bhatia', '1A02': 'Alex Shapero', '1A03': 'Joseph Schmitt', '1A04': 'Jeremy Sherman', '1A05': 'Christine Miller', '1A06': 'Anthony Thomas-Davis', '1A07': 'Shane McCarthy', '1A08': 'Shira Davidson', '1A09': 'Daniella Kelley', '1A10': 'Vida Rangel' } }
    ],

    // ---- typed in by hand ----
    // DC shows these on web pages and PDFs, with no file a site can read. Update them here,
    // and change "checked", after looking at each source again.
    overdose: {
      checked: '2026-12-28', posted: 'December 21, 2026',
      source: 'https://dataviz1.dc.gov/t/OCTO/views/DCHealthLiveLongDCDashboardFinal/OpioidGeography',
      latest: 'December 2025 to November 2026', year: '2025',
      nonfatal: [['Columbia Heights', 295, 303], ['South Columbia Heights', 16, 36], ['All of DC', 4357, 6117]],
      rank: 'fourth-highest of DC Health’s neighborhoods',
      fatalSpan: 'October 2025 to September 2026', fatal: [['Columbia Heights', 7, '1 to 5'], ['All of DC', 224, 232]]
    },
    // City grants for safety work. DC posts these in lists and announcements, not as data. Its budget year starts in October, so check
    // again then. [work, group, where, when, amount, source]; amount is 0 where DC has not published an award. Never put an offer there.
    funding: { checked: '2026-12-30', year: 'October 2026 to September 2027',
      sources: {
        ovsjg: ['Office of Victim Services and Justice Grants', 'https://ovsjg.dc.gov/publication/new-fy27-ovsjg-funding-recipients'],
        mayor: ['Mayor’s announcement', 'https://mayor.dc.gov/release/mayor-bowser-awards-88m-safe-passage-program-keep-students-safe'],
        council: ['Deputy Mayor’s answers to the Council', 'https://dccouncil.gov/wp-content/uploads/2026/02/DMPSJ-FY25-26-Oversight-Pre-Hearing-Responses.pdf']
      },
      rows: [
        ['Safe Passage, adults along school routes', 'Collaborative Solutions for Communities', 'Columbia Heights and three other areas', '', 0, 'mayor'],
        ['Delinquency prevention for 150 students', 'Multicultural Career Intern Program', 'Columbia Heights Education Campus', '', 275000, 'ovsjg'],
        ['Security cameras', 'CHV Tenants Association', 'Columbia Heights Village', 'October 2025 to September 2026', 44000, 'council'],
        ['Restorative justice for 50 young people', 'Collaborative Solutions for Communities', 'Not limited to the neighborhood', '', 650000, 'ovsjg'],
        ['Legal help for 60 immigrant crime victims', 'CARECEN', 'Not limited to the neighborhood', '', 466890, 'ovsjg'],
        ['Services for 50 adults coming home from prison', 'Collaborative Solutions for Communities', 'Not limited to the neighborhood', '', 350000, 'ovsjg'],
        ['Case management for 50 young people', 'Latin American Youth Center', 'Not limited to the neighborhood', '', 250000, 'ovsjg'],
        ['Help for Latina survivors', 'La Clínica del Pueblo', 'Not limited to the neighborhood', '', 80000, 'ovsjg']
      ] },
    homeless: {
      checked: '2026-12-28', night: 'February 4, 2026', total: 5363, prior: 5138,
      rows: [['In emergency shelter', 3481], ['In transitional housing', 1164], ['Outside, estimated', 718]],
      families: 533, inFamilies: 1574, source: 'https://community-partnership.org/homelessness-in-dc/',
      clearings: 112, clearingsYear: 2025, clearingsHere: 0,
      clearingsSource: 'https://dmhhs.dc.gov/page/encampments'
    },
    // CDC's estimates for every census tract: [code, wording]
    places: 'https://data.cdc.gov/resource/cwsq-ngmh.json',
    estimates: {
      health: [['DEPRESSION', 'Ever told they have depression'], ['MHLTH', 'Poor mental health on 14 or more days a month'], ['BINGE', 'Binge drinking'], ['LONELINESS', 'Feel lonely'], ['ACCESS2', 'No health insurance, ages 18 to 64'], ['FOODINSECU', 'Food insecurity'], ['CSMOKING', 'Smoke cigarettes'], ['CASTHMA', 'Have asthma'], ['BPHIGH', 'High blood pressure'], ['DIABETES', 'Have diabetes']],
      homeless: [['HOUSINSECU', 'Housing insecurity in the past year'], ['SHUTUTILITY', 'Threatened with a utility shutoff in the past year'], ['FOODSTAMP', 'Received food stamps in the past year']]
    },
    violent: ['ROBBERY', 'ASSAULT W/DANGEROUS WEAPON', 'SEX ABUSE', 'HOMICIDE']
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = cfg; else root.CH_CFG = cfg;
})(typeof window !== 'undefined' ? window : globalThis);
