export const workspaceViews = [
  { name: "Tax", path: "/" },
  { name: "Harvest", path: "/harvest/" },
  { name: "Debt", path: "/debt/" },
  { name: "Audit", path: "/audit/" },
] as const;

export type WorkspaceView = (typeof workspaceViews)[number]["name"];
