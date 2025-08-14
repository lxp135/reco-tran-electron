/**
 * 音频管理器 - 负责录音、音频设备管理和音频处理
 */
class AudioManager {
    constructor() {
        this.mediaRecorder = null;
        this.audioStream = null;
        this.audioChunks = [];
        this.rawAudioData = [];
        this.scriptProcessor = null;
        this.isRecording = false;
        this.recordingStartTime = null;
        this.recordingTimer = null;
        this.audioContext = null;
        this.analyser = null;
        this.microphone = null;
        this.volumeCallback = null;
        this.onTimerUpdate = null;
        this.onRecordingComplete = null;
        
        // 音频源设置
        this.microphoneEnabled = true;
        this.systemAudioEnabled = false;
        
        // 录音设置
        this.sampleRate = 16000; // 16kHz 专为语音识别优化
        this.channels = 1; // 单声道
        
        this.initializeAudioContext();
    }
    
    /**
     * 初始化音频上下文
     */
    async initializeAudioContext() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
                sampleRate: this.sampleRate
            });
            
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            this.analyser.smoothingTimeConstant = 0.8;
            
            console.log('音频上下文初始化成功');
        } catch (error) {
            console.error('音频上下文初始化失败:', error);
            throw error;
        }
    }
    
    /**
     * 获取可用的音频设备
     */
    async getAudioDevices() {
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const audioInputs = devices.filter(device => device.kind === 'audioinput');
            const audioOutputs = devices.filter(device => device.kind === 'audiooutput');
            
            return {
                inputs: audioInputs,
                outputs: audioOutputs
            };
        } catch (error) {
            console.error('获取音频设备失败:', error);
            throw error;
        }
    }
    
    /**
     * 设置音频源
     */
    setAudioSources(microphoneEnabled, systemAudioEnabled) {
        this.microphoneEnabled = microphoneEnabled;
        this.systemAudioEnabled = systemAudioEnabled;
    }
    
    /**
     * 开始录音
     */
    async startRecording() {
        if (this.isRecording) {
            throw new Error('录音已在进行中');
        }
        
        try {
            // 构建音频约束
            const constraints = {
                audio: {
                    sampleRate: this.sampleRate,
                    channelCount: this.channels,
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            };
            
            // 如果需要系统音频，添加相应约束
            if (this.systemAudioEnabled) {
                // 注意：系统音频捕获在某些浏览器中可能需要特殊权限
                constraints.audio.mediaSource = 'system';
            }
            
            // 获取音频流
            this.audioStream = await navigator.mediaDevices.getUserMedia(constraints);
            
            // 设置音频分析
            this.setupAudioAnalysis();
            
            // 创建媒体录制器
            this.mediaRecorder = new MediaRecorder(this.audioStream, {
                mimeType: 'audio/webm;codecs=opus'
            });
            
            // 清空之前的音频数据
            this.audioChunks = [];
            this.rawAudioData = [];
            
            // 设置录音事件处理
            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.audioChunks.push(event.data);
                }
            };
            
            this.mediaRecorder.onstop = () => {
                this.handleRecordingStop();
            };
            
            // 开始录音
            this.mediaRecorder.start(1000); // 每秒收集一次数据
            this.isRecording = true;
            this.recordingStartTime = Date.now();
            
            // 开始计时器
            this.startTimer();
            
            console.log('录音开始');
            return true;
            
        } catch (error) {
            console.error('开始录音失败:', error);
            throw error;
        }
    }
    
    /**
     * 停止录音
     */
    async stopRecording() {
        if (!this.isRecording) {
            throw new Error('当前没有进行录音');
        }
        
        try {
            // 停止媒体录制器
            if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
                this.mediaRecorder.stop();
            }
            
            // 停止音频流
            if (this.audioStream) {
                this.audioStream.getTracks().forEach(track => track.stop());
            }
            
            // 停止计时器
            this.stopTimer();
            
            this.isRecording = false;
            console.log('录音停止');
            
        } catch (error) {
            console.error('停止录音失败:', error);
            throw error;
        }
    }
    
    /**
     * 处理录音停止
     */
    async handleRecordingStop() {
        try {
            // 合并音频数据并转换为WAV格式
            const wavBlob = await this.convertToWav(this.audioChunks);
            
            // 生成文件名
            const now = new Date();
            const filename = `recording_${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}.wav`;
            
            // 确保音频目录存在
            const { ipcRenderer } = require('electron');
            await ipcRenderer.invoke('ensure-audio-directory');
            
            // 保存音频文件
            const audioPath = await this.saveAudioFile(wavBlob, filename);
            
            // 触发录音完成事件
            if (this.onRecordingComplete) {
                this.onRecordingComplete(audioPath, wavBlob);
            }
            
            console.log(`录音保存成功: ${audioPath}`);
            return audioPath;
            
        } catch (error) {
            console.error('处理录音停止失败:', error);
            throw error;
        }
    }
    
    /**
     * 将音频数据转换为WAV格式
     */
    async convertToWav(audioChunks) {
        try {
            // 如果有原始音频数据，直接转换
            if (this.rawAudioData && this.rawAudioData.length > 0) {
                return this.createWavFromRawData(this.rawAudioData);
            }
            
            // 否则尝试解码webm数据
            const webmBlob = new Blob(audioChunks, { type: 'audio/webm' });
            const arrayBuffer = await webmBlob.arrayBuffer();
            
            try {
                const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer.slice());
                return this.audioBufferToWav(audioBuffer);
            } catch (decodeError) {
                console.warn('WebM解码失败，使用原始格式:', decodeError);
                // 如果解码失败，返回原始webm数据
                return webmBlob;
            }
            
        } catch (error) {
            console.error('转换WAV格式失败:', error);
            // 如果转换失败，直接使用原始webm数据
            const webmBlob = new Blob(audioChunks, { type: 'audio/webm' });
            return webmBlob;
        }
    }
    
    /**
     * 从原始音频数据创建WAV文件
     */
    createWavFromRawData(rawData) {
        const sampleRate = this.audioContext.sampleRate;
        const length = rawData.length;
        const arrayBuffer = new ArrayBuffer(44 + length * 2);
        const view = new DataView(arrayBuffer);
        
        // WAV文件头
        const writeString = (offset, string) => {
            for (let i = 0; i < string.length; i++) {
                view.setUint8(offset + i, string.charCodeAt(i));
            }
        };
        
        // RIFF标识符
        writeString(0, 'RIFF');
        // 文件大小
        view.setUint32(4, 36 + length * 2, true);
        // WAVE标识符
        writeString(8, 'WAVE');
        // fmt子块
        writeString(12, 'fmt ');
        // fmt子块大小
        view.setUint32(16, 16, true);
        // 音频格式 (PCM)
        view.setUint16(20, 1, true);
        // 声道数
        view.setUint16(22, 1, true);
        // 采样率
        view.setUint32(24, sampleRate, true);
        // 字节率
        view.setUint32(28, sampleRate * 2, true);
        // 块对齐
        view.setUint16(32, 2, true);
        // 位深度
        view.setUint16(34, 16, true);
        // data子块
        writeString(36, 'data');
        // data子块大小
        view.setUint32(40, length * 2, true);
        
        // 写入音频数据
        let offset = 44;
        for (let i = 0; i < length; i++) {
            const sample = Math.max(-1, Math.min(1, rawData[i]));
            view.setInt16(offset, sample * 0x7FFF, true);
            offset += 2;
        }
        
        return new Blob([arrayBuffer], { type: 'audio/wav' });
    }
    
    /**
     * 将AudioBuffer转换为WAV格式的Blob
     */
    audioBufferToWav(buffer) {
        const length = buffer.length;
        const arrayBuffer = new ArrayBuffer(44 + length * 2);
        const view = new DataView(arrayBuffer);
        const sampleRate = buffer.sampleRate;
        
        // WAV文件头
        const writeString = (offset, string) => {
            for (let i = 0; i < string.length; i++) {
                view.setUint8(offset + i, string.charCodeAt(i));
            }
        };
        
        // RIFF标识符
        writeString(0, 'RIFF');
        // 文件大小
        view.setUint32(4, 36 + length * 2, true);
        // WAVE标识符
        writeString(8, 'WAVE');
        // fmt子块
        writeString(12, 'fmt ');
        // fmt子块大小
        view.setUint32(16, 16, true);
        // 音频格式 (PCM)
        view.setUint16(20, 1, true);
        // 声道数
        view.setUint16(22, 1, true);
        // 采样率
        view.setUint32(24, sampleRate, true);
        // 字节率
        view.setUint32(28, sampleRate * 2, true);
        // 块对齐
        view.setUint16(32, 2, true);
        // 位深度
        view.setUint16(34, 16, true);
        // data子块
        writeString(36, 'data');
        // data子块大小
        view.setUint32(40, length * 2, true);
        
        // 写入音频数据
        const channelData = buffer.getChannelData(0);
        let offset = 44;
        for (let i = 0; i < length; i++) {
            const sample = Math.max(-1, Math.min(1, channelData[i]));
            view.setInt16(offset, sample * 0x7FFF, true);
            offset += 2;
        }
        
        return new Blob([arrayBuffer], { type: 'audio/wav' });
    }
    
    /**
     * 保存音频文件
     */
    async saveAudioFile(audioBlob, filename) {
        try {
            const { ipcRenderer } = require('electron');
            const appPath = await ipcRenderer.invoke('get-app-path');
            const audioDir = require('path').join(appPath, 'audio');
            const filePath = require('path').join(audioDir, filename);
            
            // 将 Blob 转换为 Buffer
            const arrayBuffer = await audioBlob.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);
            
            // 写入文件
            const fs = require('fs');
            fs.writeFileSync(filePath, buffer);
            
            return filePath;
        } catch (error) {
            console.error('保存音频文件失败:', error);
            throw error;
        }
    }
    
    /**
     * 设置音频分析
     */
    setupAudioAnalysis() {
        if (!this.audioStream || !this.audioContext || !this.analyser) {
            return;
        }
        
        try {
            // 创建音频源
            this.microphone = this.audioContext.createMediaStreamSource(this.audioStream);
            
            // 连接到分析器
            this.microphone.connect(this.analyser);
            
            // 创建脚本处理器来收集原始音频数据
            this.scriptProcessor = this.audioContext.createScriptProcessor(4096, 1, 1);
            
            // 连接音频处理链
            this.microphone.connect(this.scriptProcessor);
            this.scriptProcessor.connect(this.audioContext.destination);
            
            // 处理音频数据
            this.scriptProcessor.onaudioprocess = (event) => {
                if (this.isRecording) {
                    const inputBuffer = event.inputBuffer;
                    const inputData = inputBuffer.getChannelData(0);
                    
                    // 复制音频数据到原始数据数组
                    const audioData = new Float32Array(inputData.length);
                    audioData.set(inputData);
                    this.rawAudioData.push(...audioData);
                }
            };
            
            // 开始音量监控
            this.startVolumeMonitoring();
            
        } catch (error) {
            console.error('设置音频分析失败:', error);
        }
    }
    
    /**
     * 开始音量监控
     */
    startVolumeMonitoring() {
        if (!this.analyser) return;
        
        const bufferLength = this.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        
        const updateVolume = () => {
            if (!this.isRecording) return;
            
            this.analyser.getByteFrequencyData(dataArray);
            
            // 计算平均音量
            let sum = 0;
            for (let i = 0; i < bufferLength; i++) {
                sum += dataArray[i];
            }
            const average = sum / bufferLength;
            const volume = (average / 255) * 100;
            
            // 回调音量数据
            if (this.volumeCallback) {
                this.volumeCallback(volume);
            }
            
            requestAnimationFrame(updateVolume);
        };
        
        updateVolume();
    }
    
    /**
     * 设置音量回调
     */
    setVolumeCallback(callback) {
        this.volumeCallback = callback;
    }
    
    /**
     * 开始计时器
     */
    startTimer() {
        this.recordingTimer = setInterval(() => {
            if (this.recordingStartTime && this.onTimerUpdate) {
                const elapsed = Date.now() - this.recordingStartTime;
                this.onTimerUpdate(elapsed);
            }
        }, 1000);
    }
    
    /**
     * 停止计时器
     */
    stopTimer() {
        if (this.recordingTimer) {
            clearInterval(this.recordingTimer);
            this.recordingTimer = null;
        }
    }
    
    /**
     * 格式化时间
     */
    static formatTime(milliseconds) {
        const seconds = Math.floor(milliseconds / 1000);
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        
        return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
    }
    
    /**
     * 检查浏览器支持
     */
    static checkBrowserSupport() {
        const support = {
            mediaRecorder: typeof MediaRecorder !== 'undefined',
            getUserMedia: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
            audioContext: !!(window.AudioContext || window.webkitAudioContext)
        };
        
        return support;
    }
    
    /**
     * 清理资源
     */
    cleanup() {
        this.stopTimer();
        
        if (this.scriptProcessor) {
            this.scriptProcessor.disconnect();
            this.scriptProcessor = null;
        }
        
        if (this.microphone) {
            this.microphone.disconnect();
            this.microphone = null;
        }
        
        if (this.audioStream) {
            this.audioStream.getTracks().forEach(track => track.stop());
        }
        
        if (this.audioContext && this.audioContext.state !== 'closed') {
            this.audioContext.close();
        }
        
        this.mediaRecorder = null;
        this.audioStream = null;
        this.audioChunks = [];
        this.rawAudioData = [];
        this.isRecording = false;
    }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AudioManager;
}