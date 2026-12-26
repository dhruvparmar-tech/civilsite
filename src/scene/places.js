// Where each project location sits on the 3D map. Village positions are from OpenStreetMap.
// Baroi and MPSEZ are approximate centre points: Baroi is not mapped there, and the SEZ is an area.
export const PLACES = {
  MPSEZ: [22.778, 69.7],
  Dhrab: [22.8342, 69.6804],
  Pragpar: [22.8965, 69.707],
  Zarpara: [22.8366, 69.6513],
  Baroi: [22.8285, 69.7135],
  Sadau: [22.8624, 69.7469],
  Gundala: [22.9006, 69.7641],
  'Nana Kapaya': [22.8432, 69.6918],
  Viraniya: [22.922, 69.7245],
};

// "Pragpar-2" belongs to the Pragpar pin
export const placeOf = (location = '') => location.trim().replace(/[-\s]*\d+$/, '');
