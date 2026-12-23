// Building costs of Ballerburg.exe (P8.3c; notes/P8.3c-economy-cost-table.md).
// Every entry is read from the user's own EXE: the cost is the int16 at COST_TABLE + 2*type, and the
// model is the loader store at the given address (handle slot BUILDING_HANDLE + 4*type).
// Types 14 and 23 have no model store and are not buildings: they are left out (P4.6g).
// No game bytes are copied here: only the addresses and the numbers printed by the EXE reader.

export const COST_TABLE = 0x534f88;
export const BUILDING_HANDLE = 0x221eb50;

export interface BuildingCost {
  /** Building type id; equals the cost-table index and the handle-table slot (P4.6e, P4.6f). */
  type: number;
  /** Model file name under objects/Buildings/ (P4.6f). */
  model: string;
  /** Gold, int16 from the cost table. */
  cost: number;
  /** Loader instruction that stores the model handle into BUILDING_HANDLE + 4*type. */
  storeAddr: number;
}

export const BUILDING_COSTS: readonly BuildingCost[] = [
  { type: 0, model: 'Mauerklein_0_z0.7do', cost: 100, storeAddr: 0x43300e },
  { type: 1, model: 'Mauerklein_1_z0.7do', cost: 100, storeAddr: 0x433018 },
  { type: 2, model: 'Mauerklein_2a_z0.7do', cost: 100, storeAddr: 0x43302c },
  { type: 3, model: 'Mauerklein_2b_z0.7do', cost: 100, storeAddr: 0x43303b },
  { type: 4, model: 'Mauerklein_3_z0.7do', cost: 100, storeAddr: 0x43304a },
  { type: 5, model: 'Mauerklein_4_z0.7do', cost: 100, storeAddr: 0x433059 },
  { type: 6, model: 'Mauergross_0_z0.7do', cost: 100, storeAddr: 0x433068 },
  { type: 7, model: 'Mauergross_1_z0.7do', cost: 100, storeAddr: 0x433077 },
  { type: 8, model: 'Mauergross_2a_z0.7do', cost: 100, storeAddr: 0x433086 },
  { type: 9, model: 'Mauergross_2b_z0.7do', cost: 100, storeAddr: 0x433095 },
  { type: 10, model: 'Mauergross_3_z0.7do', cost: 100, storeAddr: 0x4330a2 },
  { type: 11, model: 'Mauergross_4_z0.7do', cost: 100, storeAddr: 0x4330b6 },
  { type: 12, model: 'Turmklein_z0.7do', cost: 500, storeAddr: 0x4330c5 },
  { type: 13, model: 'Turmgross_z0.7do', cost: 500, storeAddr: 0x4330d4 },
  { type: 15, model: 'BurgTor_z0.7do', cost: 150, storeAddr: 0x433461 },
  { type: 16, model: 'LavaKrater.7do', cost: 0, storeAddr: 0x4330e3 },
  { type: 17, model: 'Superwaffe.7do', cost: 5000, storeAddr: 0x4330f2 },
  { type: 18, model: 'Bauernhaus_z0.7do', cost: 500, storeAddr: 0x433101 },
  { type: 19, model: 'Kneipe_z0.7do', cost: 500, storeAddr: 0x433110 },
  { type: 20, model: 'Steinmetz_z0.7do', cost: 700, storeAddr: 0x43311f },
  { type: 21, model: 'Pulverfabrik_z0.7do', cost: 600, storeAddr: 0x43312e },
  { type: 22, model: 'Schmiede_z0.7do', cost: 700, storeAddr: 0x43313d },
  { type: 24, model: 'Schatzkammer_z0.7do', cost: 300, storeAddr: 0x43314c },
  { type: 25, model: 'Windmuehle_z0.7do', cost: 300, storeAddr: 0x43315b },
  { type: 26, model: 'Erfinder_z0.7do', cost: 900, storeAddr: 0x43316a },
  { type: 27, model: 'Magierturm_z0.7do', cost: 900, storeAddr: 0x433179 },
  { type: 28, model: 'Statue_z0.7do', cost: 700, storeAddr: 0x433188 },
  { type: 29, model: 'Palast_z0.7do', cost: 2000, storeAddr: 0x433195 },
];

const byType = new Map(BUILDING_COSTS.map((b) => [b.type, b]));

/** Cost in gold of a building type, or undefined for an id that is not a building (14, 23, 30+). */
export function buildingCost(type: number): number | undefined {
  return byType.get(type)?.cost;
}

/** Address of the int16 cost of a type in the EXE. */
export function costAddr(type: number): number {
  return COST_TABLE + 2 * type;
}
