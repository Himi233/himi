export const projectsData = [
  {
    key: "himi",
    title: "Himi",
    summary: "个人站点 Himi：基于 Astro 的博客前端与独立内容仓。",
    category: "site",
    phase: "building",
    technologies: ["Astro", "Svelte", "TypeScript", "Tailwind CSS"],
    icon: "material-symbols:language-rounded",
    featured: true,
    website: "https://himi.net.cn/",
    year: "2026",
  },
];

export function getProjectsList() {
  return projectsData;
}
