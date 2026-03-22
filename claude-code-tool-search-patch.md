# Claude Code Tool Search 补丁记录

## 问题背景

Claude Code v2.1.74 对 **Tool Search** 功能增加了域名白名单限制。只有当 `ANTHROPIC_BASE_URL` 为 `api.anthropic.com` 时才会启用该功能，使用第三方中转地址（如 `anyrouter.top`）的用户会被静默禁用，没有任何提示。

### Tool Search 是什么？

Tool Search 让工具定义按需加载，而不是每次对话都把所有工具塞进上下文。

直接收益：
- **减少 token 占用** — 典型多 MCP 场景（GitHub、Slack、Sentry 等）工具定义可占约 55K tokens，Tool Search 可减少 85% 以上
- **模型表现更好** — 上下文更干净，注意力不被大量工具定义稀释
- **对话轮次更多** — 同样的上下文窗口可以支撑更多轮对话

## 问题分析

### 域名检查函数

Claude Code 内部的 `ux()` 函数控制 Tool Search 是否启用：

```javascript
// cli.js 中的混淆代码（已格式化）
function ux() {
  let A = process.env.ANTHROPIC_BASE_URL;
  if (!A) return true;            // 未设置 BASE_URL 时默认启用
  try {
    let q = new URL(A).host;
    return ["api.anthropic.com"].includes(q);  // ← 白名单只有官方域名
  } catch {
    return false;                 // 异常时也返回 false
  }
}
```

使用中转地址 → 不在白名单 → 返回 `false` → Tool Search 被禁用。

## 处理过程

### 第一次尝试：替换域名（失败）

**思路**：把白名单中的 `api.anthropic.com` 替换为 `anyrouter.top`

```bash
sed -i 's/"api.anthropic.com"/"anyrouter.top"/g' cli.js
```

**结果**：Claude Code 启动后所有请求返回 `API Error: 400 status code (no body)`

**原因分析**：
- 替换后字符串长度不同（`api.anthropic.com` 17字符 vs `anyrouter.top` 13字符）
- 对于 npm 版本（文本文件）长度变化不影响执行，但功能依然异常
- curl 测试确认代理返回 `{"error":{"type":"new_api_error","message":"invalid claude code request"}}`
- 初步判断是代理不支持 tool-search beta，但实际原因可能是 curl 测试请求格式不完整

**回滚**：将域名改回 `api.anthropic.com`，恢复正常使用

### 第二次尝试：等长补丁（成功）

**思路**：不替换域名，而是直接让函数返回 `true`，跳过域名检查

**关键约束**：替换必须等长（55字节），避免破坏文件结构（bun 二进制版本严格要求等长，npm 版本虽不强制但保持一致更安全）

```
原始 (55字节): return["api.anthropic.com"].includes(q)}catch{return!1}
替换 (55字节): return!0/*                           */}catch{return!0}
```

解释：
- `return!0` 即 `return true`，始终启用 Tool Search
- `/* ... */` 是 JS 注释，用于填充凑齐长度
- `catch` 分支也改为 `return!0`，异常时同样返回 true

## 操作步骤

### 环境信息

| 项目 | 值 |
|------|-----|
| 系统 | Windows + WSL2 (Ubuntu) |
| IDE | VSCode Remote WSL |
| Node | v20.20.0 |
| npm | 10.8.2 |
| Claude Code | v2.1.74 (npm 全局安装) |
| API 代理 | anyrouter.top |
| cli.js 路径 | `/usr/lib/node_modules/@anthropic-ai/claude-code/cli.js` |

### 步骤 1：安装 npm 版本

原先安装的是 bun 编译的独立二进制（`/home/xie/.local/bin/claude`，ELF 格式）。虽然等长补丁理论上对 bun 二进制也能用，但 npm 版本更易操作和验证。

