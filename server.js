#!/usr/bin/env node
import { createMurmurServer } from './src/http-server.js';
import { getLLMConfig, publicLLMStatus } from './src/llm.js';

const port = Number(process.env.PORT || 3789);
const host = process.env.HOST || '127.0.0.1';
const server = createMurmurServer();

server.listen(port, host, () => {
  const llm = publicLLMStatus(getLLMConfig());
  console.log('');
  console.log('  ≈ MurmurBay · 呢喃湾');
  console.log(`  → http://${host}:${port}`);
  console.log(`  LLM 配音：${llm.available ? `已接通（${llm.model}）` : '未配置，使用本地引擎'}`);
  if (!llm.available) {
    console.log('  需要时设置 MURMURBAY_LLM_API_KEY / MURMURBAY_LLM_MODEL 后重启。');
  }
  console.log('');
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
