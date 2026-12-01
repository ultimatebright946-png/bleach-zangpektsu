FROM node:22-slim
# Native dependencies for Baileys, audio/video conversion and YouTube extraction.
RUN apt-get update && apt-get install -y --no-install-recommends git ffmpeg python3 curl ca-certificates unzip && \
    curl -fsSL https://deno.land/install.sh | sh && \
    install -m 0755 /root/.deno/bin/deno /usr/local/bin/deno && \
    curl -fL --retry 3 https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp && \
    chmod 0755 /usr/local/bin/yt-dlp && \
    rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY . .
# Fail at build time if any required music/media executable is missing.
RUN node --version && ffmpeg -version >/dev/null && yt-dlp --version && deno --version
# Clean stale flat-upload folders from previous deployment layouts.
RUN if [ -f lib_db.js ]; then rm -rf lib commands web; fi
ENV NODE_ENV=production
ENV PATH="/root/.deno/bin:${PATH}"
CMD ["node", "index.js"]
