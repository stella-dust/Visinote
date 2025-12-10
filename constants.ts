
import { VisitTemplate } from "./types";

export const VISIT_TEMPLATES: VisitTemplate[] = [
  {
    id: 'sales-discovery',
    name: '销售拜访 (Sales Discovery)',
    description: '捕捉客户痛点、预算、时间线及关键决策人信息。',
    icon: '💼',
    guidance: [
      '客户的主要痛点是什么？',
      '谁是关键决策人？',
      '预算和时间线是怎样的？',
      '他们目前在使用什么解决方案？'
    ],
    prompt: `
      Structure the markdown as follows (Output in Chinese):
      # 销售拜访纪要 (Sales Visit Summary)
      
      ## 🎯 拜访目标 (Objective)
      (一句话总结)

      ## 🏢 客户概况 (Customer Profile)
      - **公司:**
      - **关键人:** (姓名与角色)
      
      ## 🔍 发现与痛点 (Discovery Findings)
      - **痛点:** (列出主要挑战)
      - **当前方案:** (目前使用什么?)
      - **预算/时间线:**
      
      ## ✅ 下一步计划 (Next Steps)
      (包含负责人的行动项)
    `,
    isCustom: false
  },
  {
    id: 'user-interview',
    name: '用户访谈 (User Interview)',
    description: '记录产品反馈、使用习惯及功能需求。',
    icon: '🧠',
    guidance: [
      '他们使用产品多久了？',
      '他们最喜欢哪些功能？',
      '什么让他们感到困扰？',
      '有什么具体的功能需求？'
    ],
    prompt: `
      Structure the markdown as follows (Output in Chinese):
      # 用户访谈记录 (User Interview Notes)
      
      ## 👤 用户画像 (User Context)
      (用户是谁，角色，使用时长)

      ## 💡 核心洞察 (Key Insights)
      - **使用模式:**
      - **喜欢:**
      - **不喜欢:**
      
      ## 🚀 需求反馈 (Feature Requests)
      (需求列表)
      
      ## 💬 精彩原话 (Memorable Quotes)
      (捕捉用户原话)
    `,
    isCustom: false
  },
  {
    id: 'general-meeting',
    name: '通用会议 (General Meeting)',
    description: '标准会议纪要，包含议程、决议和待办事项。',
    icon: '📝',
    guidance: [
      '主要议程是什么？',
      '做出了哪些关键决定？',
      '下一步行动由谁负责？'
    ],
    prompt: `
      Structure the markdown as follows (Output in Chinese):
      # 会议纪要 (Meeting Minutes)
      
      ## 📅 会议议程 (Agenda)
      (讨论了什么)

      ## 🗝️ 讨论重点 (Key Discussion Points)
      (主要话题列表)
      
      ## ⚡ 决议 (Decisions Made)
      
      ## 📌 待办事项 (Action Items)
      - [ ] 任务 1 (负责人)
    `,
    isCustom: false
  },
];
