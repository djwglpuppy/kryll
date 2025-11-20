(	
    SynthDef(\loopPlayer, { |out=0, buf=0, start=0, rate=1, amp=0.5|
        var sig, startFrame;

        // convert seconds to frames
        startFrame = start * BufSampleRate.kr(buf);

        sig = PlayBuf.ar(
            1,
            buf,
            rate * BufRateScale.kr(buf),
            1,        // trigger
            startFrame,
            1         // loop
        );

        sig = sig * amp;
        Out.ar(out, sig ! 2);
    }).add;

    OSCdef(\bufferPlay, { |msg, time, addr, recvPort|
        // msg: ["/buffer/play", bufId, startSec?, rate?, amp?]
        var bufId  = msg[1].asInteger;
        var start  = (msg.size > 2).if({ msg[2].asFloat }, { 0.0 });
        var rate   = (msg.size > 3).if({ msg[3].asFloat }, { 1.0 });
        var amp    = (msg.size > 4).if({ msg[4].asFloat }, { 0.5 });

        var node = Synth(\loopPlayer, [
            \buf, bufId,
            \start, start,
            \rate, rate,
            \amp, amp
        ]);

        ("[bufferPlay] buf:" ++ bufId ++ " node:" ++ node.nodeID).postln;

        // tell the sender which nodeID we created
        addr.sendMsg("/loop/created", node.nodeID, bufId);
    }, "/buffer/play");

    OSCdef(\loopStop, { |msg|
        var nodeId = msg[1].asInteger;
        Node.basicNew(s, nodeId).free;
    }, "/loop/stop");

    OSCdef(\loopSet, { |msg|
        // msg: ["/loop/set", nodeId, paramName, value]
        var nodeId = msg[1].asInteger;
        var key    = msg[2].asSymbol;
        var value  = msg[3].asFloat;

        Node.basicNew(s, nodeId).set(key, value);
    }, "/loop/set");


	OSCdef(\freeAll, {
		s.freeAll;
		Buffer.freeAll;
	}, '/server/freeAll');

	OSCdef(\bufferCreate, { |msg, time, addr, recvPort|
        var path;
        "this works!".postln;
        // msg format: [ "/buffer/create", "/path/to/file.wav" ]
        path = msg[1].asString;

        ("[bufferCreate] loading: " ++ path).postln;
        if(File.exists(path).not) {
            ("[bufferCreate] FILE NOT FOUND: " ++ path).postln;
            addr.sendMsg(
                "/buffer/loaderror",
                path,
                "FILE_NOT_FOUND"
            );
            ^nil;  // stop here
        };

        Buffer.read(
            s,
            path,
            action: { |buf|
            // If load failed, numFrames will be nil or <= 0
                if(buf.numFrames.isNil or: { buf.numFrames <= 0 }) {
                    ("[bufferCreate] ERROR loading: " ++ path).postln;
                    addr.sendMsg("/buffer/loaderror", path);
                    buf.free; // cleanup
                } {
                    ("[bufferCreate] loaded bufnum: " ++ buf.bufnum).postln;
                    addr.sendMsg("/buffer/created", buf.bufnum, path);
                };
            }
        );
    }, "/buffer/create");
    'David Custom Super Collider App Ready'.postln;
)