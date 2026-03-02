// 全局配置和状态变量
let isCollecting = false;
let currentSequenceNumber = 1;
let extensionSettings = {};

// 初始化或加载配置
chrome.runtime.onInstalled.addListener(() => {
    const defaultSettings = {
        saveDirectory: "PickOut",
        minFileSizeKb: 0,
        maxFileSizeKb: 10240, // 默认最大 10MB
        minWidthPx: 0,
        maxWidthPx: 10000,
        minHeightPx: 0,
        maxHeightPx: 10000,
        namePrefix: "",
        nameSuffix: "",
        allowedTypes: ["jpg", "jpeg", "png", "gif", "webp", "svg"],
        logs: []
    };
    
    chrome.storage.local.get(null, (result) => {
        if (Object.keys(result).length === 0) {
            chrome.storage.local.set(defaultSettings);
            extensionSettings = defaultSettings;
        } else {
            extensionSettings = result;
        }
    });
});

// 监听配置变更，实时更新内存中的设置
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local') {
        for (let key in changes) {
            extensionSettings[key] = changes[key].newValue;
            if (key === 'isCollecting') {
                isCollecting = changes[key].newValue;
                // 当开启收集时，重置序列号（根据需求可调整，此处每次开启重新从1计数）
                if (isCollecting) {
                    currentSequenceNumber = 1;
                    writeLog("系统提示", "已开始收集图片。");
                } else {
                    writeLog("系统提示", "已停止收集图片。");
                }
            }
        }
    }
});

// 在启动时读取当前状态
chrome.storage.local.get(null, (result) => {
    if (result) {
        extensionSettings = result;
        isCollecting = result.isCollecting || false;
    }
});

// 记录日志的辅助函数
function writeLog(type, message) {
    const timestamp = new Date().toLocaleString();
    const logEntry = `[${timestamp}] [${type}] ${message}`;
    
    chrome.storage.local.get(['logs'], (result) => {
        let logs = result.logs || [];
        logs.unshift(logEntry);
        // 仅保留最近的 200 条日志以防止存储溢出
        if (logs.length > 200) {
            logs = logs.slice(0, 200);
        }
        chrome.storage.local.set({ logs: logs });
    });
    console.log(logEntry);
}

// 提取文件扩展名
function getFileExtension(urlPath, contentType) {
    let extension = "";
    const urlParts = urlPath.split('.');
    if (urlParts.length > 1) {
        extension = urlParts.pop().toLowerCase();
    }
    
    // 如果 URL 中没有明确的后缀，尝试从 Content-Type 中推断
    if (!extension || extension.length > 4) {
        if (contentType) {
            const mimeParts = contentType.split('/');
            if (mimeParts.length === 2 && mimeParts[0] === 'image') {
                extension = mimeParts[1];
            }
        }
    }
    
    // 统一 jpeg 为 jpg
    if (extension === 'jpeg') {
        extension = 'jpg';
    }
    return extension;
}

// 获取不包含后缀的文件名
function getFileNameWithoutExtension(urlPath) {
    let fileName = urlPath.substring(urlPath.lastIndexOf('/') + 1);
    const lastDotIndex = fileName.lastIndexOf('.');
    if (lastDotIndex > 0) {
        fileName = fileName.substring(0, lastDotIndex);
    }
    // 处理可能带有 URL 参数的情况 (例如 ?v=123)
    const questionMarkIndex = fileName.indexOf('?');
    if (questionMarkIndex > -1) {
        fileName = fileName.substring(0, questionMarkIndex);
    }
    return fileName;
}

