'use strict';
// Researched faults for the BMW E90/E91/E92/E93 (2005-2013). Given to Claude as background; each line has its source.
const FAULTS = {
  // From 2012 the saloon and estate are the newer F30/F31, so those are left out.
  test: d => /bmw/i.test(d.make) && d.year >= 2005 && d.year <= 2013 && /(3(16|18|20|23|25|28|30|35)|m3)/i.test(d.model) && !(d.year >= 2012 && /sedan|universal|wagon/i.test(d.body)),
  name: 'BMW 3 Series E90/E91/E92/E93',
  lines: [
    'N52/N51 (325i, 328i, 330i, non-turbo): valve cover gasket leaks, or the cover itself cracks; very common after about 100,000 km. https://bmwtuning.co/bmw-n52-engine-problems/',
    'N52/N51, N54, N55: oil filter housing gasket leak, the most common oil leak on this family. https://bmwtuning.co/bmw-n52-engine-problems/',
    'N52/N51, N54, N55: electric water pump fails without warning, usually replaced with the thermostat; sources put it between 95,000 and 195,000 km. https://europremiumparts.com/en-gb/blogs/bmw-buying-guides/bmw-n52-engine-guide-reliability-common-problems-tuning-potential',
    'N52/N51: VANOS solenoids get dirty or worn: power loss, rough running. Ticking hydraulic valve adjusters also reported. https://bmwtuning.co/bmw-n52-engine-problems/',
    'N51 or N52: a US car whose emissions are listed as SULEV has the N51, a cleaner version of the N52 sold in some US states, with a different crankcase vent and an extra radiator sensor; the sticker under the bonnet shows it. The same leaks and water pump faults apply; less is published about the N51 itself. https://www.turnermotorsport.com/t-E90_SULEV_N51_or_LEV_N52',
    'The automatic 328i came with either a ZF 6HP19 or a GM 6L45 gearbox; do not say which one unless something shows it. https://www.ecstuning.com/BMW-E92-328i-N52_3.0L/Drivetrain/Automatic_Transmission/6',
    'N54 (335i to 2010): high-pressure fuel pump, injectors, wastegate rattle and turbo wear, water pump, carbon build-up. The pump has often been replaced once by about 100,000 km. https://www.fcpeuro.com/blog/the-definitive-guide-to-the-bmw-n54-engine https://bmwtuning.co/8-most-common-bmw-n54-engine-problems/',
    'N55 (335i from 2010): generally the better choice than the N54; injectors, fuel pump, water pump, valve cover leaks. https://www.turnermotorsport.com/t-BMW_E9X_335_Buyers_Guide',
    'N47 diesel (318d, 320d from 2007): timing chain wear at the rear of the engine, worst on engines built March 2007 to January 2009; rattle from the back of the engine; failure can destroy the engine. https://www.wikipedia.com/wiki/BMW_N47',
    'N43 petrol (318i, 320i from 2007): the most troublesome four-cylinder; direct injectors and seals, timing chain wear. https://www.autopartspro.co.uk/tips-advice/bmw-f20-n43-engine-reliability-problems-and-common-failures-3190',
    'N46/N45 petrol (316i, 318i, 320i to 2007): timing chain tensioner and rails, VANOS, Valvetronic, oil leaks, valve stem seals from about 100,000-150,000 km. https://europremiumparts.com/blogs/bmw-buying-guides/bmw-n46-engine-guide-reliability-common-problems-tuning-potential',
    'ZF 6HP automatic: the plastic oil pan and the sealing sleeve leak; low fluid causes poor shifting. A light oil film is normal, dripping is not. https://static.nhtsa.gov/odi/tsbs/2016/MC-10151087-9999.pdf',
    'Electric steering lock: an orange steering wheel light can often be reset; a red one means the car will not start. https://www.fastcar.co.uk/tuning-tech-guides/bmw-3-series-e90-e92-buying-guide-most-common-problems/',
    'Footwell module (FRM) failure: lights, windows and mirrors stop working, often after a flat battery or water leak; one guide says 80,000-190,000 km. https://bimmeriq-landing.pages.dev/bmw-chassis/e90/',
    'Rear subframe mounting cracks are uncommon except on the M3, but matter for a car that has been drifted. https://bimmeriq-landing.pages.dev/bmw-chassis/e90/',
  ],
};
