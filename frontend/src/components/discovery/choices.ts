export type DiscoveryChoice = {
  name: string;
  label: string;
  options: {value: string; label: string}[];
};

export const dateChoices: DiscoveryChoice = {
  name: "range", label: "Any time",
  options: [
    {value: "1", label: "Today"}, {value: "7", label: "Last 7 days"},
    {value: "30", label: "Last 30 days"}, {value: "90", label: "Last 90 days"},
    {value: "365", label: "Last 12 months"},
  ],
};

export const publicationChoices: DiscoveryChoice = {
  name: "kind", label: "Content type",
  options: [
    {value: "article", label: "Articles"}, {value: "report", label: "Reports"},
    {value: "research", label: "Research"}, {value: "newsroom", label: "Newsroom"},
  ],
};
