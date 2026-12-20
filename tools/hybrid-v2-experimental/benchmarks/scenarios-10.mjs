/**
 * All 10 Mandatory Reproducible Comparative Benchmark Scenarios (units: mm):
 *   S01: Empty room
 *   S02: Rectangular bedroom
 *   S03: L-shaped room
 *   S04: Room with non-orthogonal (angled) walls (45°/135°)
 *   S05: Kitchen-living room
 *   S06: Dining group with 4 chairs
 *   S07: Compact bathroom (with stacked laundry & rim bath screen)
 *   S08: Room with architectural niches (parametric expansion + fixed SKU bed)
 *   S09: Multi-room apartment (3 connected rooms + portals)
 *   S10: Real project "Galerny" (all 38 items preserved)
 */
import galernyScene from '../tests/fixtures/galerny-scene.json' with { type: 'json' };
import galernyPlan from '../tests/fixtures/galerny-workside-plan.json' with { type: 'json' };
import { pointInPolygon } from '../src/geometry/geometry-25d.mjs';
import { adaptLegacyItem } from '../src/semantics/catalog-adapter.mjs';

/**
 * Reconstructs inter-room bridge portal polygons and entry points directly from scene.json room fixed entries.
 */
export function buildGalernySceneWithPortals(input=galernyScene) {
  const rooms = input.rooms.map((r) => ({ id: r.id, points: r.points }));
  const entryPoints = [];
  const portals = [];

  for (const r of input.rooms) {
    const pts = r.points;
    for (const fx of r.fixed || []) {
      if (!['entry', 'door', 'arch'].includes(fx.type) || !Number.isFinite(fx.wall)) continue;
      const a = pts[fx.wall];
      const b = pts[(fx.wall + 1) % pts.length];
      if (!a || !b) continue;
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (!len || !Number.isFinite(fx.w) || fx.w <= 0) continue;
      const tx = dx / len;
      const ty = dy / len;
      const nx = -ty;
      const ny = tx;
      const w = Math.min(fx.w,len);
      const t0 = Math.max(0, Math.min(fx.t || 0, len - w));
      const cx = a[0] + tx * (t0 + w * 0.5);
      const cy = a[1] + ty * (t0 + w * 0.5);

      // Bridge rectangle thickness 360 mm across wall thickness so inter-room EDT connects cleanly
      const hw = w * 0.5;
      const hd = 180;
      portals.push({
        id: `${r.id}_${fx.type}_${fx.wid || fx.wall}`,
        type: fx.type,
        poly: [
          [cx - tx * hw - nx * hd, cy - ty * hw - ny * hd],
          [cx + tx * hw - nx * hd, cy + ty * hw - ny * hd],
          [cx + tx * hw + nx * hd, cy + ty * hw + ny * hd],
          [cx - tx * hw + nx * hd, cy - ty * hw + ny * hd],
        ],
      });

      if (fx.type === 'entry') {
        // Place entry seed 350 mm inside the room from the entry portal center
        for(const sign of [-1,1]){
          const point=[cx+sign*nx*350,cy+sign*ny*350];
          if (pointInPolygon(...point,pts)) entryPoints.push(point);
        }
      }
    }
  }

  return {
    rooms,
    portals,
    entryPoints,
  };
}

