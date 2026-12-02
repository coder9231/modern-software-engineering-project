import { ArrowUpRight, Code2, GitBranch as Github, Layers, ShieldCheck } from 'lucide-react';
import { repo } from '../../../lib/workspace-navigation';
export default function AboutPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span /> ABOUT THIS WORKSPACE
          </div>
          <h1>一个持续生长的课程项目。</h1>
          <p>用可运行的功能和可追溯的过程，展示现代软件工程的学习与实践。</p>
        </div>
      </div>
      <section className="panel about-card">
        <span className="about-mark">
          <Code2 size={42} />
        </span>
        <div>
          <span className="hero-kicker">SOFTWARE ENGINEERING LAB</span>
          <h2>SE Lab · 软件工程实践平台</h2>
          <p>
            本项目围绕《现代软件工程》课程逐步建设：先实现代码量统计工具，再完成自主设计功能，最终通过个人主页展示项目成果与学习过程。
          </p>
          <p>
            当前网站提供项目代码统计与报告导出，以及可定制的四则运算练习、答案核验、计时、浏览器历史、打印与
            24 点游戏。个人主页的真实资料与成果内容将随课程进度继续完善。
          </p>
          <a className="button primary" href={repo} target="_blank" rel="noreferrer">
            <Github size={17} />
            访问 GitHub 仓库
            <ArrowUpRight size={15} />
          </a>
          <small className="private-repo-note">
            项目已在 GitHub 公开，采用 MIT 许可，欢迎通过 Issue 和 Pull Request 参与协作。
          </small>
        </div>
      </section>
      <div className="about-grid">
        <section className="panel about-detail">
          <ShieldCheck size={23} />
          <h3>统计数据如何处理</h3>
          <p>
            选择的文件在开始统计后发送到统计服务。源码不做持久保存，页面中的报告保留在当前会话；最近统计仅在当前浏览器保存摘要。
          </p>
        </section>
        <section className="panel about-detail">
          <Layers size={23} />
          <h3>共同构建，逐步完善</h3>
          <p>
            围绕需求、设计、代码审查和验证开展协作，使用清楚的任务记录与版本变更，让每位成员都能理解项目的演进。
          </p>
        </section>
      </div>
    </>
  );
}
