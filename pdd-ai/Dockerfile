# =============================================================================
#  Dockerfile —— 把「拼多多 · AI 导购客服」打包成容器镜像
#  用途：Zeabur / Railway / Fly.io / 任意支持 Docker 的平台都能一键部署
#  作者：高薪和  学号：24001010223
#  说明：镜像内同时包含前端静态页与 Express 后端，一个地址即可访问完整应用。
# =============================================================================
FROM node:20-alpine

WORKDIR /app

# 先装依赖，利用镜像层缓存加速后续构建
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund

# 再拷业务代码（.dockerignore 已排除 node_modules / shots / .env 等）
COPY . .

# 运行期通过平台注入 LLM_API_KEY、LLM_MOCK 等环境变量，镜像里不放密钥
ENV NODE_ENV=production
ENV PORT=8325

EXPOSE 8325

# 健康检查：容器内自检 /api/health
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8325/api/health >/dev/null 2>&1 || exit 1

CMD ["node", "backend/server.js"]
