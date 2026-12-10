# =============================================================================
#  Dockerfile —— 把「拼多多 · AI 导购客服」打包成容器镜像
#  用途：Zeabur / Railway / Fly.io / 任意支持 Docker 的平台都能一键部署
#  作者：高薪和  学号：24001010223
#  说明：镜像内同时包含前端静态页与 Express 后端，一个地址即可访问完整应用。
# =============================================================================
FROM node:24-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY . .

ENV NODE_ENV=production

EXPOSE 8223

CMD ["node", "backend/server.js"]
