/**
 * UI控制器 - 负责界面交互和状态管理
 */
class UIController {
    constructor() {
        this.elements = {};
        this.state = {
            isRecording: false,
            isTranscribing: false,
            selectedFile: null,
            microphoneEnabled: true,
            systemAudioEnabled: false,
            realTimeEnabled: false
        };
        
        this.initializeElements();
        this.bindEvents();
        this.updateUI();
    }
    
    /**
     * 初始化DOM元素引用
     */
    initializeElements() {
        this.elements = {
            // 转写结果
            transcriptionResult: document.getElementById('transcriptionResult'),
            
            // 录音控制
            startRecordBtn: document.getElementById('startRecordBtn'),
            stopRecordBtn: document.getElementById('stopRecordBtn'),
            recordingTime: document.getElementById('recordingTime'),
            realTimeTranscription: document.getElementById('realTimeTranscription'),
            
            // 音频源控制
            microphoneSource: document.getElementById('microphoneSource'),
            systemSource: document.getElementById('systemSource'),
            volumeIndicator: document.getElementById('volumeIndicator'),
            
            // 文件转写
            openFileBtn: document.getElementById('openFileBtn'),
            transcribeBtn: document.getElementById('transcribeBtn'),
            selectedFile: document.getElementById('selectedFile'),
            
            // 引擎选择
            engineSelect: document.getElementById('engineSelect'),
            
            // 状态指示
            statusIndicator: document.getElementById('statusIndicator'),
            statusText: document.getElementById('statusText'),
            
            // 操作按钮
            saveBtn: document.getElementById('saveBtn'),
            clearBtn: document.getElementById('clearBtn'),
            clearLogBtn: document.getElementById('clearLogBtn'),
            
            // 日志容器
            logContainer: document.getElementById('logContainer'),
            
            // 进度模态框
            progressModal: document.getElementById('progressModal'),
            progressText: document.getElementById('progressText'),
            progressBar: document.getElementById('progressBar')
        };
    }
    
    /**
     * 绑定事件处理器
     */
    bindEvents() {
        // 录音控制事件
        this.elements.startRecordBtn.addEventListener('click', () => {
            this.onStartRecording();
        });
        
        this.elements.stopRecordBtn.addEventListener('click', () => {
            this.onStopRecording();
        });
        
        // 音频源控制事件
        this.elements.microphoneSource.addEventListener('change', (e) => {
            this.state.microphoneEnabled = e.target.checked;
            this.onAudioSourceChange();
        });
        
        this.elements.systemSource.addEventListener('change', (e) => {
            this.state.systemAudioEnabled = e.target.checked;
            this.onAudioSourceChange();
        });
        
        // 实时转写开关
        this.elements.realTimeTranscription.addEventListener('change', (e) => {
            this.state.realTimeEnabled = e.target.checked;
            this.onRealTimeToggle();
        });
        
        // 文件操作事件
        this.elements.openFileBtn.addEventListener('click', () => {
            this.onOpenFile();
        });
        
        this.elements.transcribeBtn.addEventListener('click', () => {
            this.onStartTranscription();
        });
        
        // 引擎选择事件
        this.elements.engineSelect.addEventListener('change', (e) => {
            this.onEngineChange(e.target.value);
        });
        
        // 操作按钮事件
        this.elements.saveBtn.addEventListener('click', () => {
            this.onSaveTranscription();
        });
        
        this.elements.clearBtn.addEventListener('click', () => {
            this.onClearTranscription();
        });
        
        this.elements.clearLogBtn.addEventListener('click', () => {
            this.onClearLog();
        });
    }
    
    /**
     * 更新UI状态
     */
    updateUI() {
        // 更新录音按钮状态
        this.elements.startRecordBtn.disabled = this.state.isRecording || this.state.isTranscribing;
        this.elements.stopRecordBtn.disabled = !this.state.isRecording;
        
        // 更新转写按钮状态
        this.elements.transcribeBtn.disabled = !this.state.selectedFile || this.state.isTranscribing || this.state.isRecording;
        
        // 更新音频源状态
        this.elements.microphoneSource.checked = this.state.microphoneEnabled;
        this.elements.systemSource.checked = this.state.systemAudioEnabled;
        
        // 更新实时转写状态
        this.elements.realTimeTranscription.checked = this.state.realTimeEnabled;
        this.elements.realTimeTranscription.disabled = !this.state.isRecording;
        
        // 更新状态指示器
        this.updateStatusIndicator();
    }
    
    /**
     * 更新状态指示器
     */
    updateStatusIndicator() {
        const indicator = this.elements.statusIndicator;
        const text = this.elements.statusText;
        
        // 清除所有状态类
        indicator.className = 'status-indicator';
        
        if (this.state.isRecording) {
            indicator.classList.add('recording');
            text.textContent = '录音中...';
        } else if (this.state.isTranscribing) {
            indicator.classList.add('processing');
            text.textContent = '转写中...';
        } else {
            indicator.classList.add('ready');
            text.textContent = '就绪';
        }
    }
    
