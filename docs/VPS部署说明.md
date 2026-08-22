# 教师分班工具 VPS 部署说明

## 运行方式

项目采用 Node.js + PM2 单进程部署，不使用 Docker、Podman、Nginx、域名或 HTTPS。Fastify 在生产模式下同时提供 `dist/` 前端静态文件和 `/api` 接口，教师通过 VPS 公网 IP 访问：

```text
http://VPS公网IP:3100/
```

PM2 负责后台运行、异常自动重启和日志管理。

## 首次部署

VPS 需要已安装 Node.js 22、npm 和可用的公网 TCP 3100 端口。将项目复制到 VPS 后执行：

```bash
npm ci
npm run build
npx pm2 start ecosystem.config.cjs --env production
npx pm2 save
npx pm2 startup
```

执行 `pm2 startup` 后，按终端提示复制并执行生成的 systemd 命令。然后检查：

```bash
npx pm2 status
npx pm2 logs teacher-classing-tool --lines 100
curl http://127.0.0.1:3100/api/health
```

本地健康接口返回 `{"status":"ok"}` 后，在浏览器打开 `http://VPS公网IP:3100/`。

## 更新与回滚

```bash
npx pm2 stop teacher-classing-tool
npm ci
npm run build
npx pm2 startOrReload ecosystem.config.cjs --env production
npx pm2 save
```

更新前保留当前代码版本。若新版本异常，切换回上一版本后重新执行 `npm ci`、`npm run build` 和 `pm2 startOrReload`。本项目第一版不使用数据库，不需要数据迁移。

## 运维检查

- `npx pm2 status` 中 `teacher-classing-tool` 为 `online`；
- `curl http://127.0.0.1:3100/api/health` 返回 200；
- 公网访问 `http://VPS公网IP:3100/` 可以打开首页；
- 可以完成 Excel 导入、分班和导出；
- 防火墙仅需放行 TCP 3100；
- 日志位于 `logs/teacher-classing-*.log`，使用 `npx pm2 flush` 清理旧日志。
