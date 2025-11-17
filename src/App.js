import React, { useState, useRef } from "react";
import io from "socket.io-client";

const socket = io("http://localhost:5000"); // ton backend Flask

function App() {
  const [partialText, setPartialText] = useState("");
  const [finalText, setFinalText] = useState("");
  const mediaRecorder = useRef(null);

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

    socket.emit("start_stream");

    const audioContext = new AudioContext({ sampleRate: 16000 });
    const source = audioContext.createMediaStreamSource(stream);
    const processor = audioContext.createScriptProcessor(4096, 1, 1);

    source.connect(processor);
    processor.connect(audioContext.destination);

    processor.onaudioprocess = (e) => {
      const inputData = e.inputBuffer.getChannelData(0);
      let pcm16 = new Int16Array(inputData.length);

      for (let i = 0; i < inputData.length; i++) {
        let s = Math.max(-1, Math.min(1, inputData[i]));
        pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }

      const chunk = btoa(
        String.fromCharCode.apply(null, new Uint8Array(pcm16.buffer))
      );

      socket.emit("audio_chunk", chunk);
    };

    socket.on("partial", (txt) => setPartialText(txt));
    socket.on("transcription", (txt) => {
      setFinalText((prev) => prev + " " + txt);
      setPartialText("");
    });

    mediaRecorder.current = processor;
  };

  const stopRecording = () => {
    socket.emit("stop_stream");

    if (mediaRecorder.current) {
      mediaRecorder.current.disconnect();
    }
  };

  return (
    <div style={{ padding: 20 }}>
      <h1>🎤 Transcription Vosk en temps réel</h1>

      <button onClick={startRecording}>🎙️ Démarrer</button>
      <button onClick={stopRecording}>🛑 Stop</button>

      <h3>⏱️ Partiel</h3>
      <p style={{ color: "gray" }}>{partialText}</p>

      <h3>📝 Final</h3>
      <p>{finalText}</p>
    </div>
  );
}

export default App;
