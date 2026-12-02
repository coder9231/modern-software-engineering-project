import { BarChart3, BookOpen, Calculator, UserRound, Info } from 'lucide-react';
export const repo = 'https://github.com/coder9231/modern-software-engineering-project';
export const navItems = [
  {
    id: 'counter',
    label: '代码统计',
    caption: 'CODE METRICS',
    name: '数据工作台',
    sector: '01 / CODE',
    icon: BarChart3,
  },
  {
    id: 'math',
    label: '四则运算',
    caption: 'MATH LAB',
    name: '思维实验室',
    sector: '02 / MATH',
    icon: Calculator,
  },
  {
    id: 'practice',
    label: '工程实践',
    caption: 'BUILD JOURNAL',
    name: '构建日志',
    sector: '03 / BUILD',
    icon: BookOpen,
  },
  {
    id: 'profile',
    label: '个人主页',
    caption: 'THE CREATOR',
    name: '创作者档案',
    sector: '04 / PROFILE',
    icon: UserRound,
  },
  {
    id: 'about',
    label: '关于项目',
    caption: 'PROJECT NOTES',
    name: '项目说明',
    sector: '05 / PROJECT',
    icon: Info,
  },
] as const;
export type WorkspaceId = (typeof navItems)[number]['id'];
export const navGroups: { id: string; name: string; caption: string; sections: WorkspaceId[] }[] = [
  { id: 'nav-tools', name: '工具', caption: 'TOOLS', sections: ['counter', 'math'] },
  { id: 'nav-journal', name: '记录', caption: 'JOURNAL', sections: ['practice', 'profile', 'about'] },
];
export function isWorkspaceId(id: string): id is WorkspaceId {
  return navItems.some((item) => item.id === id);
}
