export const FOLLOW_TOPICS = {
  philosophy: { label: "Philosophers", button: "Find philosophers" },
  bread: { label: "Bread people", button: "Find bread people" },
} as const;

export type FollowTopic = keyof typeof FOLLOW_TOPICS;

/** X's own follow window. Following stays a human click: X bans automated following. */
export const followUrl = (userId: string) =>
  `https://x.com/intent/follow?user_id=${userId}`;
