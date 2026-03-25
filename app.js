document.addEventListener('DOMContentLoaded', () => {
    const Core = window.LyricVideoCore;
    const STORAGE_KEY = 'lyric-video-studio-settings-v2';
    const THEMES = {
        default: {
            name: '默认绿光',
            textColor: '#7cffa0',
            karaokeColor: '#ffffff',
            bgStyle: 'none',
            lyricEffect: 'scale',
            layoutTemplate: 'focus',
            karaokeMode: 'karaoke'
        },
        aurora: {
            name: '极光霓彩',
            textColor: '#72f7ff',
            karaokeColor: '#fff6a2',
            bgStyle: 'gradient',
            lyricEffect: 'fade',
            layoutTemplate: 'focus',
            karaokeMode: 'karaoke'
        },
        sunset: {
            name: '日落暖金',
            textColor: '#ffb36b',
            karaokeColor: '#fff0d8',
            bgStyle: 'gradient',
            lyricEffect: 'scale',
            layoutTemplate: 'cinema',
            karaokeMode: 'karaoke'
        },
        mono: {
            name: '黑金极简',
            textColor: '#f4d06f',
            karaokeColor: '#ffffff',
            bgStyle: 'blur',
            lyricEffect: 'typewriter',
            layoutTemplate: 'stage',
            karaokeMode: 'line'
        }
    };

    const elements = {
        statusMessage: document.getElementById('status-message'),
        capabilityBadges: document.getElementById('capability-badges'),
        memoryState: document.getElementById('memory-state'),
        mediaFileName: document.getElementById('media-file-name'),
        lyricFileName: document.getElementById('lyric-file-name'),
        activeThemeName: document.getElementById('active-theme-name'),
        activeTemplateName: document.getElementById('active-template-name'),
        uploadSection: document.getElementById('upload-section'),
        playerSection: document.getElementById('player-section'),
        dropZone: document.getElementById('drop-zone'),
        mediaUpload: document.getElementById('media-upload'),
        lyricUpload: document.getElementById('lyric-upload'),
        startBtn: document.getElementById('start-btn'),
        uploadProgress: document.getElementById('upload-progress'),
        mediaContainer: document.getElementById('media-container'),
        lyricStage: document.getElementById('lyric-stage'),
        lyricContainer: document.getElementById('lyric-container'),
        lyricList: document.getElementById('lyric-list'),
        bgEffect: document.getElementById('bg-effect'),
        playPauseBtn: document.getElementById('play-pause-btn'),
        rewindBtn: document.getElementById('rewind-btn'),
        forwardBtn: document.getElementById('forward-btn'),
        progressBar: document.getElementById('progress-bar'),
        timeCurrent: document.getElementById('time-current'),
        timeTotal: document.getElementById('time-total'),
        speedSelect: document.getElementById('speed-select'),
        settingsBtn: document.getElementById('settings-btn'),
        exportBtn: document.getElementById('export-btn'),
        backBtn: document.getElementById('back-btn'),
        settingsPanel: document.getElementById('settings-panel'),
        exportPanel: document.getElementById('export-panel'),
        closeSettingsBtn: document.getElementById('close-settings-btn'),
        closeExportBtn: document.getElementById('close-export-btn'),
        resetMemoryBtn: document.getElementById('reset-memory-btn'),
        fontFamily: document.getElementById('font-family'),
        textColor: document.getElementById('text-color'),
        karaokeColor: document.getElementById('karaoke-color'),
        textSize: document.getElementById('text-size'),
        textSizeVal: document.getElementById('text-size-val'),
        lyricEffect: document.getElementById('lyric-effect'),
        layoutTemplate: document.getElementById('layout-template'),
        karaokeMode: document.getElementById('karaoke-mode'),
        themePreset: document.getElementById('theme-preset'),
        bgStyle: document.getElementById('bg-style'),
        exportTemplate: document.getElementById('export-template'),
        exportCanvas: document.getElementById('export-canvas'),
        exportProgress: document.getElementById('export-progress'),
        exportProgressBar: document.getElementById('export-progress-bar'),
        exportProgressText: document.getElementById('export-progress-text'),
        exportResolution: document.getElementById('export-resolution'),
        exportFps: document.getElementById('export-fps'),
        startExportBtn: document.getElementById('start-export-btn')
    };

    const state = {
        mediaFile: null,
        lyricFile: null,
        mediaObjectUrl: '',
        mediaElement: null,
        lyrics: [],
        activeLyricIndex: -1,
        isPlaying: false,
        isDraggingProgress: false,
        animationFrameId: null,
        exportAnimationFrameId: null,
        isExporting: false,
        exportCancelled: false,
        mediaRecorder: null,
        recordedChunks: [],
        statusTimer: null,
        blurPreviewVideo: null,
        exportAudioContext: null,
        exportAudioSource: null,
        exportAudioDestination: null,
        exportAudioSourceElement: null,
        settings: {
            fontFamily: 'sans-serif',
            textColor: '#7cffa0',
            karaokeColor: '#ffffff',
            textSize: 26,
            lyricEffect: 'scale',
            layoutTemplate: 'focus',
            karaokeMode: 'karaoke',
            themePreset: 'default',
            bgStyle: 'none',
            exportTemplate: 'auto'
        }
    };

    const capabilities = detectCapabilities();

    function detectCapabilities() {
        return {
            fileReader: typeof File !== 'undefined',
            mediaRecorder: typeof window.MediaRecorder !== 'undefined',
            captureStream: !!HTMLCanvasElement.prototype.captureStream,
            localStorage: canUseLocalStorage(),
            smoothScroll: 'scrollBehavior' in document.documentElement.style
        };
    }

    function canUseLocalStorage() {
        try {
            const key = '__lyric-video-test__';
            localStorage.setItem(key, '1');
            localStorage.removeItem(key);
            return true;
        } catch (error) {
            return false;
        }
    }

    function showStatus(message, type = 'info', persistent = false) {
        elements.statusMessage.textContent = message;
        elements.statusMessage.className = `status-message ${type}`;
        if (state.statusTimer) clearTimeout(state.statusTimer);
        if (!persistent) {
            state.statusTimer = setTimeout(() => {
                elements.statusMessage.classList.add('hidden');
            }, 3600);
        }
    }

    function hideStatus() {
        if (state.statusTimer) clearTimeout(state.statusTimer);
        elements.statusMessage.classList.add('hidden');
    }

    function updateMemoryState(message) {
        elements.memoryState.textContent = message;
    }

    function renderCapabilityBadges() {
        const items = [
            ['导出录制', capabilities.mediaRecorder && capabilities.captureStream],
            ['本地记忆', capabilities.localStorage],
            ['平滑滚动', capabilities.smoothScroll]
        ];
        elements.capabilityBadges.innerHTML = '';
        items.forEach(([label, supported]) => {
            const badge = document.createElement('div');
            badge.className = `capability-badge${supported ? '' : ' unsupported'}`;
            badge.textContent = `${label} ${supported ? '可用' : '受限'}`;
            elements.capabilityBadges.appendChild(badge);
        });
    }

    function loadSavedSettings() {
        if (!capabilities.localStorage) {
            updateMemoryState('当前浏览器不支持最近配置记忆');
            return;
        }

        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) {
                updateMemoryState('尚未保存个性化配置');
                return;
            }
            const parsed = JSON.parse(raw);
            state.settings = { ...state.settings, ...parsed };
            updateMemoryState(`已恢复最近配置：${THEMES[state.settings.themePreset]?.name || '自定义主题'}`);
        } catch (error) {
            updateMemoryState('最近配置损坏，已回退默认设置');
        }
    }

    function saveSettings() {
        if (!capabilities.localStorage) return;
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state.settings));
            updateMemoryState(`最近配置已保存：${THEMES[state.settings.themePreset]?.name || '自定义主题'}`);
        } catch (error) {
            updateMemoryState('当前环境无法写入最近配置');
        }
    }

    function resetStoredSettings() {
        if (!capabilities.localStorage) return;
        try {
            localStorage.removeItem(STORAGE_KEY);
            updateMemoryState('最近配置已清空');
        } catch (error) {
            updateMemoryState('当前环境无法清除最近配置');
        }
    }

    function populateControlsFromSettings() {
        elements.fontFamily.value = state.settings.fontFamily;
        elements.textColor.value = state.settings.textColor;
        elements.karaokeColor.value = state.settings.karaokeColor;
        elements.textSize.value = state.settings.textSize;
        elements.textSizeVal.textContent = `${state.settings.textSize}px`;
        elements.lyricEffect.value = state.settings.lyricEffect;
        elements.layoutTemplate.value = state.settings.layoutTemplate;
        elements.karaokeMode.value = state.settings.karaokeMode;
        elements.themePreset.value = state.settings.themePreset;
        elements.bgStyle.value = state.settings.bgStyle;
        elements.exportTemplate.value = state.settings.exportTemplate;
    }

    function applySettings() {
        document.documentElement.style.setProperty('--lyric-font-family', state.settings.fontFamily);
        document.documentElement.style.setProperty('--lyric-color', state.settings.textColor);
        document.documentElement.style.setProperty('--karaoke-color', state.settings.karaokeColor);
        document.documentElement.style.setProperty('--lyric-font-size', `${state.settings.textSize}px`);
        elements.textSizeVal.textContent = `${state.settings.textSize}px`;

        elements.playerSection.classList.remove('theme-aurora', 'theme-sunset', 'theme-mono');
        if (state.settings.themePreset !== 'default') {
            elements.playerSection.classList.add(`theme-${state.settings.themePreset}`);
        }

        elements.lyricContainer.className = `lyric-effect-${state.settings.lyricEffect}`;
        elements.lyricStage.className = `template-${state.settings.layoutTemplate}`;
        elements.activeThemeName.textContent = THEMES[state.settings.themePreset]?.name || '自定义主题';
        elements.activeTemplateName.textContent = ({
            focus: '聚焦堆叠模板',
            cinema: '电影字幕模板',
            stage: '舞台海报模板'
        })[state.settings.layoutTemplate];

        Array.from(elements.lyricList.children).forEach((line) => {
            if (line.classList.contains('lyric-line')) {
                line.dataset.karaokeMode = state.settings.karaokeMode;
            }
        });

        updateBackgroundPreview();
        syncLyrics(state.mediaElement ? state.mediaElement.currentTime : 0);
        saveSettings();
    }

    function applyThemePreset(themeKey) {
        const theme = THEMES[themeKey];
        if (!theme) return;
        state.settings = {
            ...state.settings,
            themePreset: themeKey,
            textColor: theme.textColor,
            karaokeColor: theme.karaokeColor,
            bgStyle: theme.bgStyle,
            lyricEffect: theme.lyricEffect,
            layoutTemplate: theme.layoutTemplate,
            karaokeMode: theme.karaokeMode
        };
        populateControlsFromSettings();
        applySettings();
    }

    function updateFileLabels() {
        elements.mediaFileName.textContent = state.mediaFile ? state.mediaFile.name : '未选择媒体文件';
        elements.lyricFileName.textContent = state.lyricFile ? state.lyricFile.name : '未选择歌词文件';
    }

    function syncInputFiles(input, file) {
        if (!file) return;
        if (typeof DataTransfer === 'undefined') return;
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);
        input.files = dataTransfer.files;
    }

    function applySelectedFiles(partial) {
        if (partial.mediaFile) {
            state.mediaFile = partial.mediaFile;
            syncInputFiles(elements.mediaUpload, partial.mediaFile);
        }

        if (partial.lyricFile) {
            state.lyricFile = partial.lyricFile;
            syncInputFiles(elements.lyricUpload, partial.lyricFile);
        }

        updateFileLabels();
        updateStartState();
    }

    function updateStartState() {
        elements.startBtn.disabled = !state.mediaFile;
    }

    function setParsingState(active, label) {
        elements.uploadProgress.classList.toggle('hidden', !active);
        elements.uploadProgress.textContent = label || '解析中...';
    }

    function cleanupMediaObjectUrl() {
        if (state.mediaObjectUrl) {
            URL.revokeObjectURL(state.mediaObjectUrl);
            state.mediaObjectUrl = '';
        }
    }

    function cleanupExportAudio() {
        if (state.exportAudioContext) {
            state.exportAudioContext.close().catch(() => {});
        }
        state.exportAudioContext = null;
        state.exportAudioSource = null;
        state.exportAudioDestination = null;
        state.exportAudioSourceElement = null;
    }

    function cleanupMediaElement() {
        if (!state.mediaElement) return;
        state.mediaElement.pause();
        state.mediaElement.src = '';
        state.mediaElement.load();
        state.mediaElement = null;
    }

    function cleanupBackgroundPreview() {
        if (state.blurPreviewVideo) {
            state.blurPreviewVideo.pause();
            state.blurPreviewVideo.src = '';
            state.blurPreviewVideo.load();
            state.blurPreviewVideo = null;
        }
        elements.bgEffect.innerHTML = '';
        elements.bgEffect.className = 'hidden';
    }

    function syncBackgroundPreview() {
        if (!state.blurPreviewVideo || !state.mediaElement) return;
        const video = state.blurPreviewVideo;
        if (state.mediaElement.paused || state.mediaElement.ended) {
            video.pause();
            return;
        }
        if (Math.abs(video.currentTime - state.mediaElement.currentTime) > 0.2) {
            try {
                video.currentTime = state.mediaElement.currentTime;
            } catch (error) {}
        }
        video.play().catch(() => {});
    }

    function updateBackgroundPreview() {
        cleanupBackgroundPreview();
        const mode = state.settings.bgStyle;
        if (mode === 'none') return;

        elements.bgEffect.className = mode === 'blur' ? 'bg-blur' : `bg-${mode}`;
        if (mode === 'blur' && state.mediaElement && state.mediaElement.tagName === 'VIDEO') {
            const preview = document.createElement('video');
            preview.src = state.mediaElement.currentSrc || state.mediaElement.src;
            preview.muted = true;
            preview.loop = true;
            preview.playsInline = true;
            preview.autoplay = true;
            elements.bgEffect.appendChild(preview);
            state.blurPreviewVideo = preview;
            syncBackgroundPreview();
        } else if (mode === 'blur' && (!state.mediaElement || state.mediaElement.tagName !== 'VIDEO')) {
            elements.bgEffect.className = 'bg-gradient';
        }
    }

    function createMediaElement(file) {
        const mediaUrl = URL.createObjectURL(file);
        state.mediaObjectUrl = mediaUrl;
        const element = file.type.startsWith('video/') ? document.createElement('video') : document.createElement('audio');
        element.src = mediaUrl;
        element.playsInline = true;
        element.preload = 'auto';
        if (element.tagName === 'AUDIO') {
            element.controls = true;
        }
        return element;
    }

    async function parseLyricFile(file) {
        if (!file) return [];
        const ext = file.name.toLowerCase().split('.').pop();
        const text = await file.text();
        if (ext === 'lrc') return Core.enrichLyrics(Core.parseLRC(text));
        if (ext === 'srt') return Core.enrichLyrics(Core.parseSRT(text));
        throw new Error('不支持的歌词格式');
    }

    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function createLineMarkup(line, index) {
        if (state.settings.karaokeMode === 'line') {
            return `<div class="lyric-line" data-index="${index}" data-karaoke-mode="line">${escapeHtml(line.text).replace(/\n/g, '<br>')}</div>`;
        }

        const html = line.words.map((word) => {
            const char = word.text === ' ' ? '&nbsp;' : word.text === '\n' ? '<br>' : escapeHtml(word.text);
            if (!word.visible) return `<span class="lyric-char waiting" data-visible="false">${char}</span>`;
            return `<span class="lyric-char waiting" data-visible="true">${char}</span>`;
        }).join('');

        return `<div class="lyric-line" data-index="${index}" data-karaoke-mode="${state.settings.karaokeMode}">${html}</div>`;
    }

    function renderLyrics() {
        elements.lyricList.innerHTML = '';
        state.activeLyricIndex = -1;

        if (!state.lyrics.length) {
            const placeholder = document.createElement('div');
            placeholder.className = 'lyric-line active';
            placeholder.textContent = '暂无歌词 / No Lyrics';
            elements.lyricList.appendChild(placeholder);
            return;
        }

        const fragment = document.createDocumentFragment();
        state.lyrics.forEach((line, index) => {
            const wrapper = document.createElement('div');
            wrapper.innerHTML = createLineMarkup(line, index);
            fragment.appendChild(wrapper.firstChild);
        });
        elements.lyricList.appendChild(fragment);
    }

    function scrollLineIntoView(targetLine) {
        if (!targetLine) return;
        const top = targetLine.offsetTop - elements.lyricContainer.clientHeight / 2 + targetLine.clientHeight / 2;
        if (capabilities.smoothScroll) {
            elements.lyricContainer.scrollTo({ top, behavior: 'smooth' });
        } else {
            elements.lyricContainer.scrollTop = top;
        }
    }

    function applyKaraokeToLine(lineElement, lyric, currentTime) {
        if (!lineElement || state.settings.karaokeMode === 'line') return;
        const progress = Core.getKaraokeProgress(lyric, currentTime);
        const visibleChars = Array.from(lineElement.querySelectorAll('.lyric-char[data-visible="true"]'));
        visibleChars.forEach((charElement, index) => {
            charElement.classList.toggle('sung', index < progress.activeCount);
            charElement.classList.toggle('waiting', index >= progress.activeCount);
        });
    }

    function syncLyrics(currentTime) {
        if (!state.lyrics.length) return;
        const nextIndex = Core.getLineIndexAtTime(state.lyrics, currentTime);
        const lineElements = Array.from(elements.lyricList.querySelectorAll('.lyric-line'));
        lineElements.forEach((lineElement, index) => {
            lineElement.classList.toggle('active', index === nextIndex);
            lineElement.classList.toggle('previous', index === nextIndex - 1);
            lineElement.classList.toggle('next', index === nextIndex + 1);
            if (index >= Math.max(0, nextIndex - 1) && index <= Math.min(lineElements.length - 1, nextIndex + 1)) {
                applyKaraokeToLine(lineElement, state.lyrics[index], currentTime);
            }
        });

        if (nextIndex !== state.activeLyricIndex && nextIndex >= 0) {
            state.activeLyricIndex = nextIndex;
            scrollLineIntoView(lineElements[nextIndex]);
        }
    }

    function updateLoop() {
        if (!state.mediaElement) return;
        const currentTime = state.mediaElement.currentTime;
        if (!state.isDraggingProgress) {
            elements.progressBar.value = currentTime;
            elements.timeCurrent.textContent = Core.formatTime(currentTime);
        }
        syncLyrics(currentTime);
        syncBackgroundPreview();
        if (state.isPlaying) {
            state.animationFrameId = requestAnimationFrame(updateLoop);
        }
    }

    function bindMediaElement(element) {
        element.addEventListener('loadedmetadata', () => {
            elements.progressBar.max = element.duration || 0;
            elements.progressBar.value = 0;
            elements.timeCurrent.textContent = '00:00';
            elements.timeTotal.textContent = Core.formatTime(element.duration);
            element.playbackRate = parseFloat(elements.speedSelect.value);
        });

        element.addEventListener('play', () => {
            state.isPlaying = true;
            elements.playPauseBtn.textContent = '暂停';
            updateLoop();
            syncBackgroundPreview();
        });

        element.addEventListener('pause', () => {
            state.isPlaying = false;
            elements.playPauseBtn.textContent = '播放';
            if (state.animationFrameId) cancelAnimationFrame(state.animationFrameId);
            syncBackgroundPreview();
        });

        element.addEventListener('ended', () => {
            state.isPlaying = false;
            elements.playPauseBtn.textContent = '播放';
            if (state.animationFrameId) cancelAnimationFrame(state.animationFrameId);
            elements.progressBar.value = 0;
            elements.timeCurrent.textContent = '00:00';
            syncLyrics(0);
        });

        element.addEventListener('error', () => {
            showStatus('媒体文件无法播放，请更换更兼容的音视频格式。', 'error', true);
        });
    }

    async function startPlaybackFlow() {
        if (!state.mediaFile) {
            showStatus('请先选择媒体文件。', 'warning');
            return;
        }

        hideStatus();
        cleanupMediaObjectUrl();
        cleanupMediaElement();
        cleanupBackgroundPreview();
        cleanupExportAudio();
        elements.mediaContainer.innerHTML = '';
        state.lyrics = [];
        state.activeLyricIndex = -1;

        const mediaElement = createMediaElement(state.mediaFile);
        state.mediaElement = mediaElement;
        elements.mediaContainer.appendChild(mediaElement);
        bindMediaElement(mediaElement);

        try {
            if (state.lyricFile) {
                setParsingState(true, `解析 ${state.lyricFile.name}...`);
                state.lyrics = await parseLyricFile(state.lyricFile);
                setParsingState(false);
                if (state.lyrics.length) {
                    showStatus(`已载入 ${state.lyrics.length} 行歌词，逐字卡拉 OK 已准备就绪。`, 'success');
                } else {
                    showStatus('歌词文件已读取，但没有解析出有效时间轴。', 'warning');
                }
            } else {
                showStatus('当前未上传歌词文件，将以纯媒体模式播放。', 'info');
            }
        } catch (error) {
            console.error(error);
            setParsingState(false);
            showStatus(error.message || '歌词解析失败，已切换为仅媒体播放。', 'warning');
        }

        renderLyrics();
        applySettings();
        elements.uploadSection.classList.remove('active');
        elements.playerSection.classList.add('active');
        elements.playerSection.classList.remove('hidden');
        elements.uploadSection.classList.add('hidden');
    }

    function togglePlay() {
        if (!state.mediaElement) return;
        if (state.mediaElement.paused) {
            state.mediaElement.play().catch((error) => {
                console.error(error);
                showStatus('播放失败，请确认文件格式与浏览器兼容。', 'error');
            });
        } else {
            state.mediaElement.pause();
        }
    }

    function seekBy(delta) {
        if (!state.mediaElement) return;
        const duration = Number.isFinite(state.mediaElement.duration) ? state.mediaElement.duration : 0;
        const nextTime = Math.max(0, Math.min(state.mediaElement.currentTime + delta, duration || state.mediaElement.currentTime + delta));
        state.mediaElement.currentTime = nextTime;
        elements.progressBar.value = nextTime;
        elements.timeCurrent.textContent = Core.formatTime(nextTime);
        syncLyrics(nextTime);
        syncBackgroundPreview();
    }

    function resetToUploadView() {
        if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
            state.exportCancelled = true;
            state.mediaRecorder.stop();
        }

        if (state.animationFrameId) cancelAnimationFrame(state.animationFrameId);
        if (state.exportAnimationFrameId) cancelAnimationFrame(state.exportAnimationFrameId);

        cleanupMediaElement();
        cleanupMediaObjectUrl();
        cleanupBackgroundPreview();
        cleanupExportAudio();

        state.isPlaying = false;
        state.isExporting = false;
        state.lyrics = [];
        state.activeLyricIndex = -1;
        state.mediaFile = null;
        state.lyricFile = null;
        state.mediaRecorder = null;
        state.recordedChunks = [];

        elements.mediaContainer.innerHTML = '';
        elements.lyricList.innerHTML = '<div class="lyric-line">暂无歌词</div>';
        elements.settingsPanel.classList.add('hidden');
        elements.exportPanel.classList.add('hidden');
        elements.exportProgress.classList.add('hidden');
        elements.exportProgressBar.value = 0;
        elements.exportProgressText.textContent = '0%';
        elements.progressBar.value = 0;
        elements.timeCurrent.textContent = '00:00';
        elements.timeTotal.textContent = '00:00';
        elements.playPauseBtn.textContent = '播放';
        elements.mediaUpload.value = '';
        elements.lyricUpload.value = '';
        updateFileLabels();
        updateStartState();

        elements.playerSection.classList.remove('active');
        elements.playerSection.classList.add('hidden');
        elements.uploadSection.classList.add('active');
        elements.uploadSection.classList.remove('hidden');
    }

    function renderDropSelection(files) {
        const classified = Core.classifyFiles(files);
        applySelectedFiles(classified);
        if (classified.unknownFiles.length) {
            showStatus(`忽略了 ${classified.unknownFiles.length} 个不支持的文件。`, 'warning');
        }
        if (classified.mediaFile || classified.lyricFile) {
            showStatus('拖拽文件已接收，点击开始播放即可进入预览。', 'success');
        }
    }

    function registerDropZone() {
        ['dragenter', 'dragover'].forEach((eventName) => {
            elements.dropZone.addEventListener(eventName, (event) => {
                event.preventDefault();
                elements.dropZone.classList.add('drag-active');
            });
        });

        ['dragleave', 'drop'].forEach((eventName) => {
            elements.dropZone.addEventListener(eventName, (event) => {
                event.preventDefault();
                if (eventName === 'drop') {
                    renderDropSelection(event.dataTransfer.files);
                }
                elements.dropZone.classList.remove('drag-active');
            });
        });
    }

    function buildExportAudioStream() {
        const element = state.mediaElement;
        if (!element) return null;
        if (typeof element.captureStream === 'function') return element.captureStream();
        if (typeof element.mozCaptureStream === 'function') return element.mozCaptureStream();
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return null;

        if (state.exportAudioSourceElement && state.exportAudioSourceElement !== element) {
            cleanupExportAudio();
        }

        if (!state.exportAudioContext) {
            state.exportAudioContext = new AudioContext();
        }

        if (!state.exportAudioDestination) {
            state.exportAudioDestination = state.exportAudioContext.createMediaStreamDestination();
        }

        if (!state.exportAudioSource) {
            state.exportAudioSource = state.exportAudioContext.createMediaElementSource(element);
            state.exportAudioSource.connect(state.exportAudioDestination);
            state.exportAudioSource.connect(state.exportAudioContext.destination);
            state.exportAudioSourceElement = element;
        }

        return state.exportAudioDestination.stream;
    }

    function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
        const rawLines = String(text || '').split('\n');
        const lines = [];
        rawLines.forEach((rawLine) => {
            let current = '';
            Array.from(rawLine).forEach((char) => {
                const candidate = current + char;
                if (ctx.measureText(candidate).width > maxWidth && current) {
                    lines.push(current);
                    current = char;
                } else {
                    current = candidate;
                }
            });
            lines.push(current || ' ');
        });
        lines.forEach((line, index) => {
            ctx.fillText(line, x, y + index * lineHeight, maxWidth);
        });
        return lines.length;
    }

    function renderExportBackground(ctx, width, height, currentTime) {
        if (state.settings.bgStyle === 'gradient') {
            const gradient = ctx.createLinearGradient(0, 0, width, height);
            gradient.addColorStop(0, '#ff93b1');
            gradient.addColorStop(0.5, '#7497ff');
            gradient.addColorStop(1, '#60ffcd');
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, width, height);
            return;
        }

        if (state.settings.bgStyle === 'particles') {
            ctx.fillStyle = '#0c0f17';
            ctx.fillRect(0, 0, width, height);
            ctx.fillStyle = 'rgba(255,255,255,0.16)';
            const offset = Math.floor(currentTime * 44) % 100;
            for (let x = -100; x < width + 100; x += 100) {
                for (let y = -100; y < height + 100; y += 100) {
                    ctx.beginPath();
                    ctx.arc(x + offset * 0.4, y + offset * 0.35, 2, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            return;
        }

        ctx.fillStyle = '#090b12';
        ctx.fillRect(0, 0, width, height);

        if (state.settings.bgStyle === 'blur' && state.mediaElement && state.mediaElement.tagName === 'VIDEO') {
            try {
                ctx.save();
                ctx.filter = 'blur(32px) brightness(0.6)';
                ctx.drawImage(state.mediaElement, -width * 0.05, -height * 0.05, width * 1.1, height * 1.1);
                ctx.restore();
            } catch (error) {}
        }
    }

    function drawFocusTemplate(ctx, activeIndex, width, height, scaleFactor) {
        const current = activeIndex >= 0 ? state.lyrics[activeIndex] : null;
        const previous = activeIndex > 0 ? state.lyrics[activeIndex - 1] : null;
        const next = activeIndex >= 0 && activeIndex < state.lyrics.length - 1 ? state.lyrics[activeIndex + 1] : null;
        const mainSize = Math.round(state.settings.textSize * scaleFactor);
        const subSize = Math.round(mainSize * 0.56);
        const maxWidth = width * 0.84;
        const centerY = height * 0.78;

        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 6;

        if (previous) {
            ctx.font = `600 ${subSize}px ${state.settings.fontFamily}`;
            ctx.fillStyle = 'rgba(255,255,255,0.44)';
            ctx.textBaseline = 'bottom';
            drawWrappedText(ctx, previous.text, width / 2, centerY - mainSize * 1.75, maxWidth, subSize * 1.35);
        }

        if (current) {
            ctx.font = `700 ${mainSize}px ${state.settings.fontFamily}`;
            ctx.fillStyle = state.settings.textColor;
            ctx.textBaseline = 'bottom';
            drawWrappedText(ctx, current.text, width / 2, centerY, maxWidth, mainSize * 1.28);
        }

        if (next) {
            ctx.font = `600 ${subSize}px ${state.settings.fontFamily}`;
            ctx.fillStyle = 'rgba(255,255,255,0.34)';
            ctx.textBaseline = 'top';
            drawWrappedText(ctx, next.text, width / 2, centerY + mainSize * 0.6, maxWidth, subSize * 1.35);
        }
    }

    function drawCinemaTemplate(ctx, activeIndex, width, height, scaleFactor) {
        const current = activeIndex >= 0 ? state.lyrics[activeIndex] : null;
        if (!current) return;
        const fontSize = Math.round(state.settings.textSize * scaleFactor);
        const baseY = height * 0.88;
        const maxWidth = width * 0.78;
        const lineHeight = fontSize * 1.26;
        const lineCount = String(current.text).split('\n').length;
        const barHeight = lineHeight * (lineCount + 1.8);

        ctx.fillStyle = 'rgba(0,0,0,0.56)';
        ctx.fillRect(width * 0.08, baseY - barHeight, width * 0.84, barHeight + 24);
        ctx.textAlign = 'center';
        ctx.font = `700 ${fontSize}px ${state.settings.fontFamily}`;
        ctx.fillStyle = state.settings.textColor;
        ctx.textBaseline = 'bottom';
        drawWrappedText(ctx, current.text, width / 2, baseY - 18, maxWidth, lineHeight);
    }

    function drawStageTemplate(ctx, activeIndex, width, height, scaleFactor, currentTime) {
        const current = activeIndex >= 0 ? state.lyrics[activeIndex] : null;
        if (!current) return;
        const fontSize = Math.round(state.settings.textSize * scaleFactor * 1.06);
        const maxWidth = width * 0.7;
        const x = width / 2;
        const y = height * 0.72;

        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        const cardX = width * 0.14;
        const cardY = height * 0.5;
        const cardWidth = width * 0.72;
        const cardHeight = height * 0.26;
        const radius = 26;

        if (typeof ctx.roundRect === 'function') {
            ctx.beginPath();
            ctx.roundRect(cardX, cardY, cardWidth, cardHeight, radius);
            ctx.fill();
            ctx.stroke();
        } else {
            ctx.fillRect(cardX, cardY, cardWidth, cardHeight);
            ctx.strokeRect(cardX, cardY, cardWidth, cardHeight);
        }

        const pulse = 0.5 + 0.5 * Math.sin(currentTime * 3.2);
        ctx.shadowColor = state.settings.textColor;
        ctx.shadowBlur = 16 + pulse * 22;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `800 ${fontSize}px ${state.settings.fontFamily}`;
        ctx.fillStyle = state.settings.textColor;
        drawWrappedText(ctx, current.text, x, y, maxWidth, fontSize * 1.28);
        ctx.restore();
    }

    function drawExportKaraokeProgress(ctx, activeLine, width, height) {
        if (!activeLine || state.settings.karaokeMode !== 'karaoke') return;
        const progress = Core.getKaraokeProgress(activeLine, state.mediaElement.currentTime);
        const barWidth = width * 0.28;
        const barHeight = Math.max(8, height * 0.008);
        const x = (width - barWidth) / 2;
        const y = height * 0.93;

        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(x, y, barWidth, barHeight);
        ctx.fillStyle = state.settings.karaokeColor;
        ctx.fillRect(x, y, barWidth * progress.ratio, barHeight);
    }

    function drawExportLyrics(ctx, width, height, templateMode, scaleFactor) {
        if (!state.lyrics.length) return;
        const activeIndex = Core.getLineIndexAtTime(state.lyrics, state.mediaElement.currentTime);
        if (templateMode === 'cinema') {
            drawCinemaTemplate(ctx, activeIndex, width, height, scaleFactor);
        } else if (templateMode === 'stage') {
            drawStageTemplate(ctx, activeIndex, width, height, scaleFactor, state.mediaElement.currentTime);
        } else {
            drawFocusTemplate(ctx, activeIndex, width, height, scaleFactor);
        }
        drawExportKaraokeProgress(ctx, activeIndex >= 0 ? state.lyrics[activeIndex] : null, width, height);
    }

    async function startExport() {
        if (!state.mediaElement || state.isExporting) return;
        if (!capabilities.mediaRecorder || !capabilities.captureStream) {
            showStatus('当前浏览器不支持导出录制，请更换 Chrome、Edge 或新版 Safari。', 'error', true);
            return;
        }

        const mimeType = Core.chooseSupportedMimeType(window.MediaRecorder);
        if (!mimeType) {
            showStatus('当前浏览器没有可用的视频编码器，导出已阻止。', 'error', true);
            return;
        }

        state.isExporting = true;
        state.exportCancelled = false;
        state.recordedChunks = [];
        elements.startExportBtn.disabled = true;
        elements.closeExportBtn.disabled = false;
        elements.exportProgress.classList.remove('hidden');
        elements.exportProgressBar.value = 0;
        elements.exportProgressText.textContent = '0%';

        const resolution = parseInt(elements.exportResolution.value, 10);
        const width = resolution === 1080 ? 1920 : 1280;
        const height = resolution === 1080 ? 1080 : 720;
        const fps = parseInt(elements.exportFps.value, 10);
        const templateMode = elements.exportTemplate.value === 'auto' ? state.settings.layoutTemplate : elements.exportTemplate.value;

        elements.exportCanvas.width = width;
        elements.exportCanvas.height = height;
        const ctx = elements.exportCanvas.getContext('2d', { alpha: false });
        const canvasStream = elements.exportCanvas.captureStream(fps);

        let audioStream = null;
        try {
            audioStream = buildExportAudioStream();
        } catch (error) {
            console.warn(error);
            showStatus('导出时未能捕获音频流，将尝试导出静音视频。', 'warning');
        }

        const tracks = [...canvasStream.getVideoTracks()];
        if (audioStream && audioStream.getAudioTracks().length) {
            tracks.push(...audioStream.getAudioTracks());
        }

        state.mediaRecorder = new MediaRecorder(new MediaStream(tracks), mimeType ? { mimeType } : undefined);
        state.mediaRecorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) {
                state.recordedChunks.push(event.data);
            }
        };

        state.mediaRecorder.onstop = () => {
            state.isExporting = false;
            elements.startExportBtn.disabled = false;
            elements.closeExportBtn.disabled = false;
            elements.exportProgress.classList.add('hidden');
            if (state.exportAnimationFrameId) cancelAnimationFrame(state.exportAnimationFrameId);
            state.mediaElement.playbackRate = parseFloat(elements.speedSelect.value);

            if (state.exportCancelled) {
                state.exportCancelled = false;
                elements.exportPanel.classList.add('hidden');
                return;
            }

            const blob = new Blob(state.recordedChunks, { type: mimeType || 'video/webm' });
            const url = URL.createObjectURL(blob);
            const download = document.createElement('a');
            download.href = url;
            download.download = `lyric_video_${resolution}p.${(mimeType || 'video/webm').includes('mp4') ? 'mp4' : 'webm'}`;
            document.body.appendChild(download);
            download.click();
            download.remove();
            setTimeout(() => URL.revokeObjectURL(url), 200);
            elements.exportPanel.classList.add('hidden');
            showStatus(`导出完成，模板与逐字效果已同步输出。`, 'success');
        };

        state.mediaElement.currentTime = 0;
        state.mediaElement.playbackRate = 1;

        await new Promise((resolve) => {
            if (state.mediaElement.readyState >= 3) {
                resolve();
                return;
            }
            const onCanPlay = () => {
                state.mediaElement.removeEventListener('canplay', onCanPlay);
                resolve();
            };
            state.mediaElement.addEventListener('canplay', onCanPlay);
        });

        state.mediaRecorder.start(1000);
        await state.mediaElement.play();

        const scaleFactor = resolution === 1080 ? 2.1 : 1.58;
        const drawFrame = () => {
            renderExportBackground(ctx, width, height, state.mediaElement.currentTime);

            if (state.mediaElement.tagName === 'VIDEO') {
                const source = state.mediaElement;
                const videoRatio = source.videoWidth / source.videoHeight;
                const canvasRatio = width / height;
                let drawWidth;
                let drawHeight;
                let drawX;
                let drawY;

                if (videoRatio > canvasRatio) {
                    drawWidth = width;
                    drawHeight = width / videoRatio;
                    drawX = 0;
                    drawY = (height - drawHeight) / 2;
                } else {
                    drawHeight = height;
                    drawWidth = height * videoRatio;
                    drawX = (width - drawWidth) / 2;
                    drawY = 0;
                }
                ctx.drawImage(source, drawX, drawY, drawWidth, drawHeight);
            }

            drawExportLyrics(ctx, width, height, templateMode, scaleFactor);

            const progress = state.mediaElement.duration ? (state.mediaElement.currentTime / state.mediaElement.duration) * 100 : 0;
            elements.exportProgressBar.value = progress;
            elements.exportProgressText.textContent = `${Math.min(100, Math.floor(progress))}%`;

            if (!state.isExporting) return;
            if (!state.mediaElement.ended) {
                state.exportAnimationFrameId = requestAnimationFrame(drawFrame);
            } else if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
                state.mediaRecorder.stop();
            }
        };

        drawFrame();
    }

    function registerEvents() {
        elements.mediaUpload.addEventListener('change', () => {
            applySelectedFiles({ mediaFile: elements.mediaUpload.files[0] || null });
        });

        elements.lyricUpload.addEventListener('change', () => {
            applySelectedFiles({ lyricFile: elements.lyricUpload.files[0] || null });
        });

        elements.startBtn.addEventListener('click', startPlaybackFlow);
        elements.playPauseBtn.addEventListener('click', togglePlay);
        elements.rewindBtn.addEventListener('click', () => seekBy(-5));
        elements.forwardBtn.addEventListener('click', () => seekBy(5));
        elements.settingsBtn.addEventListener('click', () => elements.settingsPanel.classList.remove('hidden'));
        elements.closeSettingsBtn.addEventListener('click', () => elements.settingsPanel.classList.add('hidden'));
        elements.exportBtn.addEventListener('click', () => elements.exportPanel.classList.remove('hidden'));
        elements.closeExportBtn.addEventListener('click', () => {
            if (state.isExporting && state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
                state.exportCancelled = true;
                state.mediaRecorder.stop();
                if (state.mediaElement) state.mediaElement.pause();
                showStatus('导出已取消。', 'warning');
            }
            elements.exportPanel.classList.add('hidden');
        });
        elements.backBtn.addEventListener('click', resetToUploadView);
        elements.resetMemoryBtn.addEventListener('click', () => {
            resetStoredSettings();
            state.settings = {
                ...state.settings,
                ...THEMES.default,
                fontFamily: 'sans-serif',
                textSize: 26,
                themePreset: 'default',
                exportTemplate: 'auto'
            };
            populateControlsFromSettings();
            applySettings();
            showStatus('最近配置已重置为默认主题。', 'success');
        });

        elements.progressBar.addEventListener('input', () => {
            state.isDraggingProgress = true;
            const value = parseFloat(elements.progressBar.value);
            elements.timeCurrent.textContent = Core.formatTime(value);
            syncLyrics(value);
        });

        elements.progressBar.addEventListener('change', () => {
            state.isDraggingProgress = false;
            if (!state.mediaElement) return;
            state.mediaElement.currentTime = parseFloat(elements.progressBar.value);
            elements.timeCurrent.textContent = Core.formatTime(state.mediaElement.currentTime);
            syncLyrics(state.mediaElement.currentTime);
        });

        elements.speedSelect.addEventListener('change', () => {
            if (state.mediaElement && !state.isExporting) {
                state.mediaElement.playbackRate = parseFloat(elements.speedSelect.value);
            }
        });

        elements.fontFamily.addEventListener('change', () => {
            state.settings.fontFamily = elements.fontFamily.value;
            applySettings();
        });

        elements.textColor.addEventListener('input', () => {
            state.settings.textColor = elements.textColor.value;
            applySettings();
        });

        elements.karaokeColor.addEventListener('input', () => {
            state.settings.karaokeColor = elements.karaokeColor.value;
            applySettings();
        });

        elements.textSize.addEventListener('input', () => {
            state.settings.textSize = parseInt(elements.textSize.value, 10);
            applySettings();
        });

        elements.lyricEffect.addEventListener('change', () => {
            state.settings.lyricEffect = elements.lyricEffect.value;
            applySettings();
        });

        elements.layoutTemplate.addEventListener('change', () => {
            state.settings.layoutTemplate = elements.layoutTemplate.value;
            applySettings();
        });

        elements.karaokeMode.addEventListener('change', () => {
            state.settings.karaokeMode = elements.karaokeMode.value;
            renderLyrics();
            applySettings();
        });

        elements.themePreset.addEventListener('change', () => {
            applyThemePreset(elements.themePreset.value);
        });

        elements.bgStyle.addEventListener('change', () => {
            state.settings.bgStyle = elements.bgStyle.value;
            applySettings();
        });

        elements.exportTemplate.addEventListener('change', () => {
            state.settings.exportTemplate = elements.exportTemplate.value;
            saveSettings();
        });

        elements.startExportBtn.addEventListener('click', startExport);

        elements.lyricList.addEventListener('click', (event) => {
            const targetLine = event.target.closest('.lyric-line');
            if (!targetLine || !state.mediaElement) return;
            const index = parseInt(targetLine.dataset.index, 10);
            if (!Number.isFinite(index) || !state.lyrics[index]) return;
            state.mediaElement.currentTime = state.lyrics[index].time;
            syncLyrics(state.mediaElement.currentTime);
            if (!state.isPlaying) togglePlay();
        });

        document.addEventListener('keydown', (event) => {
            const tagName = document.activeElement ? document.activeElement.tagName : '';
            if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tagName)) return;
            if (!elements.playerSection.classList.contains('active')) return;

            if (event.code === 'Space') {
                event.preventDefault();
                togglePlay();
            } else if (event.code === 'ArrowLeft') {
                event.preventDefault();
                seekBy(-5);
            } else if (event.code === 'ArrowRight') {
                event.preventDefault();
                seekBy(5);
            } else if (event.code === 'Escape') {
                elements.settingsPanel.classList.add('hidden');
                if (!state.isExporting) elements.exportPanel.classList.add('hidden');
            }
        });
    }

    renderCapabilityBadges();
    loadSavedSettings();
    populateControlsFromSettings();
    applySettings();
    updateFileLabels();
    updateStartState();
    registerDropZone();
    registerEvents();

    if (!capabilities.mediaRecorder || !capabilities.captureStream) {
        showStatus('检测到当前浏览器导出能力受限，预览功能仍可正常使用。', 'warning');
    }
});
