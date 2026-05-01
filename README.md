# 人物图谱 - 电子书人物关系分析工具

上传一本电子书（EPUB/TXT），AI 自动逐章分析人物和关系，生成交互式人物关系图谱。

## 功能

- **上传解析**：支持 EPUB 和 TXT 格式，自动识别章节结构
- **AI 分析**：调用 AI 模型逐章提取人物、关系、章节摘要
- **力导向图**：D3.js 可视化人物关系网络，节点大小反映角色重要性，支持全屏查看
- **时间轴控制**：拖动滑块查看不同章节范围的人物关系，不会剧透
- **人物详情**：点击人物查看出场章节、关联人物、关系变化
- **示例展示**：首页展示红楼梦人物关系图谱示例

## 技术栈

- **后端**: Node.js + Express + TypeScript + Prisma ORM
- **数据库**: SQLite（开发）/ PostgreSQL（生产）
- **前端**: React + TypeScript + Vite + Tailwind CSS + D3.js + Framer Motion
- **图标**: Phosphor Icons（无 emoji）
- **字体**: Outfit（Google Fonts）
- **配色**: Teal/Cyan 强调色，Slate 中性色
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

### 2. 配置环境变量

创建 `server/.env` 文件：

```env
# AI 服务配置
OPENAI_API_KEY=your-api-key
OPENAI_BASE_URL=https://your-api-endpoint/v1
OPENAI_MODEL=your-model-name
PORT=7301

# 数据库配置（SQLite 开发环境）
DATABASE_URL="file:./prisma/data/book-graph.db"

# 生产环境使用 PostgreSQL
# DATABASE_URL="postgresql://user:password@localhost:5432/bookgraph"
```

### 3. 初始化数据库

```bash
cd server
npx prisma migrate dev
```

### 4. 运行

```bash
# 启动后端（终端 1）
cd server
npm run dev

# 启动前端开发服务器（终端 2）
cd client
npm run dev
```

- 前端: http://localhost:7300
- 后端 API: http://localhost:7301

### 5. 使用

1. 打开 http://localhost:7300
2. 查看首页红楼梦示例图谱
3. 上传 EPUB 或 TXT 文件
4. 等待 AI 逐章分析（大文件需要一些时间）
5. 拖动时间轴查看不同章节的人物关系
6. 点击人物节点查看详情
7. 点击全屏按钮放大查看图谱

## 项目结构

```
book-graph/
├── server/                 # 后端 Express 服务
│   ├── prisma/             # Prisma ORM 配置
│   │   ├── schema.prisma   # 数据库模型定义
│   │   ├── migrations/     # 数据库迁移文件
│   │   └── data/           # SQLite 数据库文件
│   ├── src/
│   │   ├── index.ts        # 入口，启动服务器
│   │   ├── types.ts        # TypeScript 类型定义
│   │   ├── parser.ts       # EPUB/TXT 文件解析
│   │   ├── analyzer.ts     # AI 分析模块
│   │   ├── routes.ts       # API 路由
│   │   └── db/             # 数据库访问层
│   │       ├── index.ts    # Prisma client 初始化
│   │       └── repository.ts # 数据访问封装
│   └── package.json
├── client/                 # 前端 React 应用
│   ├── src/
│   │   ├── App.tsx         # 主应用组件
│   │   ├── components/     # UI 组件
│   │   │   ├── Header.tsx           # 头部导航
│   │   │   ├── FileUpload.tsx       # 文件上传
│   │   │   ├── GraphVisualization.tsx     # 图谱可视化
│   │   │   ├── DemoGraphVisualization.tsx # 示例图谱
│   │   │   ├── TimelineSlider.tsx   # 时间轴滑块
│   │   │   ├── CharacterList.tsx    # 人物列表
│   │   │   ├── CharacterDetail.tsx  # 人物详情弹窗
│   │   ├── hooks/          # React Hooks
│   │   │   └── useApi.ts   # API 客户端
│   │   └── types/          # 类型定义
│   ├── tailwind.config.js  # Tailwind 配置（自定义 accent 色）
│   └── package.json
├── uploads/                # 上传文件临时目录（gitignored）
├── PLAN.md                 # 产品设计文档
├── CLAUDE.md               # Claude Code 开发指南
└── README.md
```

## 数据库表结构

| 表名 | 说明 |
|------|------|
| books | 书籍主表 |
| chapters | 章节分析结果 |
| characters | 人物主表 |
| character_aliases | 别名历史（记录首次出现章节） |
| character_descriptions | 简介历史（随章节更新） |
| character_appearances | 出场记录 |
| chapter_characters | 章节人物关联 |
| chapter_relations | 章节级关系 |
| book_relations | 全局关系（合并视图） |
| analysis_tasks | 分析任务状态（完成后删除） |

## API 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/upload` | 上传并分析电子书 |
| GET | `/api/tasks` | 获取活跃分析任务列表（不含已完成） |
| GET | `/api/tasks/:id` | 获取单个任务状态 |
| GET | `/api/books` | 获取已分析书籍列表（含人物/关系数量） |
| GET | `/api/books/:id` | 获取书籍详细信息 |
| GET | `/api/books/:id/graph?chapter=N` | 获取截至第 N 章的图谱数据 |
| GET | `/api/books/:id/characters/:name?chapter=N` | 获取人物详情（按章节过滤） |
| DELETE | `/api/books/:id` | 删除书籍数据 |

## 前端设计规范

- **字体**: Outfit，不使用 Inter
- **配色**: Teal/Cyan 强调色，避免 AI Purple/Blue
- **图标**: Phosphor Icons，不使用 emoji
- **布局**: 非对称布局，避免居中三卡片
- **动效**: Framer Motion 弹簧物理动画
- **玻璃态**: 模糊背景 + 内发光边框

## 切换到 PostgreSQL

1. 修改 `server/.env`：
   ```env
   DATABASE_URL="postgresql://user:password@localhost:5432/bookgraph"
   ```

2. 安装 PostgreSQL adapter：
   ```bash
   npm install @prisma/adapter-pg pg
   ```

3. 更新 `server/src/db/index.ts`：
   ```typescript
   import { PrismaPg } from '@prisma/adapter-pg';
   import { Pool } from 'pg';
   
   const pool = new Pool({ connectionString: process.env.DATABASE_URL });
   const adapter = new PrismaPg(pool);
   export const prisma = new PrismaClient({ adapter });
   ```

4. 运行迁移：
   ```bash
   npx prisma migrate dev
   ```

## 性能优化备选方案

**权重计算预计算**（暂缓实施）

当前权重计算是实时进行的，每次 API 请求遍历章节计算权重。100章响应约 26ms，3000章预估 100-200ms，目前可接受。

如果以后响应变慢，可以创建 `character_weight` 表预计算每章的人物权重：

| 字段 | 类型 |
|------|------|
| character_id | VARCHAR |
| chapter | INT |
| weight | INT |

存储估算：3000章约 45,000 条记录（只存活跃人物权重）

## 待开发

- PDF 支持
- 增量分析（续传分析新章节）
- 关系演化时间线
- 导出图片
- 人物情感倾向分析
- 多语言支持