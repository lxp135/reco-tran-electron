/**
 * 主应用程序 - 整合所有模块，实现完整功能
 */
class RecordingTranscriptionApp {
    constructor() {
        this.audioManager = null;
        this.transcriptionEngine = null;
        this.uiController = null;
        
        this.initialize();
    }
    
    /**
     * 初始化应用程序
     */
    async initialize() {
        try {
            console.log('初始化录音转写应用程序...');
            
            // 初始化UI控制器
            this.uiController = new UIController();
            
            // 检查浏览器支持
            const support = this.uiController.checkBrowserSupport();
            if (!support.mediaRecorder || !support.getUserMedia) {
                this.uiController.showError('浏览器不支持必要的音频功能，部分功能可能无法使用');
            }
            
            // 初始化音频管理器
            this.audioManager = new AudioManager();
            
            // 初始化转写引擎
            this.transcriptionEngine = new TranscriptionEngine();
            
            // 绑定事件处理器
            this.bindEventHandlers();
            
            // 设置回调函数
            this.setupCallbacks();
            
            this.uiController.addLogEntry('应用程序初始化完成', 'success');
            
        } catch (error) {
            console.error('应用程序初始化失败:', error);
            if (this.uiController) {
                this.uiController.showError(`初始化失败: ${error.message}`);
            }
        }
    }
    
    /**
     * 绑定事件处理器
     */
    bindEventHandlers() {
        // 录音控制
        this.uiController.onStartRecording = () => this.startRecording();
        this.uiController.onStopRecording = () => this.stopRecording();
        
        // 音频源控制
        this.uiController.onAudioSourceChange = () => this.updateAudioSources();
        
        // 实时转写
        this.uiController.onRealTimeToggle = () => this.toggleRealTimeTranscription();
        
        // 文件操作
        this.uiController.onOpenFile = () => this.openAudioFile();
        this.uiController.onStartTranscription = () => this.startFileTranscription();
        
        // 引擎选择
        this.uiController.onEngineChange = (engineId) => this.changeEngine(engineId);
        
        // 保存转写结果
        this.uiController.onSaveTranscription = () => this.saveTranscription();
    }
    
    /**
     * 设置回调函数
     */
    setupCallbacks() {
        // 音频管理器回调
        this.audioManager.onRecordingComplete = (audioPath, audioBlob) => {
            this.handleRecordingComplete(audioPath, audioBlob);
        };
        
        this.audioManager.onTimerUpdate = (elapsed) => {
            this.uiController.updateRecordingTime(elapsed);
        };
        
        this.audioManager.setVolumeCallback((volume) => {
            this.uiController.updateVolumeIndicator(volume);
        });
        
        // 转写引擎回调
        this.transcriptionEngine.onTranscriptionResult = (result, isRealTime = false) => {
            this.handleTranscriptionResult(result, isRealTime);
        };
        
        this.transcriptionEngine.onTranscriptionProgress = (percentage, text) => {
            this.uiController.updateProgress(percentage, text);
        };
        
        this.transcriptionEngine.onTranscriptionError = (error) => {
            this.handleTranscriptionError(error);
        };
    }
    
    /**
     * 开始录音
     */
    async startRecording() {
        try {
            this.uiController.addLogEntry('开始录音...');
            
            // 检查音频源设置
            const state = this.uiController.getState();
            if (!state.microphoneEnabled && !state.systemAudioEnabled) {
                this.uiController.showWarning('请至少启用一个音频源');
                return;
            }
            
            // 设置音频源
            this.audioManager.setAudioSources(
                state.microphoneEnabled,
                state.systemAudioEnabled
            );
            
            // 开始录音
            await this.audioManager.startRecording();
            
            // 更新UI状态
            this.uiController.setRecordingState(true);
            this.uiController.addLogEntry('录音已开始', 'success');
            
            // 如果启用实时转写
            if (state.realTimeEnabled) {
                this.transcriptionEngine.enableRealTime(true);
                this.uiController.addLogEntry('实时转写已启用', 'info');
            }
            
        } catch (error) {
            console.error('开始录音失败:', error);
            this.uiController.showError(`开始录音失败: ${error.message}`);
            this.uiController.setRecordingState(false);
        }
    }
    
