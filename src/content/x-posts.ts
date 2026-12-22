export const X_HANDLE = "Breaditations";

export type XPost = {
  /** The number at the end of the post's URL: x.com/Breaditations/status/<id> */
  id: string;
  /** Publication date, YYYY-MM-DD */
  date: string;
  text: string;
  tags: string[];
};

// Newest first. To feature another post, add it to the top.
export const xPosts: XPost[] = [
  {
    id: "2053825221602230309",
    date: "2026-05-11",
    text: "“Sourdough they will but abuse and taunt her with chemical leavening”",
    tags: ["sloth", "breaditations"],
  },
  {
    id: "2052117532199317704",
    date: "2026-05-06",
    text: "“Ground grain, hot bread, stale crumbs; every step a change, not into what is not, but what is yet to be.”",
    tags: ["impermanence", "breaditations"],
  },
  {
    id: "2052116235890860501",
    date: "2026-05-06",
    text: "“… then the bread found favor in my eyes.”",
    tags: ["faith", "breaditations"],
  },
  {
    id: "2052115397717971174",
    date: "2026-05-06",
    text: "“Once change the way you bake, and you produce a pleasant bread. Who then is preventing such change?”",
    tags: ["change", "Breaditations"],
  },
];
