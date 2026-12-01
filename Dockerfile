FROM node:22-bookworm-slim

WORKDIR /app

RUN apt-get update && apt-get install -y ffmpeg python3 python3-pip git curl wget ca-certificates && rm -rf /var/lib/apt/lists/*

RUN wget -q https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -O /usr/local/bin/yt-dlp && chmod a+rx /usr/local/bin/yt-dlp

# Copy the entire monorepo, including workspace package.json files
COPY . .

# Install root and workspace dependencies
RUN npm install --omit=dev

ENV NODE_ENV=production
ENV PORT=10000

CMD ["npm", "start"]