    /**
     * 停止录音
     */
    async stopRecording() {
        try {
            this.uiController.addLogEntry('停止录音...');
            
            await this.audioManager.stopRecording();
            
            // 更新UI状态
            this.uiController.setRecordingState(false);
            this.uiController.addLogEntry('录音已停止', 'success');
            
            // 禁用实时转写
            this.transcriptionEngine.enableRealTime(false);
            
        } catch (error) {
            console.error('停止录音失败:', error);
            this.uiController.showError(`停止录音失败: ${error.message}`);
        }
    }
    
    /**
     * 处理录音完成
     */
    async handleRecordingComplete(audioPath, audioBlob) {
        try {
            this.uiController.addLogEntry(`录音文件已保存: ${require('path').basename(audioPath)}`, 'success');
            
            // 自动开始转写
            const state = this.uiController.getState();
            if (!state.realTimeEnabled) {
                this.uiController.addLogEntry('开始转写录音文件...');
                await this.transcriptionEngine.transcribeFile(audioPath);
            }
            
        } catch (error) {
            console.error('处理录音完成失败:', error);
            this.uiController.showError(`处理录音失败: ${error.message}`);
        }
    }
    
    /**
     * 更新音频源设置
     */
    updateAudioSources() {
        const state = this.uiController.getState();
        
        if (this.audioManager) {
            this.audioManager.setAudioSources(
                state.microphoneEnabled,
                state.systemAudioEnabled
            );
        }
        
        const sources = [];
        if (state.microphoneEnabled) sources.push('麦克风');
        if (state.systemAudioEnabled) sources.push('系统音频');
        
        if (sources.length > 0) {
            this.uiController.addLogEntry(`音频源已更新: ${sources.join(', ')}`);
        } else {
            this.uiController.showWarning('未启用任何音频源');
        }
    }
    
    /**
     * 切换实时转写
     */
    toggleRealTimeTranscription() {
        const state = this.uiController.getState();
        
        if (this.transcriptionEngine) {
            this.transcriptionEngine.enableRealTime(state.realTimeEnabled);
        }
        
        this.uiController.addLogEntry(
            `实时转写已${state.realTimeEnabled ? '启用' : '禁用'}`,
            'info'
        );
    }
    
    /**
     * 打开音频文件
     */
    async openAudioFile() {
        try {
            const { ipcRenderer } = require('electron');
            const filePath = await ipcRenderer.invoke('select-audio-file');
            
            if (filePath) {
                this.uiController.setSelectedFile(filePath);
                this.uiController.addLogEntry(`已选择文件: ${require('path').basename(filePath)}`, 'success');
            }
            
        } catch (error) {
            console.error('打开文件失败:', error);
            this.uiController.showError(`打开文件失败: ${error.message}`);
        }
    }
    
    /**
     * 开始文件转写
     */
    async startFileTranscription() {
        try {
            const state = this.uiController.getState();
            
            if (!state.selectedFile) {
                this.uiController.showWarning('请先选择音频文件');
                return;
            }
            
            this.uiController.setTranscribingState(true);
            this.uiController.showProgressModal('转写音频文件', '正在处理，请稍候...');
            this.uiController.addLogEntry(`开始转写文件: ${require('path').basename(state.selectedFile)}`);
            
            await this.transcriptionEngine.transcribeFile(state.selectedFile);
            
        } catch (error) {
            console.error('文件转写失败:', error);
            this.uiController.showError(`文件转写失败: ${error.message}`);
            this.uiController.setTranscribingState(false);
            this.uiController.hideProgressModal();
        }
    }
    
