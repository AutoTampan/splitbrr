/** What costs scans or space in the database, so scripts are kept out. The browser and the server have to agree on this. */
const basic = { checkLevel: "basic" } as const;

export const guarded = [
  { path: "/api/bill", method: "POST", advancedOptions: basic },
  { path: "/api/scan", method: "POST", advancedOptions: basic },
];