    /**
     * 添加日志条目
     */
    addLogEntry(message, type = 'info') {
        const logEntry = document.createElement('div');
        logEntry.className = `log-entry ${type}`;
        
        const timestamp = document.createElement('span');
        timestamp.className = 'timestamp';
        timestamp.textContent = `[${new Date().toLocaleTimeString()}]`;
        
        const messageSpan = document.createElement('span');
        messageSpan.className = 'message';
        messageSpan.textContent = message;
        
        logEntry.appendChild(timestamp);
        logEntry.appendChild(messageSpan);
        
        this.elements.logContainer.appendChild(logEntry);
        
        // 自动滚动到底部
        this.elements.logContainer.scrollTop = this.elements.logContainer.scrollHeight;
        
        // 限制日志条目数量
        const maxEntries = 100;
        const entries = this.elements.logContainer.children;
        if (entries.length > maxEntries) {
            this.elements.logContainer.removeChild(entries[0]);
        }
    }
    
    /**
     * 更新转写结果
     */
    updateTranscriptionResult(text, append = false) {
        if (append) {
            const currentText = this.elements.transcriptionResult.value;
            this.elements.transcriptionResult.value = currentText + (currentText ? '\n' : '') + text;
        } else {
            this.elements.transcriptionResult.value = text;
        }
        
        // 自动滚动到底部
        this.elements.transcriptionResult.scrollTop = this.elements.transcriptionResult.scrollHeight;
    }
    
    /**
     * 更新录音时间
     */
    updateRecordingTime(milliseconds) {
        const timeString = AudioManager.formatTime(milliseconds);
        this.elements.recordingTime.textContent = timeString;
    }
    
    /**
     * 更新音量指示器
     */
    updateVolumeIndicator(volume) {
        this.elements.volumeIndicator.style.width = `${Math.min(100, volume)}%`;
        
        // 根据音量调整颜色
        if (volume > 70) {
            this.elements.volumeIndicator.className = 'progress-bar bg-danger';
        } else if (volume > 30) {
            this.elements.volumeIndicator.className = 'progress-bar bg-warning';
        } else {
            this.elements.volumeIndicator.className = 'progress-bar bg-success';
        }
    }
    
    /**
     * 显示进度模态框
     */
    showProgressModal(title = '处理中...', text = '请稍候...') {
        this.elements.progressModal.querySelector('.modal-title').innerHTML = `<i class="bi bi-gear-fill me-2"></i>${title}`;
        this.elements.progressText.textContent = text;
        this.elements.progressBar.style.width = '0%';
        
        const modal = new bootstrap.Modal(this.elements.progressModal);
        modal.show();
    }
    
    /**
     * 更新进度
     */
    updateProgress(percentage, text) {
        this.elements.progressBar.style.width = `${percentage}%`;
        if (text) {
            this.elements.progressText.textContent = text;
        }
    }
    
    /**
     * 隐藏进度模态框
     */
    hideProgressModal() {
        const modal = bootstrap.Modal.getInstance(this.elements.progressModal);
        if (modal) {
            modal.hide();
        }
    }
    
    /**
     * 显示错误消息
     */
    showError(message, title = '错误') {
        this.addLogEntry(message, 'error');
        
        // 可以添加更明显的错误提示，比如 toast 或 alert
        console.error(`${title}: ${message}`);
    }
    
    /**
     * 显示成功消息
     */
    showSuccess(message) {
        this.addLogEntry(message, 'success');
    }
    
    /**
     * 显示警告消息
     */
    showWarning(message) {
        this.addLogEntry(message, 'warning');
    }
    
    /**
     * 设置选中的文件
     */
    setSelectedFile(filePath) {
        this.state.selectedFile = filePath;
        
        if (filePath) {
            const fileName = require('path').basename(filePath);
            this.elements.selectedFile.textContent = fileName;
            this.elements.selectedFile.title = filePath;
        } else {
            this.elements.selectedFile.textContent = '未选择文件';
            this.elements.selectedFile.title = '';
        }
        
        this.updateUI();
    }
    
    /**
     * 设置录音状态
     */
    setRecordingState(isRecording) {
        this.state.isRecording = isRecording;
        
        if (!isRecording) {
            this.elements.recordingTime.textContent = '00:00';
            this.updateVolumeIndicator(0);
        }
        
        this.updateUI();
    }
    
    /**
     * 设置转写状态
     */
    setTranscribingState(isTranscribing) {
        this.state.isTranscribing = isTranscribing;
        this.updateUI();
    }
    
    // 事件处理器（由主应用程序重写）
    onStartRecording() {}
    onStopRecording() {}
    onAudioSourceChange() {}
    onRealTimeToggle() {}
    onOpenFile() {}
    onStartTranscription() {}
    onEngineChange(engineId) {}
    onSaveTranscription() {}
    onClearTranscription() {
        this.elements.transcriptionResult.value = '';
        this.addLogEntry('转写结果已清空');
    }
    onClearLog() {
        this.elements.logContainer.innerHTML = '';
    }
    
    /**
     * 获取当前状态
     */
    getState() {
        return { ...this.state };
    }
    
    /**
     * 获取转写结果文本
     */
    getTranscriptionText() {
        return this.elements.transcriptionResult.value;
    }
    
    /**
     * 检查浏览器支持
     */
    checkBrowserSupport() {
        const support = AudioManager.checkBrowserSupport();
        
        if (!support.mediaRecorder) {
            this.showError('浏览器不支持 MediaRecorder API，录音功能将不可用');
        }
        
        if (!support.getUserMedia) {
            this.showError('浏览器不支持 getUserMedia API，无法访问麦克风');
        }
        
        if (!support.audioContext) {
            this.showError('浏览器不支持 AudioContext API，音频分析功能将不可用');
        }
        
        return support;
    }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
    module.exports = UIController;
}