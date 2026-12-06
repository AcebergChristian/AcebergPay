# 潮汐名片 · TIDECARD

职场社交名片宇宙 —— 一片由上万张名片瓦片组成的 3D 黑色波浪空间。
名片按行业聚成 8 片星群区域（主标签 + 子标签），人与人之间可以建立关联，
关联在空间中以起伏的弧线连线呈现；悬停一张名片，它的社交网络会被点亮。

## 一键启动

```bash
docker compose up --build
```

打开 http://localhost:8080

- 演示账号：`13800000000` / `demo123456`（登录弹窗里有一键填充）
- 首次启动自动 seed：97 张公开名片 + 约 150 条关联 + 8 个行业区域
- 头像等素材全部使用线上 URL（dicebear SVG），不落地任何图片文件

## 玩法

- 进入即 3D 名片波浪空间；未登录时点击任意处弹出 90% 半透明登录 / 注册窗（手机号 + 密码）
- 拖拽旋转视角、滚轮推拉；悬停名片瓦片高亮并点亮其关联连线；点击打开完整名片
- 名片弹窗：社交链接（GitHub / LinkedIn / 微信 / 主页 / 邮箱…）+ 关联星群（可跳转、可建立新关联）
- 点击区域浮标聚焦该行业星群
- 右上角个人 icon → 黑洞吸入转场 → 个人中心：编辑名片、挂社交链接、管理关联、公开 / 私藏切换

## 数据库连接

MySQL 8 已映射到宿主机 **127.0.0.1:3306**：

| 项 | 值 |
| --- | --- |
| Host / Port | `127.0.0.1` / `3306`（容器内服务名 `mysql`） |
| Database | `tidal` |
| 业务账号 | `tidal` / `tidal_pass` |
| root 账号 | `root` / `tidal_root` |
| 字符集 | utf8mb4 / utf8mb4_unicode_ci |

```bash
mysql -h 127.0.0.1 -P 3306 -u tidal -ptidal_pass tidal
# 或 docker exec -it tidal-mysql mysql -utidal -ptidal_pass tidal
```

表：`users`（账号+名片+source 来源标记）/ `tags` / `links` / `connections`。
**所有名片数据都在数据库表里**，启动时自动 seed：

- `source='github'`：从 GitHub 公开 API 拉取的**真实用户**（姓名/头像/bio/公司/主页链接，未认证限流内 55 个）
- `source='hackernews'`：GitHub 不可达时回退到 **Hacker News 官方 API 的真实用户**（handle/karma/about/主页链接）
- `source='demo'`：仿真名片补足至 **1600 张唯一名片**（姓名/色相/内容互不重复，与空间瓦片一一对应；1/8 挂 dicebear 线上头像，其余首字色块头像）
- 演示登录账号：`13800000000 / demo123456`

重置数据：`docker compose down -v && docker compose up -d --build`

## 技术栈

| 层 | 选型 |
| --- | --- |
| 前端 | React 18 + Vite + Tailwind CSS + three.js（InstancedMesh + 自定义 shader）+ lucide-react |
| 后端 | Node 20 + Express + mysql2 + JWT + bcryptjs |
| 数据库 | MySQL 8（4 张表） |
| 编排 | docker compose（mysql / backend / frontend-nginx） |

## 数据表（4 张）

- `users` —— 账号 + 名片本体（姓名 / 职位 / 公司 / 简介 / 头像URL / 主标签 / 子标签JSON / 公开性）
- `tags` —— 区域主标签 + 子标签（parent_id 自关联）
- `links` —— 名片挂的社交链接（kind / label / url）
- `connections` —— 人与人的关联（from / to / 关系备注，唯一pair）

## 目录

```
mysql/init.sql        建表
backend/src/          API + 启动自动 seed
frontend/src/three/   3D 波浪空间（名片图集 + 星群连线）
frontend/src/pages/   空间页 / 个人中心
frontend/src/components/  登录弹窗 / 名片弹窗 / 顶栏
```

## 本地开发（不走 docker）

```bash
# 起一个 mysql 并执行 mysql/init.sql，然后：
cd backend && npm install && DB_HOST=127.0.0.1 npm run dev
cd frontend && npm install && npm run dev   # http://localhost:5173
```

## 换素材 / 换头像

名片头像字段就是普通 URL：个人中心可直接粘贴任意线上头像地址，
或点随机按钮换一个 dicebear 线上头像；seed 数据在 `backend/src/seed.js`。