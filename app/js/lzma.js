/* ============================================================
   lzma.js — LZMA1 (raw stream) decompression, no dependency.

   The data files ship inside data/pack/*.pk, one LZMA1 stream per block (js/data-pack.js reads the container and
   hands the block here). LZMA codes the Arabic text ~27% smaller than the deflate the zip already applies, and
   the package carries the data itself: nothing is fetched and nothing is removed.

     APL.lzma.decode(bytes, outLen, props)   Uint8Array of a raw LZMA1 stream -> Uint8Array of outLen bytes
                                             props = {lc, lp, pb, dict}

   Plain decoder: literal / match / rep states, the range coder of the LZMA SDK. Every probability table is a
   Uint16Array; the output is a Uint8Array of the exact length the container records.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};

    var PROB_INIT = 1024;          /* 1 << 11 */
    var NUM_STATES = 12;
    var NUM_POS_BITS_MAX = 4;
    var NUM_LEN_TO_POS_STATES = 4;
    var NUM_ALIGN_BITS = 4;
    var START_POS_MODEL_INDEX = 4;
    var END_POS_MODEL_INDEX = 14;
    var NUM_FULL_DISTANCES = 1 << (END_POS_MODEL_INDEX >> 1);   /* 128 */
    var MATCH_MIN_LEN = 2;

    function u16(n) { var a = new Uint16Array(n), i; for (i = 0; i < n; i++) a[i] = PROB_INIT; return a; }

    /* one length coder: choice, choice2, low[16][8], mid[16][8], high[256] = 514 probabilities */
    function lenCoder() {
        return { p: u16(2 + 128 + 128 + 256) };
    }

    function decode(src, outLen, props) {
        var lc = props.lc | 0, lp = props.lp | 0, pb = props.pb | 0;
        var lcMask = (1 << lp) - 1, pbMask = (1 << pb) - 1;
        var n = src.length;
        var inPos = 5;                       /* the range coder starts after the 0 byte + 4 code bytes */
        var range = 4294967295, code = 0;
        var i;

        if (n < 5 || src[0] !== 0) return null;
        code = ((src[1] << 24) | (src[2] << 16) | (src[3] << 8) | src[4]) >>> 0;

        function nextByte() { return inPos < n ? src[inPos++] : 0; }
        function normalize() {
            if (range < 16777216) {          /* kTopValue = 1 << 24 */
                range = (range << 8) >>> 0;
                code = ((code << 8) | nextByte()) >>> 0;
            }
        }
        function bit(probs, idx) {
            var p = probs[idx];
            var bound = (range >>> 11) * p;
            var b;
            if (code < bound) {
                range = bound;
                probs[idx] = p + ((2048 - p) >>> 5);
                b = 0;
            } else {
                range = (range - bound) >>> 0;
                code = (code - bound) >>> 0;
                probs[idx] = p - (p >>> 5);
                b = 1;
            }
            if (range < 16777216) {
                range = (range << 8) >>> 0;
                code = ((code << 8) | nextByte()) >>> 0;
            }
            return b;
        }
        function tree(probs, base, numBits) {
            var m = 1, k;
            for (k = 0; k < numBits; k++) m = (m << 1) | bit(probs, base + m);
            return m - (1 << numBits);
        }
        function treeRev(probs, base, numBits) {
            var m = 1, sym = 0, k, b;
            for (k = 0; k < numBits; k++) {
                b = bit(probs, base + m);
                m = (m << 1) | b;
                sym |= b << k;
            }
            return sym;
        }
        function direct(numBits) {
            var res = 0, t;
            while (numBits-- > 0) {
                range = (range >>> 1) >>> 0;
                code = (code - range) >>> 0;
                t = (code >>> 31) ? 4294967295 : 0;
                code = (code + (range & t)) >>> 0;
                res = res * 2 + (t ? 0 : 1);
                if (range < 16777216) {
                    range = (range << 8) >>> 0;
                    code = ((code << 8) | nextByte()) >>> 0;
                }
            }
            return res;
        }
        function decodeLen(coder, posState) {
            var p = coder.p;
            if (bit(p, 0) === 0) return tree(p, 2 + posState * 8, 3);
            if (bit(p, 1) === 0) return 8 + tree(p, 2 + 128 + posState * 8, 3);
            return 16 + tree(p, 2 + 256, 8);
        }

        var out = new Uint8Array(outLen);
        var isMatch = u16(NUM_STATES << NUM_POS_BITS_MAX);
        var isRep = u16(NUM_STATES);
        var isRepG0 = u16(NUM_STATES);
        var isRepG1 = u16(NUM_STATES);
        var isRepG2 = u16(NUM_STATES);
        var isRep0Long = u16(NUM_STATES << NUM_POS_BITS_MAX);
        var posSlot = u16(NUM_LEN_TO_POS_STATES << 6);
        var specPos = u16(NUM_FULL_DISTANCES - END_POS_MODEL_INDEX);
        var align = u16(1 << NUM_ALIGN_BITS);
        var lenC = lenCoder(), repLenC = lenCoder();
        var literal = u16(0x300 << (lc + lp));

        var state = 0, rep0 = 0, rep1 = 0, rep2 = 0, rep3 = 0;
        var pos = 0, prevByte, litState, base, symbol, matchByte, matchBit, b, len, dist, lenToPos, slot, numDirect, srcPos, k;

        while (pos < outLen) {
            var posState = pos & pbMask;
            if (bit(isMatch, (state << 4) + posState) === 0) {
                prevByte = pos > 0 ? out[pos - 1] : 0;
                litState = ((pos & lcMask) << lc) + (prevByte >>> (8 - lc));
                base = 0x300 * litState;
                symbol = 1;
                if (state >= 7) {
                    matchByte = out[pos - rep0 - 1];
                    for (;;) {
                        matchBit = (matchByte >>> 7) & 1;
                        matchByte = (matchByte << 1) & 255;
                        b = bit(literal, base + ((1 + matchBit) << 8) + symbol);
                        symbol = (symbol << 1) | b;
                        if (matchBit !== b) {
                            while (symbol < 0x100) symbol = (symbol << 1) | bit(literal, base + symbol);
                            break;
                        }
                        if (symbol >= 0x100) break;
                    }
                } else {
                    while (symbol < 0x100) symbol = (symbol << 1) | bit(literal, base + symbol);
                }
                out[pos++] = symbol & 255;
                state = state < 4 ? 0 : (state < 10 ? state - 3 : state - 6);
                continue;
            }
            if (bit(isRep, state) === 1) {
                if (bit(isRepG0, state) === 0) {
                    if (bit(isRep0Long, (state << 4) + posState) === 0) {
                        state = state < 7 ? 9 : 11;
                        if (rep0 >= pos) return null;
                        out[pos] = out[pos - rep0 - 1];
                        pos++;
                        continue;
                    }
                } else {
                    if (bit(isRepG1, state) === 0) {
                        dist = rep1;
                    } else {
                        if (bit(isRepG2, state) === 0) {
                            dist = rep2;
                        } else {
                            dist = rep3;
                            rep3 = rep2;
                        }
                        rep2 = rep1;
                    }
                    rep1 = rep0;
                    rep0 = dist;
                }
                len = decodeLen(repLenC, posState) + MATCH_MIN_LEN;
                state = state < 7 ? 8 : 11;
            } else {
                rep3 = rep2; rep2 = rep1; rep1 = rep0;
                len = decodeLen(lenC, posState) + MATCH_MIN_LEN;
                state = state < 7 ? 7 : 10;
                lenToPos = len - MATCH_MIN_LEN;
                if (lenToPos > NUM_LEN_TO_POS_STATES - 1) lenToPos = NUM_LEN_TO_POS_STATES - 1;
                slot = tree(posSlot, lenToPos << 6, 6);
                if (slot < START_POS_MODEL_INDEX) {
                    rep0 = slot;
                } else {
                    numDirect = (slot >>> 1) - 1;
                    rep0 = ((2 | (slot & 1)) << numDirect) >>> 0;
                    if (slot < END_POS_MODEL_INDEX) {
                        rep0 = (rep0 + treeRev(specPos, rep0 - slot - 1, numDirect)) >>> 0;
                    } else {
                        rep0 = (rep0 + direct(numDirect - NUM_ALIGN_BITS) * 16) >>> 0;
                        rep0 = (rep0 + treeRev(align, 0, NUM_ALIGN_BITS)) >>> 0;
                    }
                }
                if (rep0 === 4294967295) break;   /* end marker */
            }
            if (rep0 >= pos) return null;         /* a distance before the start of the block */
            srcPos = pos - rep0 - 1;
            for (k = 0; k < len && pos < outLen; k++) out[pos++] = out[srcPos++];
        }
        return pos === outLen ? out : null;
    }

    /* UTF-8 -> string. TextDecoder is in Chromium 63; the loop is the fallback. */
    function text(bytes) {
        if (global.TextDecoder) {
            try { return new global.TextDecoder("utf-8").decode(bytes); } catch (e) {}
        }
        var s = "", i = 0, n = bytes.length, c, c2, c3, c4;
        while (i < n) {
            c = bytes[i++];
            if (c < 0x80) { s += String.fromCharCode(c); continue; }
            if (c < 0xE0) { c2 = bytes[i++] & 63; s += String.fromCharCode(((c & 31) << 6) | c2); continue; }
            if (c < 0xF0) {
                c2 = bytes[i++] & 63; c3 = bytes[i++] & 63;
                s += String.fromCharCode(((c & 15) << 12) | (c2 << 6) | c3);
                continue;
            }
            c2 = bytes[i++] & 63; c3 = bytes[i++] & 63; c4 = bytes[i++] & 63;
            c = ((c & 7) << 18) | (c2 << 12) | (c3 << 6) | c4;
            c -= 0x10000;
            s += String.fromCharCode(0xD800 + (c >> 10), 0xDC00 + (c & 1023));
        }
        return s;
    }

    APL.lzma = { decode: decode, text: text };
})(window);
