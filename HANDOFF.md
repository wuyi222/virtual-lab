# HANDOFF（跨会话交接）

- 项目根：`D:\tools\feiyu\work\virtual-lab\`
- 运行：`.tools\node-v22.11.0-win-x64\node.exe server.js`（端口 8080）
- 前端：`src\`（main.js 场景/控制，lab.js 实验台，assistant.js 助教，experiments.json 内容）
- 后端：`server.js`（/api/chat → DeepSeek，工具：get_current_experiment/get_experiment_content/get_progress/record_progress）
- API Key：`virtual-lab\.env`（DEEPSEEK_API_KEY=...，勿提交）
- 审查：只写 `review\review.md`，勿改 src/experiments/docs
- WorkBuddy 草稿：只写 `workbuddy-drafts\`