```bash
# 备份旧版本
cp /home/xie/.local/bin/claude /home/xie/.local/bin/claude.bak

# 删除旧版本（避免 PATH 优先级问题，.local/bin 优先于 /usr/bin）
rm /home/xie/.local/bin/claude

# npm 全局安装
sudo npm install -g @anthropic-ai/claude-code

# 验证安装（应显示符号链接，而非 ELF binary）
file $(which claude)
# 输出: /usr/bin/claude: symbolic link to ../lib/node_modules/@anthropic-ai/claude-code/cli.js
```

### 步骤 2：备份 cli.js

```bash
sudo cp /usr/lib/node_modules/@anthropic-ai/claude-code/cli.js \
        /usr/lib/node_modules/@anthropic-ai/claude-code/cli.js.bak
```

### 步骤 3：执行等长补丁

```bash
sudo sed -i 's/return\["api.anthropic.com"\]\.includes(q)}catch{return!1}/return!0\/*                           *\/}catch{return!0}/' \
  /usr/lib/node_modules/@anthropic-ai/claude-code/cli.js
```

### 步骤 4：验证补丁

```bash
# 确认 ux() 函数已修改
grep -oP 'function ux\(\)\{.{0,200}' /usr/lib/node_modules/@anthropic-ai/claude-code/cli.js
```

预期输出：
```
function ux(){let A=process.env.ANTHROPIC_BASE_URL;if(!A)return!0;try{let q=new URL(A).host;return!0/*                           */}catch{return!0}}
```

### 步骤 5：重启 Claude Code 验证

重启后确认：
- Tool Search 生效（AI 会按需加载工具而非一次性全部加载）
- Web Search 正常工作
- Skills 正常列出
- 对话功能正常

## 结果

补丁成功，Tool Search 功能正常启用。代理 `anyrouter.top` 支持 tool-search beta 请求。

## 注意事项

1. **每次升级 Claude Code 需要重新执行补丁**（步骤 2-4）
2. 补丁中的变量名 `q` 可能在未来版本中变化，需要先用 `grep` 确认实际代码再替换
3. 如果未来版本改变了检查逻辑（不再是简单的 `includes` 检查），补丁方式可能需要调整
4. 建议写成脚本自动化，升级后一键执行

## 一键补丁脚本

```bash
#!/usr/bin/env bash
set -euo pipefail

CLI_JS="/usr/lib/node_modules/@anthropic-ai/claude-code/cli.js"

if [[ ! -f "$CLI_JS" ]]; then
  echo "错误: 未找到 cli.js，请确认 Claude Code 已通过 npm 全局安装" >&2
  exit 1
fi

# 检测实际变量名（可能是 q、A 等）
original=$(grep -oP 'return\["api\.anthropic\.com"\]\.includes\(\w\)\}catch\{return!1\}' "$CLI_JS" || true)

if [[ -z "$original" ]]; then
  # 检查是否已经补丁过
  if grep -q 'return!0/\*' "$CLI_JS"; then
    echo "已经补丁过了，无需重复操作"
    exit 0
  fi
  echo "错误: 未找到目标字符串，Claude Code 版本可能已更新检查逻辑" >&2
  exit 1
fi

echo "找到目标: $original"
echo "原始长度: ${#original}"

# 构造等长替换（55字节）
replace='return!0/*                           */}catch{return!0}'
echo "替换内容: $replace"
echo "替换长度: ${#replace}"

if [[ ${#original} -ne ${#replace} ]]; then
  echo "错误: 长度不匹配，需要手动调整填充" >&2
  exit 1
fi

# 备份
sudo cp "$CLI_JS" "${CLI_JS}.bak"

# 执行替换
sudo sed -i "s|${original}|${replace}|" "$CLI_JS"

# 验证
if grep -q 'return!0/\*' "$CLI_JS"; then
  echo "补丁成功！请重启 Claude Code"
else
  echo "补丁失败，正在恢复备份..."
  sudo cp "${CLI_JS}.bak" "$CLI_JS"
  exit 1
fi
```

保存为 `patch-tool-search.sh`，升级后执行 `bash patch-tool-search.sh` 即可。
