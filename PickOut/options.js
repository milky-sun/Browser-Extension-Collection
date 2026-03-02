document.addEventListener('DOMContentLoaded', () => {
    // 获取 DOM 元素引用
    const saveDirectoryInput = document.getElementById('saveDirectory');
    
    const minFileSizeKbInput = document.getElementById('minFileSizeKb');
    const maxFileSizeKbInput = document.getElementById('maxFileSizeKb');
    
    const minWidthPxInput = document.getElementById('minWidthPx');
    const maxWidthPxInput = document.getElementById('maxWidthPx');
    const minHeightPxInput = document.getElementById('minHeightPx');
    const maxHeightPxInput = document.getElementById('maxHeightPx');
    
    const namePrefixInput = document.getElementById('namePrefix');
    const nameSuffixInput = document.getElementById('nameSuffix');
    
    const fileTypeCheckboxes = document.querySelectorAll('#fileTypeGroup input[type="checkbox"]');
    
    const logArea = document.getElementById('logArea');
    const saveSettingsBtn = document.getElementById('saveSettingsBtn');
    const saveStatusSpan = document.getElementById('saveStatus');
    const copyLogBtn = document.getElementById('copyLogBtn');
    const clearLogBtn = document.getElementById('clearLogBtn');

    // 1. 页面加载时恢复保存的设置
    chrome.storage.local.get(null, (result) => {
        if (result.saveDirectory !== undefined) saveDirectoryInput.value = result.saveDirectory;
        
        if (result.minFileSizeKb !== undefined) minFileSizeKbInput.value = result.minFileSizeKb;
        if (result.maxFileSizeKb !== undefined) maxFileSizeKbInput.value = result.maxFileSizeKb;
        
        if (result.minWidthPx !== undefined) minWidthPxInput.value = result.minWidthPx;
        if (result.maxWidthPx !== undefined) maxWidthPxInput.value = result.maxWidthPx;
        if (result.minHeightPx !== undefined) minHeightPxInput.value = result.minHeightPx;
        if (result.maxHeightPx !== undefined) maxHeightPxInput.value = result.maxHeightPx;
        
        if (result.namePrefix !== undefined) namePrefixInput.value = result.namePrefix;
        if (result.nameSuffix !== undefined) nameSuffixInput.value = result.nameSuffix;
        
        if (result.allowedTypes) {
            fileTypeCheckboxes.forEach(checkbox => {
                checkbox.checked = result.allowedTypes.includes(checkbox.value);
            });
        }

        renderLogs(result.logs || []);
    });

    // 2. 监听保存按钮事件
    saveSettingsBtn.addEventListener('click', () => {
        // 收集所有允许的扩展名
        const allowedTypes = [];
        fileTypeCheckboxes.forEach(checkbox => {
            if (checkbox.checked) {
                allowedTypes.push(checkbox.value);
            }
        });

        // 构造配置对象 (清洗异常输入)
        const settingsToSave = {
            saveDirectory: saveDirectoryInput.value.trim().replace(/\\/g, '/').replace(/^\/+/, ''), // 清除不合法的开头斜杠
            minFileSizeKb: Number(minFileSizeKbInput.value) || 0,
            maxFileSizeKb: Number(maxFileSizeKbInput.value) || 0,
            minWidthPx: Number(minWidthPxInput.value) || 0,
            maxWidthPx: Number(maxWidthPxInput.value) || 0,
            minHeightPx: Number(minHeightPxInput.value) || 0,
            maxHeightPx: Number(maxHeightPxInput.value) || 0,
            namePrefix: namePrefixInput.value.trim(),
            nameSuffix: nameSuffixInput.value.trim(),
            allowedTypes: allowedTypes
        };

        // 保存到本地存储
        chrome.storage.local.set(settingsToSave, () => {
            // 显示保存成功的提示
            saveStatusSpan.classList.add('visible');
            setTimeout(() => {
                saveStatusSpan.classList.remove('visible');
            }, 2000);
        });
    });

    // 3. 渲染日志到文本区域
    function renderLogs(logsArray) {
        if (logsArray.length === 0) {
            logArea.value = "目前没有日志。";
        } else {
            logArea.value = logsArray.join('\n');
        }
    }

    // 实时监听日志变更（以防在打开设置页时后台写入了新日志）
    chrome.storage.onChanged.addListener((changes, namespace) => {
        if (namespace === 'local' && changes.logs) {
            renderLogs(changes.logs.newValue || []);
        }
    });

    // 4. 复制日志功能
    copyLogBtn.addEventListener('click', () => {
        logArea.select();
        try {
            document.execCommand('copy');
            const originalText = copyLogBtn.textContent;
            copyLogBtn.textContent = "Copied!";
            setTimeout(() => {
                copyLogBtn.textContent = originalText;
            }, 1500);
        } catch (error) {
            console.error("复制失败", error);
        }
        // 清除选择状态
        window.getSelection().removeAllRanges();
    });

    // 5. 清空日志功能
    clearLogBtn.addEventListener('click', () => {
        if (confirm("确定要清空所有日志吗？")) {
            chrome.storage.local.set({ logs: [] }, () => {
                renderLogs([]);
            });
        }
    });
});
