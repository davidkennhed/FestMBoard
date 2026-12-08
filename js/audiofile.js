window.FestmBoard = (() => {
    async function prepareAudioFile(file) {
        const header = new DataView(await file.slice(0, 12).arrayBuffer());
        if (header.byteLength < 12 || header.getUint32(0) !== 0x464f524d ||
            (header.getUint32(8) !== 0x41494646 && header.getUint32(8) !== 0x41494643)) {
            return file;
        }

        // Browsers may not decode AIFF. Convert its PCM samples to WAV for playback,
        // while keeping the original file for storage and export.
        const buffer = await file.arrayBuffer();
        const view = new DataView(buffer);
        const formEnd = 8 + view.getUint32(4);
        const compressed = view.getUint32(8) === 0x41494643;
        if (formEnd > buffer.byteLength || formEnd < 12) throw new Error("Invalid AIFF header");

        let channels, frames, bits, sampleRate, compression, sampleOffset, sampleBytes;
        for (let offset = 12; offset + 8 <= formEnd;) {
            const id = view.getUint32(offset);
            const size = view.getUint32(offset + 4);
            const start = offset + 8;
            const end = start + size;
            if (end > formEnd) throw new Error("Invalid AIFF chunk");

            if (id === 0x434f4d4d) {
                if (size < (compressed ? 22 : 18)) throw new Error("Invalid AIFF format");
                channels = view.getUint16(start);
                frames = view.getUint32(start + 2);
                bits = view.getUint16(start + 6);
                const exponent = view.getUint16(start + 8);
                const mantissa = view.getUint32(start + 10) * 2 ** 32 + view.getUint32(start + 14);
                sampleRate = Math.round(mantissa * 2 ** ((exponent & 0x7fff) - 16383 - 63));
                if (exponent & 0x8000) sampleRate = -sampleRate;
                compression = compressed ? view.getUint32(start + 18) : 0x4e4f4e45;
            } else if (id === 0x53534e44) {
                if (size < 8) throw new Error("Invalid AIFF sound data");
                const skip = view.getUint32(start);
                if (skip > size - 8) throw new Error("Invalid AIFF sound offset");
                sampleOffset = start + 8 + skip;
                sampleBytes = size - 8 - skip;
            }
            offset = end + (size % 2);
        }

        const bytesPerSample = Math.ceil(bits / 8);
        const blockAlign = channels * bytesPerSample;
        const dataSize = frames * blockAlign;
        if (!channels || !frames || !bits || bits > 32 || !Number.isFinite(sampleRate) ||
            sampleRate <= 0 || sampleRate > 0xffffffff || blockAlign > 0xffff ||
            sampleRate * blockAlign > 0xffffffff || dataSize > 0xffffffff - 37 ||
            sampleOffset === undefined || dataSize > sampleBytes ||
            (compression !== 0x4e4f4e45 && compression !== 0x74776f73 && compression !== 0x736f7774)) {
            throw new Error("Unsupported or invalid AIFF audio");
        }

        const padding = dataSize % 2;
        const wav = new ArrayBuffer(44 + dataSize + padding);
        const out = new DataView(wav);
        const writeTag = (offset, tag) => {
            for (let i = 0; i < tag.length; i++) out.setUint8(offset + i, tag.charCodeAt(i));
        };
        writeTag(0, "RIFF");
        out.setUint32(4, 36 + dataSize + padding, true);
        writeTag(8, "WAVE");
        writeTag(12, "fmt ");
        out.setUint32(16, 16, true);
        out.setUint16(20, 1, true);
        out.setUint16(22, channels, true);
        out.setUint32(24, sampleRate, true);
        out.setUint32(28, sampleRate * blockAlign, true);
        out.setUint16(32, blockAlign, true);
        out.setUint16(34, bytesPerSample * 8, true);
        writeTag(36, "data");
        out.setUint32(40, dataSize, true);

        const input = new Uint8Array(buffer, sampleOffset, dataSize);
        const output = new Uint8Array(wav, 44);
        for (let i = 0; i < dataSize; i += bytesPerSample) {
            for (let j = 0; j < bytesPerSample; j++) {
                output[i + j] = input[i + (compression === 0x736f7774 ? j : bytesPerSample - 1 - j)];
            }
            if (bytesPerSample === 1) output[i] ^= 0x80;
        }
        return new Blob([wav], { type: "audio/wav" });
    }

    async function getWaveformData(file, audioContext, numberOfPoints = 1000) {
        const arrayBuffer = await file.arrayBuffer();

        const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

        const samples = audioBuffer.getChannelData(0);

        numberOfPoints = Math.min(numberOfPoints, samples.length);

        const waveform = [];

        for (let i = 0; i < numberOfPoints; i++) {
            const start = Math.floor(i * samples.length / numberOfPoints);
            const end = Math.floor((i + 1) * samples.length / numberOfPoints);

            let min = 1;
            let max = -1;

            for (let j = start; j < end; j++) {
                const sample = samples[j];

                if (sample < min) min = sample;
                if (sample > max) max = sample;
            }

            waveform.push({
                min: min,
                max: max
            });
        }

        return waveform;
    }

    return { prepareAudioFile, getWaveformData };
})();
