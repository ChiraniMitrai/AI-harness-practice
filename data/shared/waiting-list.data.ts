import { loadData } from '@lib/DataLoader';

/** Waiting list feature data (KAN-3). */
export const waitingListData = loadData({
  /** Waiting List route; the speciality is chosen with the query parameter below. */
  path: '/Scheduler/Patients/List',

  /** Query parameter that carries the speciality id. */
  specialityParam: 'specialityId',

  /** A waiting list URL for any speciality: path plus the speciality id. */
  urlPattern: /\/Scheduler\/Patients\/List\?specialityId=\d+/,

  /** Visible column headers in the specified order, without the optional Equip. column (whitespace around "/" normalised). */
  columns: ['Priority', 'Name/CHI', 'Age', 'OPCS-4/Operation', 'Op Time', 'Weeks', 'IP/DSU', 'T/PR', 'Anae.', 'Hospital', 'POA', 'Notes', 'Edit'],

  /** Optional column: sits directly after POA and before Notes when equipment is configured. */
  equipmentColumn: 'Equip.',

  /** Product text shown below the table header when the speciality has no patients (KAN-3-AC8). */
  emptyStateTitle: 'NO CASES FOUND',
  emptyStateMessage: 'Sorry, no cases were found matching your filter selection',
});
