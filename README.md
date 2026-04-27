# 📚 人物图谱 - 电子书人物关系分析工具

上传一本电子书（EPUB/TXT），AI 自动逐章分析人物和关系，生成交互式人物关系图谱。

## 功能

- **上传解析**：支持 EPUB 和 TXT 格式，自动识别章节结构
- **AI 分析**：调用 AI 模型逐章提取人物、关系、章节摘要
- **力导向图**：D3.js 可视化人物关系网络，节点大小反映角色重要性
- **时间轴控制**：拖动滑块查看不同章节范围的人物关系，不会剧透
- **人物详情**：点击人物查看出场章节、关联人物、关系变化

## 技术栈

- **后端**: Node.js + Express + TypeScript
- **前端**: React + TypeScript + Vite + Tailwind CSS + D3.js
- **AI**: OpenAI 兼容接口（支持任意兼容的 LLM 服务）
- **文件解析**: epub（EPUB 解析）+ 正则（TXT 章节切分）

## 快速开始

### 1. 安装依赖

```bash
# 后端
cd server && npm install

# 前端
cd client && npm install
```

### 2. 配置 AI 服务

创建 `server/.env` 文件（或设置环境变量）：

```env
OPENAI_API_KEY=your-api-key
OPENAI_BASE_URL=https://your-api-endpoint/v1
AI_MODEL=your-model-name
```

支持任何 OpenAI 兼容的 API 端点（如 OpenClaw、通义千问、DeepSeek 等）。

### 3. 运行

```bash
# 启动后端（终端 1）
cd server
npm run dev

# 启动前端开发服务器（终端 2）
cd client
npm run dev
```

- 前端: http://localhost:5173
- 后端 API: http://localhost:3001

### 4. 使用

1. 打开 http://localhost:5173
2. 上传 EPUB 或 TXT 文件
3. 等待 AI 逐章分析（大文件需要一些时间）
4. 拖动时间轴查看不同章节的人物关系
5. 点击人物节点查看详情

## 项目结构

```
book-graph/
├── server/                 # 后端 Express 服务
│   ├── src/
│   │   ├── index.ts        # 入口，启动服务器
│   │   ├── types.ts        # TypeScript 类型定义
│   │   ├── parser.ts       # EPUB/TXT 文件解析
│   │   ├── analyzer.ts     # AI 分析模块
│   │   └── routes.ts       # API 路由
│   └── package.json
├── client/                 # 前端 React 应用
│   ├── src/
│   │   ├── App.tsx         # 主应用组件
│   │   ├── components/     # UI 组件
│   │   ├── hooks/          # React Hooks
│   │   └── types/          # 类型定义
│   └── package.json
├── uploads/                # 上传文件临时目录
├── data/                   # 分析结果存储
├── PLAN.md                 # 产品设计文档
└── README.md
```

## API 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/upload` | 上传并分析电子书 |
| GET | `/api/books` | 获取已分析书籍列表 |
| GET | `/api/books/:id` | 获取书籍详细信息 |
| GET | `/api/books/:id/graph?chapter=N` | 获取截至第 N 章的图谱数据 |
| GET | `/api/books/:id/characters/:name` | 获取人物详情 |
| DELETE | `/api/books/:id` | 删除书籍数据 |

## 待开发

- PDF 支持
- 增量分析（续传分析新章节）
- 关系演化时间线
- 导出图片
- 人物情感倾向分析
- 多语言支持
