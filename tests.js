const assert = require('assert');
const Core = require('./core.js');

function testParseLRC() {
    const lyrics = Core.parseLRC('[00:01.00]你好\n[00:02.50][00:03.00]世界');
    assert.strictEqual(lyrics.length, 3);
    assert.strictEqual(lyrics[0].text, '你好');
    assert.strictEqual(lyrics[1].time, 2.5);
}

function testParseSRT() {
    const lyrics = Core.parseSRT('1\n00:00:01,000 --> 00:00:03,000\nHello\n\n2\n00:00:04,000 --> 00:00:06,000\nWorld');
    assert.strictEqual(lyrics.length, 2);
    assert.strictEqual(lyrics[0].endTime, 3);
    assert.strictEqual(lyrics[1].text, 'World');
}

function testEnrichLyrics() {
    const enriched = Core.enrichLyrics([{ time: 1, text: '你好' }, { time: 4, text: '世界' }]);
    assert.strictEqual(enriched[0].words.length, 2);
    assert.ok(enriched[0].endTime >= 4);
}

function testKaraokeProgress() {
    const [line] = Core.enrichLyrics([{ time: 0, endTime: 4, text: 'ABCD' }]);
    const progress = Core.getKaraokeProgress(line, 2.1);
    assert.ok(progress.ratio > 0.4 && progress.ratio < 0.6);
    assert.ok(progress.activeCount >= 2);
}

function testClassifyFiles() {
    const files = [
        { name: 'song.mp3', type: 'audio/mpeg' },
        { name: 'lyrics.lrc', type: 'text/plain' },
        { name: 'note.txt', type: 'text/plain' }
    ];
    const result = Core.classifyFiles(files);
    assert.strictEqual(result.mediaFile.name, 'song.mp3');
    assert.strictEqual(result.lyricFile.name, 'lyrics.lrc');
    assert.strictEqual(result.unknownFiles.length, 1);
}

function testFormatTime() {
    assert.strictEqual(Core.formatTime(0), '00:00');
    assert.strictEqual(Core.formatTime(65.3), '01:05');
}

[
    testParseLRC,
    testParseSRT,
    testEnrichLyrics,
    testKaraokeProgress,
    testClassifyFiles,
    testFormatTime
].forEach((test) => test());

console.log('tests passed');
