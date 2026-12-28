// Light for the new state. The house is lit by these values and the result is stored, so after a change run: npm run new
export const lights = {
  day: {
    sun: { from: [0.8, -0.32, 0.50], color: [1, 0.93, 0.82], power: 11 }, // direction towards the sun (x east, y north, z up)
    sky: { top: [0.62, 0.80, 1.12], horizon: [1.18, 1.22, 1.24], power: 1.5 }, lamps: 0.12,
  },
  evening: { sun: null, sky: { top: [0.05, 0.08, 0.17], horizon: [0.16, 0.13, 0.15], power: 0.45 }, lamps: 1 },
};
// Lamps that go with the pieces in items.js: every lamp glass of these finishes gives light. power is the total output, for wallstrip the output of one metre.
export const lampPower = { pendant: 3.4, globe: 4.6, nightglobe: 1.7, spot: 3.0, strip: 3.4, wallstrip: 2.4 };
export const lampColor = [1, 0.67, 0.37]; // warm white, about 2400 K
