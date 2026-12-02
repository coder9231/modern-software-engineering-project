export default function PracticePage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span /> BUILD WITH INTENTION
          </div>
          <h1>让工程思想，成为日常做法。</h1>
          <p>以课程照片与项目需求为依据，在每一轮迭代中积累可检验的成果。</p>
        </div>
      </div>
      <div className="practice-grid">
        {[
          {
            n: '01',
            title: '需求与验收',
            text: '说明谁在什么场景使用功能，并写出怎样才算完成。',
            example: '四则运算：按配置出题，答案可独立核验；默认规则可生成一万道不重复题目。',
          },
          {
            n: '02',
            title: '任务拆分与估算',
            text: '把目标拆成可交付的小任务，对照预计与实际耗时调整下一轮计划。',
            example: '将出题核心、接口、练习界面与识别服务拆开交付，保留各阶段的验证结果。',
          },
          {
            n: '03',
            title: '模块化与复用',
            text: '让领域逻辑与界面分离，明确模块之间的输入、输出和职责。',
            example: '命令行和网站共享出题核心；逆波兰求值与精确分数计算也用于 24 点的答案验证。',
          },
          {
            n: '04',
            title: '测试与质量',
            text: '通过明确的样例和边界情况验证行为，记录失败与异常，保留问题证据。',
            example: '覆盖括号与优先级、分数、除零和非法输入；服务端根据算式重新计算答案。',
          },
          {
            n: '05',
            title: '版本与协作',
            text: '使用 Git 和仓库中的 Issue、PR 模板记录需求、变更原因和验证结果。',
            example: '公开仓库采用 MIT 许可，借助自动检查与清晰的变更说明共同完善功能。',
          },
          {
            n: '06',
            title: '反馈与持续迭代',
            text: '从真实使用中收集反馈，逐步扩展能力，复盘设计与估算上的偏差。',
            example: '先验证功能与本地请求表现，再根据实测数据评估更多用户同时访问的能力。',
          },
        ].map((item) => (
          <section className="panel practice-card" key={item.n}>
            <span className="practice-number">{item.n}</span>
            <h2>{item.title}</h2>
            <p>{item.text}</p>
            <div>{item.example}</div>
          </section>
        ))}
      </div>
      <section className="panel course-case">
        <span className="status-pill">课程案例 · 持续实现</span>
        <h2>四则运算：一次需求演进的练习</h2>
        <p>
          基础出题 → 答案与正确性 → 去重与可定制 → 网站练习与打印 →「24点」复用。AI 识别需配置服务后使用。
        </p>
        <div className="case-facts">
          <div>
            <strong>300 道</strong>
            <span>每周练习题的起始场景</span>
          </div>
          <div>
            <strong>10,000 道</strong>
            <span>默认规则支持的不重复题目数量</span>
          </div>
          <div>
            <strong>上万并发</strong>
            <span>课程中的服务扩展场景，尚未验证</span>
          </div>
        </div>
        <p className="tiny-note">
          一万道题、一万名学生每天使用与上万用户同时访问是不同指标。当前提供题目生成与练习功能，不代表已达到上万并发服务能力。
        </p>
      </section>
    </>
  );
}
