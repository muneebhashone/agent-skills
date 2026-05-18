const DEFAULTS = {
  pageSize: "A4",
  orientation: "portrait",
  margins: { top: 22, right: 18, bottom: 24, left: 18 },
  pageNumbers: true,
  header: "",
  footer: "",
  cover: { enabled: true, title: "", subtitle: "", author: "", date: "" },
  toc: { enabled: true, depth: 3 },
  mermaid: true,
};

export function resolveConfig(user = {}) {
  const c = {
    ...DEFAULTS, ...user,
    margins: { ...DEFAULTS.margins, ...(user.margins || {}) },
    cover: { ...DEFAULTS.cover, ...(user.cover || {}) },
    toc: { ...DEFAULTS.toc, ...(user.toc || {}) },
  };
  if (!["A4", "Letter"].includes(c.pageSize)) throw new Error(`ERROR: pageSize must be A4 or Letter (got ${c.pageSize})`);
  if (!["portrait", "landscape"].includes(c.orientation)) throw new Error(`ERROR: orientation must be portrait or landscape`);
  for (const k of ["top", "right", "bottom", "left"]) {
    if (typeof c.margins[k] !== "number" || c.margins[k] < 0) throw new Error(`ERROR: margins.${k} must be a non-negative number (mm)`);
  }
  if (typeof c.toc.depth !== "number" || c.toc.depth < 1 || c.toc.depth > 6) throw new Error("ERROR: toc.depth must be 1–6");
  return c;
}
