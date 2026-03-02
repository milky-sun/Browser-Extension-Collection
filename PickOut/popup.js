document.addEventListener('DOMContentLoaded', () => {
    const toggleButton = document.getElementById('toggleButton');
    const settingsButton = document.getElementById('settingsButton');

    // 页面加载时获取当前状态并更新 UI
    chrome.storage.local.get(['isCollecting'], (result) => {
        const isCollecting = result.isCollecting || false;
        updateButtonUI(isCollecting);
    });

    // 切换收集状态
    toggleButton.addEventListener('click', () => {
        chrome.storage.local.get(['isCollecting'], (result) => {
            const currentState = result.isCollecting || false;
            const newState = !currentState;
            
            // 更新存储，background.js 会监听到这个变化
            chrome.storage.local.set({ isCollecting: newState }, () => {
                updateButtonUI(newState);
            });
        });
    });

    // 打开设置页签
    settingsButton.addEventListener('click', () => {
        chrome.runtime.openOptionsPage();
    });

    // 更新按钮外观的辅助函数
    function updateButtonUI(isCollecting) {
        if (isCollecting) {
            toggleButton.textContent = "Stop Collecting";
            toggleButton.classList.add('active');
        } else {
            toggleButton.textContent = "Start Collecting";
            toggleButton.classList.remove('active');
        }
    }
});
