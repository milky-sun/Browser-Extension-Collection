# **PickOut**

A lightweight, zero-dependency Chrome/Edge extension to sequentially download and filter web images.
一个轻量级的 Chrome / Edge 浏览器扩展，用于在网络层自动拦截、过滤并按顺序下载网页图片。

## **核心特性 (Features)**

与传统的基于 DOM 解析的图片抓取工具不同，PickOut 直接监听浏览器的底层网络请求（chrome.webRequest），因此它可以完全无视目标网站的懒加载（Lazy Loading）、Canvas 渲染或复杂的框架嵌套。

* **网络层拦截 (Network-Level Interception)**: 只要图片数据流经浏览器，即可被捕获。  
* **多维度过滤 (Multi-Filter System)**:  
  * **文件体积 (File Size)**: 限制 KB 范围，过滤掉极小的 Icon 或过大的原图。  
  * **像素尺寸 (Pixel Dimensions)**: 提取真实的长宽像素值进行精确筛选。  
  * **文件名 (Name Pattern)**: 支持基于原 URL 的前缀 (Prefix) 和后缀 (Suffix) 匹配。  
  * **文件类型 (MIME Type)**: 支持勾选 .jpg, .png, .webp, .svg, .gif。  
* **按序命名 (Sequential Naming)**: 自动将下载的图片重命名为 001.jpg, 002.png 格式，便于本地整理。  
* **死锁防御 (Deadlock Defense)**: 严格的 tabId 与 initiator 校验，避免扩展自身发起的网络请求触发无限下载循环。  
* **本地日志 (Local Logging)**: 记录所有拦截、过滤和报错日志，便于排查问题。

## **安装指南 (Installation)**

本项目无需任何包管理器（如 npm）或构建工具（如 Webpack）。

1. 克隆或下载本仓库，确保所有文件（manifest.json, background.js 等）位于同一个文件夹（如 PickOut）中。  
2. 打开你的 Chromium 内核浏览器（Chrome 或 Edge）。  
3. 在地址栏输入 chrome://extensions/ (Chrome) 或 edge://extensions/ (Edge) 并回车。  
4. 开启右上角的 **开发者模式 (Developer mode)**。  
5. 点击 **加载已解压的扩展程序 (Load unpacked)**，选择你的 PickOut 文件夹即可。

## **使用说明 (Usage)**

1. **配置规则**:  
   * 点击浏览器工具栏的 PickOut 扩展图标。  
   * 点击 **Setting** 进入配置页。  
   * 设置保存目录（Save Directory）、文件大小、像素限制以及允许的文件类型。  
   * 点击 **Save All Settings** 保存。  
2. **开启收集**:  
   * 在扩展弹窗中点击灰色的 **Start Collecting** 按钮（按钮变为绿色即代表已启动）。  
3. **自动下载**:  
   * 正常浏览目标网页。任何符合过滤规则的图片在加载时都会被自动下载到系统的默认下载路径中（支持指定子文件夹）。  
4. **停止收集**:  
   * 收集完成后，再次点击按钮使其变为 **Stop Collecting** 以释放后台监听资源。

## **技术细节 (Technical Details)**

* **关于像素尺寸过滤**: 在无 DOM 环境的 Service Worker 中，扩展使用 fetch(url) 配合 createImageBitmap(blob) 在内存中极速解析图片的真实像素尺寸（naturalWidth / naturalHeight），而无需将图片注入页面。  
* **权限说明**: 本扩展需要 webRequest 权限用于拦截请求，downloads 权限用于保存文件，以及 storage 权限用于保存用户配置和日志。

## **许可协议 (License)**

MIT License