# 教师分班工具

用于根据学生的学号、姓名、性别、已有学科成绩和备注，自动生成均衡分班结果，并导出 Excel 文件。语文、数学、英语按 Excel 中实际存在的科目动态处理，不要求三科同时存在。

## 环境要求

- Node.js 22 或更高版本
- npm
- 浏览器（Chrome、Edge 或 Safari）

项目不需要 Docker、Podman、数据库或本地开发环境以外的额外服务。

## 安装依赖

在项目根目录执行：

```bash
npm ci
```

## 本地开发

```bash
npm run dev
```

开发模式会同时启动前端和后端：

- 网页地址：<http://127.0.0.1:5173>
- 后端健康检查：<http://127.0.0.1:3100/api/health>

前端的 `/api` 请求会自动代理到本地后端 3100 端口。

## 测试与构建

```bash
npm test       # 执行自动化测试
npm run lint   # TypeScript 类型检查
npm run build  # 构建前端和生产服务端文件
```

## 生产运行

直接运行构建后的服务：

```bash
npm run build
npm start
```

服务默认监听 `127.0.0.1:3100`。部署到 VPS 时使用 PM2：

```bash
npm run start:prod
npx pm2 save
```

PM2 生产服务监听 `0.0.0.0:3100`，教师通过以下地址访问：

```text
http://VPS公网IP:3100/
```

完整的 VPS 部署、更新、回滚和运维说明见 [`docs/VPS部署说明.md`](docs/VPS部署说明.md)。

## 使用流程

1. 导入符合模板格式的 `.xlsx` 或 `.xls` 文件。
2. 设置班级数量、科目、特殊学生分配及同班/排斥关系。
3. 执行分班并查看各班指标和未满足项。
4. 导出包含全部名单、分班统计和分班名单的 Excel 文件。
