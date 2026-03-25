document.addEventListener('DOMContentLoaded', () => {
    // 任务1：获取DOM元素
    const mediaUpload = document.getElementById('media-upload');
    const lyricUpload = document.getElementById('lyric-upload');
    const startBtn = document.getElementById('start-btn');
    const uploadProgress = document.getElementById('upload-progress');
    
    const uploadSection = document.getElementById('upload-section');
    const playerSection = document.getElementById('player-section');
    
    const mediaContainer = document.getElementById('media-container');
    const lyricList = document.getElementById('lyric-list');
    const lyricContainer = document.getElementById('lyric-container');
    
    const playPauseBtn = document.getElementById('play-pause-btn');
    const progressBar = document.getElementById('progress-bar');
    const timeCurrent = document.getElementById('time-current');
    const timeTotal = document.getElementById('time-total');
    const speedSelect = document.getElementById('speed-select');
    const backBtn = document.getElementById('back-btn');

    // 任务4 & 5：新增DOM元素
    const settingsBtn = document.getElementById('settings-btn');
    const exportBtn = document.getElementById('export-btn');
    const settingsPanel = document.getElementById('settings-panel');
    const exportPanel = document.getElementById('export-panel');
    const closeSettingsBtn = document.getElementById('close-settings-btn');
    const closeExportBtn = document.getElementById('close-export-btn');
    const startExportBtn = document.getElementById('start-export-btn');
    
    const fontFamily = document.getElementById('font-family');
    const textColor = document.getElementById('text-color');
    const textSize = document.getElementById('text-size');
    const textSizeVal = document.getElementById('text-size-val');
    const lyricEffect = document.getElementById('lyric-effect');
    const bgStyle = document.getElementById('bg-style');
    const bgEffect = document.getElementById('bg-effect');
    const exportCanvas = document.getElementById('export-canvas');
    const exportProgress = document.getElementById('export-progress');
    const exportProgressBar = document.getElementById('export-progress-bar');
    const exportProgressText = document.getElementById('export-progress-text');
    const exportResolution = document.getElementById('export-resolution');
    const exportFps = document.getElementById('export-fps');

    // 全局状态变量
    let mediaElement = null;
    let lyrics = [];
    let activeLyricIndex = -1;
    let isPlaying = false;
    let animationFrameId = null;
    let isDragging = false;

    // --- 任务2：文件上传与解析 ---
    
    // 检查上传状态，启用/禁用按钮
    function checkReady() {
        if (mediaUpload.files.length > 0) {
            startBtn.disabled = false;
        } else {
            startBtn.disabled = true;
        }
    }

    mediaUpload.addEventListener('change', checkReady);
    lyricUpload.addEventListener('change', checkReady);

    // 点击开始播放按钮处理流程
    startBtn.addEventListener('click', async () => {
        const mediaFile = mediaUpload.files[0];
        const lyricFile = lyricUpload.files[0];

        if (!mediaFile) return;

        // 1. 加载媒体文件
        const mediaUrl = URL.createObjectURL(mediaFile);
        mediaContainer.innerHTML = ''; // 清空容器
        
        // 根据文件类型创建 audio 或 video 标签
        if (mediaFile.type.startsWith('video/')) {
            mediaElement = document.createElement('video');
            mediaElement.playsInline = true; // 移动端内联播放
        } else {
            mediaElement = document.createElement('audio');
            mediaElement.controls = true; // 音频可显示原生控制以防万一
        }
        
        mediaElement.src = mediaUrl;
        mediaContainer.appendChild(mediaElement);

        // 2. 加载并解析歌词文件
        if (lyricFile) {
            uploadProgress.classList.remove('hidden');
            uploadProgress.textContent = `解析 ${lyricFile.name}...`;
            try {
                const text = await lyricFile.text();
                const ext = lyricFile.name.split('.').pop().toLowerCase();
                
                if (ext === 'lrc') {
                    lyrics = parseLRC(text);
                } else if (ext === 'srt') {
                    lyrics = parseSRT(text);
                } else {
                    alert('不支持的歌词格式');
                    lyrics = [];
                }
            } catch (err) {
                console.error("歌词解析失败:", err);
                lyrics = [];
            }
            uploadProgress.classList.add('hidden');
        } else {
            lyrics = []; // 无歌词
        }

        // 3. 渲染UI和绑定播放器事件
        renderLyrics();
        setupPlayer();
        
        // 切换视图
        uploadSection.classList.remove('active');
        uploadSection.classList.add('hidden');
        
        playerSection.classList.remove('hidden');
        playerSection.classList.add('active');
    });

    /**
     * 解析 LRC 格式歌词
     * 格式示例: [00:12.00] 或 [00:12.000] 歌词文本
     */
    function parseLRC(lrcText) {
        const lines = lrcText.split('\n');
        const parsed = [];
        // 匹配 [mm:ss.xx] 或 [mm:ss.xxx]
        const timeRegEx = /\[(\d{2,}):(\d{2})\.(\d{2,3})\]/g;

        for (let line of lines) {
            line = line.trim();
            if (!line) continue;
            
            // 处理同一行多个时间标签的情况（例如 [00:12.00][00:14.00] 歌词）
            let match;
            const times = [];
            while ((match = timeRegEx.exec(line)) !== null) {
                const minutes = parseInt(match[1]);
                const seconds = parseInt(match[2]);
                // 如果是2位小数(百分秒)需乘10转毫秒，3位则直接转毫秒
                const ms = match[3].length === 2 ? parseInt(match[3]) * 10 : parseInt(match[3]);
                const timeInSeconds = minutes * 60 + seconds + ms / 1000;
                times.push(timeInSeconds);
            }
            
            // 提取纯文本歌词
            const text = line.replace(/\[\d{2,}:\d{2}\.\d{2,3}\]/g, '').trim();
            
            if (text && times.length > 0) {
                for (const t of times) {
                    parsed.push({ time: t, text: text });
                }
            }
        }
        // 按时间升序排序
        return parsed.sort((a, b) => a.time - b.time);
    }

    /**
     * 解析 SRT 格式歌词
     * 格式示例: 
     * 1
     * 00:00:00,000 --> 00:00:05,000
     * 歌词文本
     */
    function parseSRT(srtText) {
        // 使用连续换行分割块
        const blocks = srtText.trim().replace(/\r\n/g, '\n').split(/\n\s*\n/);
        const parsed = [];
        
        function timeToSeconds(timeStr) {
            const parts = timeStr.split(':');
            const secParts = parts[2].split(',');
            const hours = parseInt(parts[0]);
            const minutes = parseInt(parts[1]);
            const seconds = parseInt(secParts[0]);
            const ms = parseInt(secParts[1]);
            return hours * 3600 + minutes * 60 + seconds + ms / 1000;
        }

        for (let block of blocks) {
            const lines = block.split('\n');
            if (lines.length >= 3) {
                const timeLine = lines[1];
                const textLines = lines.slice(2).join('\n').trim();
                const times = timeLine.split(' --> ');
                
                if (times.length === 2) {
                    parsed.push({
                        time: timeToSeconds(times[0].trim()),
                        text: textLines
                    });
                }
            }
        }
        return parsed.sort((a, b) => a.time - b.time);
    }

    /**
     * 将解析后的歌词分批渲染到 DOM (任务6：内存和渲染优化)
     */
    function renderLyrics() {
        lyricList.innerHTML = '';
        activeLyricIndex = -1;
        
        if (lyrics.length === 0) {
            const el = document.createElement('div');
            el.className = 'lyric-line';
            el.textContent = '暂无歌词 / No Lyrics';
            lyricList.appendChild(el);
            return;
        }

        // 创建虚拟空节点作为占位，改善首行滚动效果
        const paddingTop = document.createElement('div');
        paddingTop.style.height = '10vh';
        lyricList.appendChild(paddingTop);

        // 任务6：分批渲染以防止长列表阻塞主线程
        const batchSize = 100;
        let currentIndex = 0;

        function renderBatch() {
            const fragment = document.createDocumentFragment();
            const endIndex = Math.min(currentIndex + batchSize, lyrics.length);

            for (let i = currentIndex; i < endIndex; i++) {
                const lyric = lyrics[i];
                const el = document.createElement('div');
                el.className = 'lyric-line';
                el.textContent = lyric.text;
                el.dataset.index = i;
                // 移除单个节点的事件绑定，改用事件委托以优化内存
                fragment.appendChild(el);
            }

            lyricList.appendChild(fragment);
            currentIndex = endIndex;

            if (currentIndex < lyrics.length) {
                requestAnimationFrame(renderBatch);
            } else {
                const paddingBottom = document.createElement('div');
                paddingBottom.style.height = '10vh';
                lyricList.appendChild(paddingBottom);
            }
        }

        renderBatch();
    }

    // 任务6：事件委托，处理歌词点击跳转，减少内存占用
    lyricList.addEventListener('click', (e) => {
        if (e.target.classList.contains('lyric-line') && e.target.dataset.index !== undefined) {
            const index = parseInt(e.target.dataset.index, 10);
            if (mediaElement && lyrics[index]) {
                mediaElement.currentTime = lyrics[index].time;
                if (!isPlaying) togglePlay();
            }
        }
    });


    // --- 任务3：核心播放器与显示 (requestAnimationFrame) ---

    function setupPlayer() {
        // 元数据加载完成，初始化总时长和进度条
        mediaElement.addEventListener('loadedmetadata', () => {
            progressBar.max = mediaElement.duration;
            timeTotal.textContent = formatTime(mediaElement.duration);
        });

        // 播放事件
        mediaElement.addEventListener('play', () => {
            isPlaying = true;
            playPauseBtn.textContent = '暂停';
            playPauseBtn.style.background = '#e74c3c'; // 变红提示
            updateLoop(); // 启动帧同步动画
        });

        // 暂停事件
        mediaElement.addEventListener('pause', () => {
            isPlaying = false;
            playPauseBtn.textContent = '播放';
            playPauseBtn.style.background = '#1db954'; // 恢复绿色
            if (animationFrameId) cancelAnimationFrame(animationFrameId);
        });

        // 播放结束事件
        mediaElement.addEventListener('ended', () => {
            isPlaying = false;
            playPauseBtn.textContent = '播放';
            playPauseBtn.style.background = '#1db954';
            if (animationFrameId) cancelAnimationFrame(animationFrameId);
            // 重置进度
            progressBar.value = 0;
            timeCurrent.textContent = "00:00";
            syncLyrics(0);
        });
        
        // 强制初始化当前设置的倍速
        mediaElement.playbackRate = parseFloat(speedSelect.value);
    }

    /**
     * 格式化时间为 mm:ss
     */
    function formatTime(seconds) {
        if (isNaN(seconds) || !isFinite(seconds)) return "00:00";
        const m = Math.floor(seconds / 60).toString().padStart(2, '0');
        const s = Math.floor(seconds % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    }

    /**
     * 帧同步循环 (requestAnimationFrame)
     */
    function updateLoop() {
        if (!mediaElement) return;

        const currentTime = mediaElement.currentTime;
        
        // 拖动进度条时不更新显示，避免抖动冲突
        if (!isDragging) {
            progressBar.value = currentTime;
            timeCurrent.textContent = formatTime(currentTime);
        }

        // 同步歌词
        syncLyrics(currentTime);

        // 循环调用
        if (isPlaying) {
            animationFrameId = requestAnimationFrame(updateLoop);
        }
    }

    /**
     * 根据当前时间同步歌词高亮和滚动
     */
    function syncLyrics(currentTime) {
        if (lyrics.length === 0) return;

        let nextActiveIndex = -1;
        // 找到当前时间对应的最后一句歌词
        for (let i = 0; i < lyrics.length; i++) {
            if (currentTime >= lyrics[i].time) {
                nextActiveIndex = i;
            } else {
                break;
            }
        }

        if (nextActiveIndex !== activeLyricIndex && nextActiveIndex !== -1) {
            // 移除旧的高亮
            if (activeLyricIndex !== -1) {
                // 注意：因为加入了 paddingTop 占位节点，实际 DOM index 需要 +1
                const oldActive = lyricList.children[activeLyricIndex + 1];
                if (oldActive) oldActive.classList.remove('active');
            }
            
            // 设置新的高亮
            activeLyricIndex = nextActiveIndex;
            const newActive = lyricList.children[activeLyricIndex + 1];
            if (newActive) {
                newActive.classList.add('active');
                
                // 计算滚动位置，使高亮歌词居中
                const containerCenter = lyricContainer.clientHeight / 2;
                const lyricOffset = newActive.offsetTop + (newActive.clientHeight / 2);
                
                // 平滑滚动到底部/指定位置
                lyricContainer.scrollTo({
                    top: lyricOffset - containerCenter,
                    behavior: 'smooth'
                });
            }
        }
    }

    /**
     * 切换播放/暂停状态
     */
    function togglePlay() {
        if (!mediaElement) return;
        if (mediaElement.paused) {
            mediaElement.play().catch(e => console.error("播放失败:", e));
        } else {
            mediaElement.pause();
        }
    }

    // --- 控制面板事件绑定 ---

    playPauseBtn.addEventListener('click', togglePlay);

    // 拖动进度条（持续触发）
    progressBar.addEventListener('input', () => {
        isDragging = true;
        const val = parseFloat(progressBar.value);
        timeCurrent.textContent = formatTime(val);
        syncLyrics(val); // 拖动时实时更新歌词预览
    });

    // 拖动结束（松开鼠标/手指）
    progressBar.addEventListener('change', () => {
        isDragging = false;
        if (mediaElement) {
            mediaElement.currentTime = parseFloat(progressBar.value);
            // 补偿一次时间显示，防止抖动
            timeCurrent.textContent = formatTime(mediaElement.currentTime);
        }
    });

    // 倍速切换
    speedSelect.addEventListener('change', (e) => {
        if (mediaElement) {
            mediaElement.playbackRate = parseFloat(e.target.value);
        }
    });

    // 返回按钮，清理状态
    backBtn.addEventListener('click', () => {
        if (mediaElement) {
            mediaElement.pause();
            mediaElement.src = ''; // 释放资源
            mediaElement = null;
        }
        
        lyrics = [];
        activeLyricIndex = -1;
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        
        // 切换回上传视图
        playerSection.classList.remove('active');
        playerSection.classList.add('hidden');
        
        uploadSection.classList.remove('hidden');
        uploadSection.classList.add('active');
        
        // 重置上传表单
        mediaUpload.value = '';
        lyricUpload.value = '';
        startBtn.disabled = true;
    });

    // --- 任务4：设置面板逻辑 ---
    settingsBtn.addEventListener('click', () => {
        settingsPanel.classList.remove('hidden');
    });

    closeSettingsBtn.addEventListener('click', () => {
        settingsPanel.classList.add('hidden');
    });

    // 字体样式
    fontFamily.addEventListener('change', (e) => {
        document.documentElement.style.setProperty('--lyric-font-family', e.target.value);
    });

    // 颜色
    textColor.addEventListener('input', (e) => {
        document.documentElement.style.setProperty('--lyric-color', e.target.value);
    });

    // 字体大小
    textSize.addEventListener('input', (e) => {
        const size = e.target.value + 'px';
        textSizeVal.textContent = size;
        document.documentElement.style.setProperty('--lyric-font-size', size);
    });

    // 歌词动效
    lyricEffect.addEventListener('change', (e) => {
        lyricContainer.className = '';
        if (e.target.value !== 'scale') { // scale是默认的，其实我们在CSS中定义了不同类的效果
            lyricContainer.classList.add(`lyric-effect-${e.target.value}`);
        } else {
            lyricContainer.classList.add('lyric-effect-scale');
        }
    });

    // 初始设置默认动效
    lyricContainer.classList.add('lyric-effect-scale');

    // 背景样式
    bgStyle.addEventListener('change', (e) => {
        bgEffect.className = '';
        if (e.target.value !== 'none') {
            bgEffect.classList.remove('hidden');
            bgEffect.classList.add(`bg-${e.target.value}`);
            if (e.target.value === 'blur' && mediaElement && mediaElement.tagName === 'VIDEO') {
                // 如果是视频，模糊背景可以是一个视频截图或者简单的CSS处理
                // 为了简单，我们只添加类名，CSS中可以结合伪元素做处理，或者在这里使用媒体源
            }
        } else {
            bgEffect.classList.add('hidden');
        }
    });

    // --- 任务5：导出模块逻辑 ---
    exportBtn.addEventListener('click', () => {
        exportPanel.classList.remove('hidden');
    });

    closeExportBtn.addEventListener('click', () => {
        if (isExporting) {
            if (mediaRecorder && mediaRecorder.state !== 'inactive') {
                mediaRecorder.stop();
            }
            if (mediaElement) {
                mediaElement.pause();
            }
            isExporting = false;
            startExportBtn.disabled = false;
            closeExportBtn.disabled = false;
        }
        exportPanel.classList.add('hidden');
    });

    let isExporting = false;
    let mediaRecorder;
    let recordedChunks = [];
    let exportTimer;

    startExportBtn.addEventListener('click', async () => {
        if (!mediaElement || isExporting) return;
        
        isExporting = true;
        startExportBtn.disabled = true;
        closeExportBtn.disabled = true;
        exportProgress.classList.remove('hidden');
        exportProgressBar.value = 0;
        exportProgressText.textContent = '0%';

        // 1. 设置 Canvas 分辨率
        const res = parseInt(exportResolution.value);
        const width = res === 1080 ? 1920 : 1280;
        const height = res === 1080 ? 1080 : 720;
        const fps = parseInt(exportFps.value);
        
        exportCanvas.width = width;
        exportCanvas.height = height;
        const ctx = exportCanvas.getContext('2d');

        // 2. 准备流
        const canvasStream = exportCanvas.captureStream(fps);
        
        // 尝试获取音频流
        let audioStream;
        try {
            if (mediaElement.captureStream) {
                audioStream = mediaElement.captureStream();
            } else if (mediaElement.mozCaptureStream) {
                audioStream = mediaElement.mozCaptureStream();
            } else {
                // Fallback to Web Audio API
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                const audioCtx = new AudioContext();
                const source = audioCtx.createMediaElementSource(mediaElement);
                const dest = audioCtx.createMediaStreamDestination();
                source.connect(dest);
                source.connect(audioCtx.destination);
                audioStream = dest.stream;
            }
        } catch (e) {
            console.warn("无法捕获音频流", e);
        }

        const tracks = [...canvasStream.getVideoTracks()];
        if (audioStream && audioStream.getAudioTracks().length > 0) {
            tracks.push(...audioStream.getAudioTracks());
        }

        const combinedStream = new MediaStream(tracks);
        
        // 3. 初始化 MediaRecorder
        const mimeType = MediaRecorder.isTypeSupported('video/webm; codecs=vp9') 
            ? 'video/webm; codecs=vp9' 
            : 'video/webm';
            
        mediaRecorder = new MediaRecorder(combinedStream, { mimeType });
        recordedChunks = [];

        mediaRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) {
                recordedChunks.push(e.data);
            }
        };

        mediaRecorder.onstop = () => {
            isExporting = false;
            startExportBtn.disabled = false;
            closeExportBtn.disabled = false;
            exportProgressText.textContent = '完成!';
            
            const blob = new Blob(recordedChunks, { type: mimeType });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            a.download = `lyric_video_${res}p.webm`;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
            }, 100);
            
            clearInterval(exportTimer);
            if (isPlaying) togglePlay(); // 停止播放
        };

        // 4. 开始播放和录制
        mediaElement.currentTime = 0;
        mediaElement.playbackRate = 1.0; // 导出时使用原速
        
        // 等待可以播放
        await new Promise(resolve => {
            const onCanPlay = () => {
                mediaElement.removeEventListener('canplay', onCanPlay);
                resolve();
            };
            if (mediaElement.readyState >= 3) {
                resolve();
            } else {
                mediaElement.addEventListener('canplay', onCanPlay);
            }
        });

        mediaRecorder.start();
        await mediaElement.play();

        // 5. 渲染循环
        const drawFrame = () => {
            // 背景
            ctx.fillStyle = '#121212';
            ctx.fillRect(0, 0, width, height);

            // 绘制视频
            if (mediaElement.tagName === 'VIDEO') {
                const vRatio = mediaElement.videoWidth / mediaElement.videoHeight;
                const cRatio = width / height;
                let drawW, drawH, drawX, drawY;

                if (vRatio > cRatio) {
                    drawW = width;
                    drawH = width / vRatio;
                    drawX = 0;
                    drawY = (height - drawH) / 2;
                } else {
                    drawH = height;
                    drawW = height * vRatio;
                    drawY = 0;
                    drawX = (width - drawW) / 2;
                }
                ctx.drawImage(mediaElement, drawX, drawY, drawW, drawH);
            }

            // 绘制歌词
            if (lyrics.length > 0) {
                let currentLyric = '';
                for (let i = 0; i < lyrics.length; i++) {
                    if (mediaElement.currentTime >= lyrics[i].time) {
                        currentLyric = lyrics[i].text;
                    } else {
                        break;
                    }
                }

                if (currentLyric) {
                    ctx.font = `bold ${res === 1080 ? 48 : 32}px ${fontFamily.value}`;
                    ctx.fillStyle = textColor.value;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'bottom';
                    
                    // 添加发光效果
                    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
                    ctx.shadowBlur = 10;
                    ctx.shadowOffsetX = 2;
                    ctx.shadowOffsetY = 2;
                    
                    // 简单的歌词绘制在底部 15% 的位置
                    ctx.fillText(currentLyric, width / 2, height * 0.85);
                    
                    // 重置 shadow
                    ctx.shadowColor = 'transparent';
                    ctx.shadowBlur = 0;
                }
            }

            // 更新进度条
            const progress = (mediaElement.currentTime / mediaElement.duration) * 100;
            exportProgressBar.value = progress;
            exportProgressText.textContent = Math.floor(progress) + '%';

            if (isExporting && !mediaElement.ended) {
                requestAnimationFrame(drawFrame);
            } else if (mediaElement.ended && mediaRecorder.state !== 'inactive') {
                mediaRecorder.stop();
            }
        };

        requestAnimationFrame(drawFrame);
        
        // 监听结束以防万一
        const onEnded = () => {
            if (mediaRecorder.state !== 'inactive') {
                mediaRecorder.stop();
            }
            mediaElement.removeEventListener('ended', onEnded);
        };
        mediaElement.addEventListener('ended', onEnded);
    });
});
