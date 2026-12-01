FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y 
    ffmpeg 
    python3 
    python3-pip 
    git 
    curl 
    wget 
    ca-certificates 
    && rm -rf /var/lib/apt/lists/*

RUN wget -q https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp 
    -O /usr/local/bin/yt-dlp 
    && chmod a+rx /usr/local/bin/yt-dlp

WORKDIR /app

COPY package*.json ./

RUN if [ -f package-lock.json ]; then 
    npm ci --omit=dev; 
    else 
    npm install --omit=dev; 
    fi

COPY . .

ENV NODE_ENV=production
ENV PORT=10000

CMD ["npm", "start"]
