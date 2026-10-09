import assert from "node:assert/strict";
import { test } from "node:test";
import { geoDistance, geoOrthographic } from "d3-geo";
import { globeBasis } from "../src/components/atlas/globe-basis";

test("direct globe projection matches D3 across continents, poles and the date line", () => {
  for (const lon of [-180, -122, -55, 0, 77, 179, 360, 540]) {
    for (const lat of [-75, -18, 0, 18, 75]) {
      const axes = globeBasis(lon, lat);
      const projection = geoOrthographic().rotate([-lon, -lat]).scale(300).translate([340, 340]);
      for (let pLon = -180; pLon <= 180; pLon += 15) {
        for (let pLat = -90; pLat <= 90; pLat += 15) {
          const a = pLon * Math.PI / 180, b = pLat * Math.PI / 180;
          const x = Math.cos(b) * Math.cos(a), y = Math.cos(b) * Math.sin(a), z = Math.sin(b);
          const px = 340 + 300 * (x * axes.east[0] + y * axes.east[1]);
          const py = 340 - 300 * (x * axes.north[0] + y * axes.north[1] + z * axes.north[2]);
          const actual = projection([pLon, pLat])!;
          assert.ok(Math.abs(px - actual[0]) < 0.000001);
          assert.ok(Math.abs(py - actual[1]) < 0.000001);
          const depth = x * axes.forward[0] + y * axes.forward[1] + z * axes.forward[2];
          assert.ok(Math.abs(depth - Math.cos(geoDistance([pLon, pLat], [lon, lat]))) < 0.000001);
        }
      }
    }
  }
});
