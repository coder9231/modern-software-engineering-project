import Link from 'next/link';
import './origin-profile.css';

const members = [
  { name: '王三谋', photo: 'campus', hobbies: '听音乐' },
  { name: '闵凡峻', photo: 'city', hobbies: '乒乓球、跑步' },
];

const projects = [
  { href: '/counter', label: '代码统计' },
  { href: '/math', label: '四则运算' },
  { href: '/practice', label: '工程实践' },
];

export default function OriginProfile() {
  return (
    <div className="origin-profile">
      <header className="origin-profile-hero">
        <h1>个人主页</h1>
      </header>

      <section className="origin-profile-members" aria-label="小组成员">
        {members.map(({ name, photo, hobbies }) => (
          <article className="origin-profile-card" key={name}>
            <div className="origin-profile-photo" data-photo={photo} aria-hidden="true" />
            <div className="origin-profile-details">
              <h2>{name}</h2>
              <p>计算机学院</p>
              <dl>
                <dt>爱好</dt>
                <dd>{hobbies}</dd>
              </dl>
            </div>
          </article>
        ))}
      </section>

      <nav className="origin-profile-projects" aria-label="课程作品">
        <h2>课程作品</h2>
        <ul>
          {projects.map(({ href, label }) => (
            <li key={href}>
              <Link href={href}>{label}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