// 核心网络请求监听器
chrome.webRequest.onCompleted.addListener(
    async (details) => {
        if (!isCollecting) return;

        // 防御性编程：防止死循环的核心逻辑
        // 忽略所有由扩展程序 Service Worker 自身发起的请求（如 fetch 图片尺寸或触发下载的请求）
        if (details.tabId === -1) {
            return;
        }

        // 进一步防御：根据 initiator 过滤，防止部分浏览器环境下 tabId 表现不一致
        const extensionOrigin = `chrome-extension://${chrome.runtime.id}`;
        const edgeExtensionOrigin = `extension://${chrome.runtime.id}`; // 兼容部分 Edge 环境
        if (details.initiator === extensionOrigin || details.initiator === edgeExtensionOrigin) {
            return;
        }

        // 验证 HTTP 状态码是否成功
        if (details.statusCode < 200 || details.statusCode >= 300) return;

        let contentType = "";
        let contentLength = 0;

        // 从响应头中提取信息
        if (details.responseHeaders) {
            for (let header of details.responseHeaders) {
                const headerName = header.name.toLowerCase();
                if (headerName === 'content-type') {
                    contentType = header.value.toLowerCase();
                } else if (headerName === 'content-length') {
                    contentLength = parseInt(header.value, 10);
                }
            }
        }

        // 仅处理图片类型
        if (!contentType.startsWith('image/')) return;

        try {
            const urlObject = new URL(details.url);
            const urlPath = urlObject.pathname;
            
            // 1. 文件类型过滤 (File Type Filter)
            const extension = getFileExtension(urlPath, contentType);
            const allowedTypes = extensionSettings.allowedTypes || [];
            if (allowedTypes.length > 0 && !allowedTypes.includes(extension)) {
                return; // 不在允许的文件类型内
            }

            // 2. 文件大小过滤 (File Size Filter)
            const fileSizeKb = contentLength / 1024;
            const minKb = Number(extensionSettings.minFileSizeKb) || 0;
            const maxKb = Number(extensionSettings.maxFileSizeKb) || Infinity;
            if (fileSizeKb < minKb || fileSizeKb > maxKb) {
                return; // 大小不符合条件
            }

            // 3. 文件名过滤 (Name Filtering)
            const originalFileName = getFileNameWithoutExtension(urlPath);
            const prefix = extensionSettings.namePrefix || "";
            const suffix = extensionSettings.nameSuffix || "";
            
            if (prefix && !originalFileName.startsWith(prefix)) {
                return;
            }
            if (suffix && !originalFileName.endsWith(suffix)) {
                return;
            }

            // 4. 图片尺寸过滤 (Picture Size Filter)
            // 需要获取真实图片数据来判断尺寸，使用 fetch 获取
            const response = await fetch(details.url);
            const blob = await response.blob();
            
            const imageBitmap = await createImageBitmap(blob);
            const imageWidth = imageBitmap.width;
            const imageHeight = imageBitmap.height;
            imageBitmap.close(); // 及时释放内存

            const minWidth = Number(extensionSettings.minWidthPx) || 0;
            const maxWidth = Number(extensionSettings.maxWidthPx) || Infinity;
            const minHeight = Number(extensionSettings.minHeightPx) || 0;
            const maxHeight = Number(extensionSettings.maxHeightPx) || Infinity;

            if (imageWidth < minWidth || imageWidth > maxWidth || 
                imageHeight < minHeight || imageHeight > maxHeight) {
                return; // 尺寸不符合条件
            }

            // 5. 满足所有条件，执行下载
            // 为了防止并发导致的序号冲突，提前在同步代码块中获取并增加序号
            const downloadSequence = currentSequenceNumber;
            currentSequenceNumber++;

            const formattedSequence = String(downloadSequence).padStart(3, '0');
            const saveDirectory = extensionSettings.saveDirectory ? `${extensionSettings.saveDirectory}/` : "";
            const finalFileName = `${saveDirectory}${formattedSequence}.${extension}`;

            chrome.downloads.download({
                url: details.url,
                filename: finalFileName,
                conflictAction: 'uniquify',
                saveAs: false
            }, (downloadId) => {
                if (chrome.runtime.lastError) {
                    writeLog("下载错误", `文件 ${finalFileName} 下载失败: ${chrome.runtime.lastError.message}`);
                } else {
                    writeLog("成功", `图片已保存: ${finalFileName} (原始大小: ${imageWidth}x${imageHeight}, ${fileSizeKb.toFixed(2)}KB)`);
                }
            });

        } catch (error) {
            writeLog("异常", `处理图片 ${details.url} 时发生异常: ${error.message}`);
        }
    },
    { urls: ["<all_urls>"] },
    ["responseHeaders"]
);
