export const skillsData = [
  {
    name: "Vite",
    description: "前端构建工具与开发服务器。",
    icon: "simple-icons:vite",
    category: "frontend",
    level: "intermediate",
  },
  {
    name: ".NET",
    description: "跨平台运行时与通用开发平台。",
    icon: "simple-icons:dotnet",
    category: "backend",
    level: "intermediate",
  },
];

export function getSkillsList() {
  return skillsData;
}
