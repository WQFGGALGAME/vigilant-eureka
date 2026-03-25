(function (global) {
    function normalizeText(text) {
        return String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    }

    function formatTime(seconds) {
        if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
        const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
        const remain = Math.floor(seconds % 60).toString().padStart(2, '0');
        return `${minutes}:${remain}`;
    }

    function parseLRC(input) {
        const lines = normalizeText(input).split('\n');
        const parsed = [];
        const timeRegEx = /\[(\d{2,}):(\d{2})(?:\.(\d{2,3}))?\]/g;

        lines.forEach((rawLine) => {
            const line = rawLine.trim();
            if (!line) return;
            timeRegEx.lastIndex = 0;
            const times = [];
            let match;

            while ((match = timeRegEx.exec(line)) !== null) {
                const minutes = parseInt(match[1], 10);
                const seconds = parseInt(match[2], 10);
                const decimals = match[3] || '0';
                const ms = decimals.length === 2 ? parseInt(decimals, 10) * 10 : parseInt(decimals, 10);
                times.push(minutes * 60 + seconds + ms / 1000);
            }

            if (!times.length && /^\[[a-zA-Z]+:.*\]$/.test(line)) return;

            const text = line.replace(/\[\d{2,}:\d{2}(?:\.\d{2,3})?\]/g, '').trim();
            if (!text || !times.length) return;

            times.forEach((time) => {
                parsed.push({ time, text });
            });
        });

        return parsed.sort((a, b) => a.time - b.time);
    }

    function parseSRT(input) {
        const blocks = normalizeText(input).trim().split(/\n\s*\n/);
        const parsed = [];

        function timeToSeconds(timeStr) {
            const [hours, minutes, secondsPart] = timeStr.split(':');
            const [seconds, millis] = secondsPart.split(',');
            return parseInt(hours, 10) * 3600 + parseInt(minutes, 10) * 60 + parseInt(seconds, 10) + parseInt(millis, 10) / 1000;
        }

        blocks.forEach((block) => {
            const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
            const timeLineIndex = lines.findIndex((line) => line.includes('-->'));
            if (timeLineIndex === -1) return;
            const textLines = lines.slice(timeLineIndex + 1);
            if (!textLines.length) return;
            const [start, end] = lines[timeLineIndex].split(' --> ').map((item) => item.trim());
            if (!start || !end) return;

            parsed.push({
                time: timeToSeconds(start),
                endTime: timeToSeconds(end),
                text: textLines.join('\n')
            });
        });

        return parsed.sort((a, b) => a.time - b.time);
    }

    function createKaraokeWords(text, startTime, endTime) {
        const chars = Array.from(String(text || ''));
        const visibleChars = chars.filter((char) => char.trim().length > 0).length;
        const safeDuration = Math.max(1.2, Number.isFinite(endTime - startTime) ? endTime - startTime : 3.6);
        const unitDuration = visibleChars > 0 ? safeDuration / visibleChars : safeDuration;
        let visibleIndex = 0;

        return chars.map((char) => {
            if (char.trim().length === 0) {
                return {
                    text: char,
                    start: startTime,
                    end: startTime,
                    visible: false
                };
            }

            const word = {
                text: char,
                start: startTime + unitDuration * visibleIndex,
                end: startTime + unitDuration * (visibleIndex + 1),
                visible: true
            };
            visibleIndex += 1;
            return word;
        });
    }

    function enrichLyrics(rawLyrics) {
        return rawLyrics.map((line, index) => {
            const nextLine = rawLyrics[index + 1];
            const explicitEnd = Number.isFinite(line.endTime) ? line.endTime : NaN;
            const nextStart = nextLine ? nextLine.time : NaN;
            const derivedEnd = Number.isFinite(explicitEnd)
                ? explicitEnd
                : Number.isFinite(nextStart)
                    ? Math.max(line.time + 1.2, nextStart)
                    : line.time + 4;

            return {
                id: `${index}-${line.time}`,
                time: line.time,
                endTime: derivedEnd,
                text: line.text,
                words: createKaraokeWords(line.text, line.time, derivedEnd)
            };
        });
    }

    function getLineIndexAtTime(lyrics, currentTime) {
        let index = -1;
        for (let i = 0; i < lyrics.length; i += 1) {
            if (currentTime >= lyrics[i].time) {
                index = i;
            } else {
                break;
            }
        }
        return index;
    }

    function getKaraokeProgress(line, currentTime) {
        if (!line) return { ratio: 0, sungCount: 0, activeCount: 0 };
        const duration = Math.max(0.001, line.endTime - line.time);
        const ratio = Math.max(0, Math.min(1, (currentTime - line.time) / duration));
        let sungCount = 0;
        let activeCount = 0;

        line.words.forEach((word) => {
            if (!word.visible) return;
            if (currentTime >= word.end) {
                sungCount += 1;
                activeCount += 1;
            } else if (currentTime >= word.start) {
                activeCount += 1;
            }
        });

        return { ratio, sungCount, activeCount };
    }

    function classifyFiles(fileList) {
        const files = Array.from(fileList || []);
        const result = {
            mediaFile: null,
            lyricFile: null,
            unknownFiles: []
        };

        files.forEach((file) => {
            const name = file.name.toLowerCase();
            if (!result.mediaFile && (file.type.startsWith('audio/') || file.type.startsWith('video/'))) {
                result.mediaFile = file;
                return;
            }

            if (!result.lyricFile && (name.endsWith('.lrc') || name.endsWith('.srt'))) {
                result.lyricFile = file;
                return;
            }

            result.unknownFiles.push(file);
        });

        return result;
    }

    function chooseSupportedMimeType(recorderApi) {
        if (!recorderApi || typeof recorderApi.isTypeSupported !== 'function') return '';
        const types = [
            'video/webm; codecs=vp9',
            'video/webm; codecs=vp8',
            'video/webm',
            'video/mp4; codecs=h264,aac',
            'video/mp4'
        ];

        return types.find((type) => recorderApi.isTypeSupported(type)) || '';
    }

    const api = {
        normalizeText,
        formatTime,
        parseLRC,
        parseSRT,
        enrichLyrics,
        getLineIndexAtTime,
        getKaraokeProgress,
        classifyFiles,
        chooseSupportedMimeType
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }

    global.LyricVideoCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
