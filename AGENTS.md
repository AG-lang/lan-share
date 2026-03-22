# Repository Notes

- 后端和前端都要保持模块化；新增功能时，优先在 `src/` 和 `public/js/` 下新建文件，不要继续把逻辑堆进单个大文件。
- 这里的大补丁容易失败；修改时优先拆成多个小补丁、逐个文件编辑，并在中间做小范围验证。
- 这个环境里 `rg` / `rs` 之类的搜索工具可能不可用或被策略拦截；优先使用 PowerShell 的 `Get-ChildItem` 和 `Select-String`。
- Windows PowerShell 里组合命令有时会被策略拦截；测试时尽量用更小、更窄的命令，必要时分步执行。
- 需要 SQLite 时，优先使用 Node 自带的 `node:sqlite`，避免引入额外的原生依赖。
- 做验证时，优先使用临时端口和临时数据目录，避免污染用户当前正在使用的共享数据。
- 修改 `public/` 下会被浏览器 / PWA 缓存的前端资源后，记得同步更新入口 HTML 里的资源版本号（如 `?v=`），避免新脚本被旧缓存覆盖。
- 如果改动涉及 `service-worker.js` 的缓存策略或需要强制淘汰旧静态资源，也要同步提升 `public/service-worker.js` 里的缓存版本常量。