export function getAll10Scenarios() {
  return [
    {
      id: 'S01_EmptyRoom',
      name: 'Empty rectangular room',
      scene: {
        rooms: [{ id: 'R1', points: [[0, 0], [4000, 0], [4000, 3200], [0, 3200]] }],
        portals: [{ id: 'P1', poly: [[300, 3120], [1100, 3120], [1100, 3280], [300, 3280]] }],
        entryPoints: [[700, 2900]],
      },
      items: [],
    },
    {
      id: 'S02_RectBedroom',
      name: 'Rectangular bedroom (6 items)',
      scene: {
        rooms: [{ id: 'R1', points: [[0, 0], [4200, 0], [4200, 3600], [0, 3600]] }],
        portals: [{ id: 'P1', poly: [[300, 3520], [1100, 3520], [1100, 3680], [300, 3680]] }],
        entryPoints: [[700, 3300]],
      },
      items: [
        adaptLegacyItem({ id: 'bed1', sku: 'SKU-BED-160', type: 'bed2', room: 'R1', groupId: 'sleep' }),
        adaptLegacyItem({ id: 'ns1', type: 'nstand', room: 'R1', groupId: 'sleep' }),
        adaptLegacyItem({ id: 'ns2', type: 'nstand', room: 'R1', groupId: 'sleep' }),
        adaptLegacyItem({ id: 'ward1', type: 'sliding', room: 'R1', w: 1800, d: 600 }),
        adaptLegacyItem({ id: 'dr1', type: 'dresser', room: 'R1', w: 900, d: 450 }),
        adaptLegacyItem({ id: 'van1', type: 'vanity', room: 'R1', w: 900, d: 450 }),
      ],
    },
    {
      id: 'S03_LShapedRoom',
      name: 'Concave L-shaped room (6 items)',
      scene: {
        rooms: [{ id: 'R1', points: [[0, 0], [4600, 0], [4600, 2200], [2400, 2200], [2400, 4200], [0, 4200]] }],
        portals: [{ id: 'P1', poly: [[300, 4120], [1100, 4120], [1100, 4280], [300, 4280]] }],
        entryPoints: [[700, 3900]],
      },
      items: [
        adaptLegacyItem({ id: 'sofa1', type: 'sofa', room: 'R1', groupId: 'lounge' }),
        adaptLegacyItem({ id: 'cof1', type: 'coffee', room: 'R1', groupId: 'lounge' }),
        adaptLegacyItem({ id: 'tvst1', type: 'tvst', room: 'R1', groupId: 'media' }),
        adaptLegacyItem({ id: 'tv1', type: 'tv', room: 'R1', groupId: 'media' }),
        adaptLegacyItem({ id: 'desk1', type: 'desk', room: 'R1', groupId: 'work', w: 1200, d: 600 }),
        adaptLegacyItem({ id: 'ch1', type: 'chair', room: 'R1', groupId: 'work', parentId: 'desk1' }),
      ],
    },
    {
      id: 'S04_AngledWalls',
      name: 'Room with 45°/135° chamfered walls (5 items)',
      scene: {
        rooms: [{ id: 'R1', points: [[0, 0], [3200, 0], [4400, 1200], [4400, 3600], [0, 3600]] }],
        portals: [{ id: 'P1', poly: [[300, 3520], [1100, 3520], [1100, 3680], [300, 3680]] }],
        entryPoints: [[700, 3300]],
      },
      items: [
        adaptLegacyItem({ id: 'bed1', type: 'bed2', room: 'R1', w: 1600, d: 2000, requiredAccessibleSides: 1 }),
        adaptLegacyItem({ id: 'ward1', type: 'sliding', room: 'R1', w: 1600, d: 600 }),
        adaptLegacyItem({ id: 'desk1', type: 'desk', room: 'R1', w: 1200, d: 600, groupId: 'w' }),
        adaptLegacyItem({ id: 'ch1', type: 'chair', room: 'R1', groupId: 'w', parentId: 'desk1' }),
        adaptLegacyItem({ id: 'dr1', type: 'dresser', room: 'R1', w: 900, d: 450 }),
      ],
    },
    {
      id: 'S05_KitchenLiving',
      name: 'Open-plan kitchen-living room (11 items)',
      scene: {
        rooms: [{ id: 'R1', points: [[0, 0], [5600, 0], [5600, 4200], [0, 4200]] }],
        portals: [{ id: 'P1', poly: [[300, 4120], [1200, 4120], [1200, 4280], [300, 4280]] }],
        entryPoints: [[750, 3900]],
      },
      items: [
        adaptLegacyItem({ id: 'kbase', type: 'kmod', room: 'R1', w: 2400, d: 600, groupId: 'k1' }),
        adaptLegacyItem({ id: 'sink1', type: 'sink', room: 'R1', parentId: 'kbase' }),
        adaptLegacyItem({ id: 'dish1', type: 'dish', room: 'R1', parentId: 'kbase' }),
        adaptLegacyItem({ id: 'hob1', type: 'hob', room: 'R1', parentId: 'kbase' }),
        adaptLegacyItem({ id: 'fr1', type: 'fridge', room: 'R1' }),
        adaptLegacyItem({ id: 'sofa1', type: 'sofa', room: 'R1', groupId: 'lv' }),
        adaptLegacyItem({ id: 'cof1', type: 'coffee', room: 'R1', groupId: 'lv' }),
        adaptLegacyItem({ id: 'tvst1', type: 'tvst', room: 'R1', groupId: 'md' }),
        adaptLegacyItem({ id: 'tv1', type: 'tv', room: 'R1', groupId: 'md' }),
        adaptLegacyItem({ id: 'dt1', type: 'dtable', room: 'R1', groupId: 'dn' }),
        adaptLegacyItem({ id: 'ch1', type: 'chair', room: 'R1', parentId: 'dt1', groupId: 'dn' }),
      ],
    },
    {
      id: 'S06_DiningGroup4',
      name: 'Dining room with table + 4 chairs + sideboard (6 items)',
      scene: {
        rooms: [{ id: 'R1', points: [[0, 0], [3800, 0], [3800, 3400], [0, 3400]] }],
        portals: [{ id: 'P1', poly: [[200, 3320], [1000, 3320], [1000, 3480], [200, 3480]] }],
        entryPoints: [[600, 3100]],
      },
      items: [
        adaptLegacyItem({ id: 'dt1', type: 'dtable', room: 'R1', w: 1300, d: 800, groupId: 'dining' }),
        adaptLegacyItem({ id: 'c1', type: 'chair', room: 'R1', parentId: 'dt1', groupId: 'dining' }),
        adaptLegacyItem({ id: 'c2', type: 'chair', room: 'R1', parentId: 'dt1', groupId: 'dining' }),
        adaptLegacyItem({ id: 'c3', type: 'chair', room: 'R1', parentId: 'dt1', groupId: 'dining' }),
        adaptLegacyItem({ id: 'c4', type: 'chair', room: 'R1', parentId: 'dt1', groupId: 'dining' }),
        adaptLegacyItem({ id: 'sb1', type: 'dresser', room: 'R1', w: 1200, d: 450 }),
      ],
    },
    {
      id: 'S07_CompactBathroom',
      name: 'Compact bathroom with stacked laundry & bath screen (6 items)',
      scene: {
        rooms: [{ id: 'R1', points: [[0, 0], [2200, 0], [2200, 2600], [0, 2600]] }],
        portals: [{ id: 'P1', poly: [[700, 2520], [1400, 2520], [1400, 2680], [700, 2680]] }],
        entryPoints: [[1050, 2300]],
      },
      items: [
        adaptLegacyItem({ id: 'bath1', type: 'bath', room: 'R1', w: 1700, d: 700, groupId: 'bth' }),
        adaptLegacyItem({ id: 'scr1', type: 'bathscr', room: 'R1', parentId: 'bath1', groupId: 'bth' }),
        adaptLegacyItem({ id: 'wc1', type: 'wc', room: 'R1' }),
        adaptLegacyItem({ id: 'bas1', type: 'basin', room: 'R1', w: 600, d: 450 }),
        adaptLegacyItem({ id: 'wsh1', type: 'wash', room: 'R1', groupId: 'lnd', mount: 0 }),
        adaptLegacyItem({ id: 'dry1', type: 'dryer', room: 'R1', parentId: 'wsh1', groupId: 'lnd', mount: 860 }),
      ],
    },
    {
      id: 'S08_RoomWithNiches',
      name: 'Bedroom with 1650mm architectural niche (parametric wardrobe + fixed SKU bed)',
      scene: {
        rooms: [{ id: 'R1', points: [[0, 650], [1100, 650], [1100, 0], [2750, 0], [2750, 650], [3800, 650], [3800, 3400], [0, 3400]] }],
        portals: [{ id: 'P1', poly: [[200, 3320], [1000, 3320], [1000, 3480], [200, 3480]] }],
        entryPoints: [[600, 3150]],
      },
      items: [
        adaptLegacyItem({
          id: 'niche_ward', type: 'sliding', room: 'R1', w: 1200, d: 580,
          sizingPolicy: { mode: 'parametric', wMin: 1000, wMax: 1650, dMin: 500, dMax: 620, stepMm: 50 },
        }),
        adaptLegacyItem({ id: 'bed1', sku: 'CAT-BED-150x200', type: 'bed2', room: 'R1', w: 1500, d: 2000, requiredAccessibleSides: 1 }),
        adaptLegacyItem({ id: 'desk1', sku: 'CAT-DSK-110x55', type: 'desk', room: 'R1', w: 1100, d: 550, groupId: 'wk' }),
        adaptLegacyItem({ id: 'ch1', sku: 'CAT-CHR-44', type: 'chair', room: 'R1', parentId: 'desk1', groupId: 'wk' }),
      ],
    },
    {
      id: 'S09_MultiRoomApt',
      name: 'Multi-room connected apartment (3 rooms, 12 items)',
      scene: {
        rooms: [
          { id: 'HALL', points: [[0, 0], [1600, 0], [1600, 3200], [0, 3200]] },
          { id: 'BED', points: [[1750, 0], [5200, 0], [5200, 3200], [1750, 3200]] },
          { id: 'BATH', points: [[0, 3350], [2200, 3350], [2200, 5600], [0, 5600]] },
        ],
        portals: [
          { id: 'P_ENTRY', poly: [[300, -80], [1200, -80], [1200, 80], [300, 80]] },
          { id: 'P_HALL_BED', poly: [[1500, 1100], [1850, 1100], [1850, 1950], [1500, 1950]] },
          { id: 'P_HALL_BATH', poly: [[400, 3100], [1200, 3100], [1200, 3450], [400, 3450]] },
        ],
        entryPoints: [[750, 350]],
      },
      items: [
        adaptLegacyItem({ id: 'h1', type: 'hall', room: 'HALL', w: 1000, d: 400 }),
        adaptLegacyItem({ id: 'sh1', type: 'shoes', room: 'HALL', w: 800, d: 350 }),
        adaptLegacyItem({ id: 'bed1', type: 'bed2', room: 'BED', groupId: 'sl' }),
        adaptLegacyItem({ id: 'ns1', type: 'nstand', room: 'BED', groupId: 'sl' }),
        adaptLegacyItem({ id: 'ns2', type: 'nstand', room: 'BED', groupId: 'sl' }),
        adaptLegacyItem({ id: 'wd1', type: 'sliding', room: 'BED', w: 1600, d: 600 }),
        adaptLegacyItem({ id: 'bt1', type: 'bath', room: 'BATH', groupId: 'ba' }),
        adaptLegacyItem({ id: 'bs1', type: 'bathscr', room: 'BATH', parentId: 'bt1', groupId: 'ba' }),
        adaptLegacyItem({ id: 'wc1', type: 'wc', room: 'BATH' }),
        adaptLegacyItem({ id: 'bn1', type: 'basin', room: 'BATH' }),
        adaptLegacyItem({ id: 'ws1', type: 'wash', room: 'BATH', groupId: 'ld', mount: 0 }),
        adaptLegacyItem({ id: 'dr1', type: 'dryer', room: 'BATH', parentId: 'ws1', groupId: 'ld', mount: 860 }),
      ],
    },
    {
      id: 'S10_GalernyReal38',
      name: 'Real FlatDesigner project "Galerny" (3 rooms, all 38 items preserved)',
      scene: buildGalernySceneWithPortals(),
      items: galernyPlan.items.map(adaptLegacyItem),
    },
  ];
}