    /**
     * 处理转写结果
     */
    handleTranscriptionResult(result, isRealTime = false) {
        try {
            const resultText = typeof result === 'string' ? result : result.text;
            
            if (isRealTime) {
                // 实时转写结果追加显示
                this.uiController.updateTranscriptionResult(resultText, true);
                this.uiController.addLogEntry('实时转写结果已更新', 'info');
            } else {
                // 完整转写结果
                this.uiController.updateTranscriptionResult(resultText, false);
                this.uiController.addLogEntry('转写完成', 'success');
                
                // 显示转写信息
                if (typeof result === 'object') {
                    this.uiController.addLogEntry(
                        `引擎: ${result.engine}, 置信度: ${(result.confidence * 100).toFixed(1)}%`,
                        'info'
                    );
                }
            }
            
            // 隐藏进度模态框
            this.uiController.hideProgressModal();
            this.uiController.setTranscribingState(false);
            
        } catch (error) {
            console.error('处理转写结果失败:', error);
            this.uiController.showError(`处理转写结果失败: ${error.message}`);
        }
    }
    
    /**
     * 处理转写错误
     */
    handleTranscriptionError(error) {
        this.uiController.showError(`转写失败: ${error.message}`);
        this.uiController.setTranscribingState(false);
        this.uiController.hideProgressModal();
    }
    
    /**
     * 更改识别引擎
     */
    changeEngine(engineId) {
        try {
            if (this.transcriptionEngine.setEngine(engineId)) {
                const engine = this.transcriptionEngine.getCurrentEngine();
                this.uiController.addLogEntry(`已切换到引擎: ${engine.name}`, 'success');
            } else {
                this.uiController.showError(`不支持的引擎: ${engineId}`);
            }
        } catch (error) {
            console.error('更改引擎失败:', error);
            this.uiController.showError(`更改引擎失败: ${error.message}`);
        }
    }
    
    /**
     * 保存转写结果
     */
    async saveTranscription() {
        try {
            const text = this.uiController.getTranscriptionText();
            
            if (!text.trim()) {
                this.uiController.showWarning('没有可保存的转写结果');
                return;
            }
            
            const { ipcRenderer } = require('electron');
            const result = await ipcRenderer.invoke('save-transcription', text);
            
            if (result.success) {
                this.uiController.addLogEntry(`转写结果已保存: ${require('path').basename(result.path)}`, 'success');
            } else {
                this.uiController.showError(`保存失败: ${result.error}`);
            }
            
        } catch (error) {
            console.error('保存转写结果失败:', error);
            this.uiController.showError(`保存失败: ${error.message}`);
        }
    }
    
    /**
     * 获取应用状态
     */
    getAppStatus() {
        return {
            ui: this.uiController ? this.uiController.getState() : null,
            audio: this.audioManager ? {
                isRecording: this.audioManager.isRecording,
                sampleRate: this.audioManager.sampleRate,
                channels: this.audioManager.channels
            } : null,
            transcription: this.transcriptionEngine ? this.transcriptionEngine.getEngineStatus() : null
        };
    }
    
    /**
     * 清理资源
     */
    cleanup() {
        try {
            if (this.audioManager) {
                this.audioManager.cleanup();
            }
            
            if (this.transcriptionEngine) {
                this.transcriptionEngine.cleanup();
            }
            
            console.log('应用程序资源已清理');
        } catch (error) {
            console.error('清理资源失败:', error);
        }
    }
}

// 应用程序实例
let app = null;

// 当页面加载完成时初始化应用程序
document.addEventListener('DOMContentLoaded', () => {
    app = new RecordingTranscriptionApp();
});

// 当页面卸载时清理资源
window.addEventListener('beforeunload', () => {
    if (app) {
        app.cleanup();
    }
});

// 导出应用程序类（用于测试或扩展）
if (typeof module !== 'undefined' && module.exports) {
    module.exports = RecordingTranscriptionApp;
}