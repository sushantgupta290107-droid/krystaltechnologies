/* Where everything stands. Metres; x to the east, z to the south, machines face south (+z).
   The plant is a line of stations about eight metres apart, so each one can be filmed on
   its own, with the current visibly travelling between them. */

export const MACHINES = {
  transformer: { x: -26, z: -1.2 },
  stabilizer: { x: -18, z: -0.2 },
  ups: { x: -10, z: -0.2 },
  tower: { x: -8.55, z: 0.75 },
  battery: { x: -2, z: -0.95 },
  panels: { x: 6, z: -0.65 },
  inverter: { x: 13.2, z: 0.15 },
  solar: { x: 18.6, z: -2.9 },
};

/** The places the power goes. Footprint w x d, height h; `drop` is where its feeder leaves the header. */
export const SITES = [
  { id: 0, key: 'factory', x: -30, z: -40, w: 28, d: 17, h: 8.5, drop: -27 },
  { id: 1, key: 'hospital', x: 6, z: -47, w: 30, d: 14, h: 13, drop: 6 },
  { id: 2, key: 'office', x: 42, z: -31, w: 13, d: 13, h: 33, drop: 42 },
  { id: 3, key: 'cold', x: -62, z: -24, w: 17, d: 12, h: 9, drop: -62 },
  { id: 4, key: 'data', x: 42, z: 13, w: 15, d: 10, h: 5.5, drop: 39 },
];

/** the distribution header runs east-west behind the plant */
export const HEADER_Z = -12;
/** the incoming grid runs in from the far west along the plant line */
export const GRID_Z = MACHINES.transformer.z;
/** the middle of the plant: the network draws itself outward from here */
export const CENTRE = { x: -5, z: -1 };
/** the zone the background lines keep out of */
export const PLANT_BOX = { x0: -31, x1: 24, z0: -8.5, z1: 5.5 };
