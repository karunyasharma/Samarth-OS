/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Mic, Send, VolumeX, Volume2, SquareTerminal, AlertCircle, ExternalLink, X } from 'lucide-react';
import { Message } from './types';

// Extend Window interface for SpeechRecognition
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

export default function App() {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [language, setLanguage] = useState<'en-US' | 'hi-IN'>('en-US');
  const [persona, setPersona] = useState(() => localStorage.getItem('samarth_persona') || 'friendly');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>(() => localStorage.getItem('samarth_voice_uri') || '');
  const [micError, setMicError] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const synth = window.speechSynthesis;

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = language;

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputValue(transcript);
        handleSendMessage(transcript);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicError('Microphone permission blocked. Please grant access in your browser or open the app in a new tab.');
        } else if (event.error === 'audio-capture') {
          setMicError('No microphone detected on your system.');
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setMicError(`Speech error: ${event.error}`);
        }
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, []);

  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = language;
    }
  }, [language]);

  useEffect(() => {
    localStorage.setItem('samarth_persona', persona);
  }, [persona]);

  useEffect(() => {
    localStorage.setItem('samarth_voice_uri', selectedVoiceURI);
  }, [selectedVoiceURI]);

  // Initialization greeting
  useEffect(() => {
    // Force browser to load voices in background
    const loadVoices = () => {
      setAvailableVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    const initMessage = "Hey there! I'm all set and ready to go. What's on your mind today?";
    setMessages([{ role: 'assistant', content: initMessage }]);
    if (audioEnabled) {
      speak(initMessage);
    }
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isProcessing]);

  const speak = (text: string) => {
    if (!audioEnabled || !synth) return;
    
    // Stop any ongoing speech
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    
    // Try to find a good British male voice for JARVIS feel or Hindi voice
    const voices = synth.getVoices();
    let preferredVoice;
    
    if (selectedVoiceURI) {
      preferredVoice = voices.find(v => v.voiceURI === selectedVoiceURI);
    }

    if (!preferredVoice) {
      if (language === 'hi-IN') {
        // Prioritize native Hindi voices or Indian English voices
        preferredVoice = voices.find(v => v.lang === 'hi-IN' && v.name.includes('Google')) ||
                         voices.find(v => v.lang === 'hi-IN') ||
                         voices.find(v => v.lang === 'en-IN') ||
                         voices.find(v => v.name.toLowerCase().includes('hindi')) || 
                         voices.find(v => v.name.toLowerCase().includes('india'));
        
        utterance.lang = preferredVoice?.lang || 'hi-IN';
      } else {
        utterance.lang = 'en-GB';
        preferredVoice = voices.find(v => 
          v.name.includes('Google UK English Male') || 
          (v.lang === 'en-GB' && v.name.includes('Male')) ||
          v.name.includes('Daniel')
        );
      }
    } else {
      utterance.lang = preferredVoice.lang;
    }
    
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = (e) => {
      if (e.error === 'interrupted') return;
      console.error('Speech Synthesis Error:', e.error || e);
      setIsSpeaking(false);
    };

    synth.speak(utterance);
  };

  const toggleAudio = () => {
    setAudioEnabled(!audioEnabled);
    if (audioEnabled) {
      synth.cancel();
      setIsSpeaking(false);
    }
  };

  const toggleListening = async () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch (_) {}
      setIsListening(false);
      return;
    }

    setMicError(null);

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMicError('Speech recognition is not supported in this browser. Please type your message below.');
      return;
    }

    // Attempt to check/request media permission explicitly first if supported
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // Release tracks so SpeechRecognition engine can capture the microphone
        stream.getTracks().forEach(track => track.stop());
      } catch (err: any) {
        console.warn('Microphone permission check failed:', err);
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setMicError('Microphone permission was denied. Please grant microphone access in your browser or open the app in a new tab.');
          setIsListening(false);
          return;
        }
      }
    }

    setInputValue('');
    try {
      if (!recognitionRef.current) {
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = false;
        recognitionRef.current.interimResults = false;
        recognitionRef.current.lang = language;
        recognitionRef.current.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          setInputValue(transcript);
          handleSendMessage(transcript);
        };
        recognitionRef.current.onerror = (event: any) => {
          console.error('Speech recognition error', event.error);
          setIsListening(false);
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setMicError('Microphone permission denied or blocked. Please enable microphone permissions or open the app in a new tab.');
          } else if (event.error === 'audio-capture') {
            setMicError('No microphone detected on your device.');
          } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
            setMicError(`Speech error: ${event.error}`);
          }
        };
        recognitionRef.current.onend = () => {
          setIsListening(false);
        };
      }

      recognitionRef.current.start();
      setIsListening(true);
    } catch (e: any) {
      console.error("Recognition start failed", e);
      setIsListening(false);
      if (e?.name === 'InvalidStateError') {
        try {
          recognitionRef.current?.stop();
        } catch (_) {}
      } else {
        setMicError('Could not start speech recognition. Please try typing your message.');
      }
    }
  };

  const handleSendMessage = async (text: string = inputValue) => {
    if (!text.trim() || isProcessing) return;

    // Stop speaking if user interrupts
    if (isSpeaking) {
      synth.cancel();
      setIsSpeaking(false);
    }

    const newUserMessage: Message = { role: 'user', content: text.trim() };
    const updatedMessages = [...messages, newUserMessage];
    
    setMessages(updatedMessages);
    setInputValue('');
    setIsProcessing(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: newUserMessage.content,
          history: messages,
          language: language,
          persona: persona
        })
      });

      const data = await response.json();
      
      if (response.ok && data.text) {
        setMessages(prev => [...prev, { role: 'assistant', content: data.text }]);
        if (audioEnabled) {
          speak(data.text);
        }
      } else {
        throw new Error(data.error || 'Failed to get response');
      }
    } catch (error) {
      console.error('API Error:', error);
      const errorMessage = "Oops, I hit a snag connecting to the server, buddy. Could you check the logs?";
      setMessages(prev => [...prev, { role: 'assistant', content: errorMessage }]);
      if (audioEnabled) speak(errorMessage);
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isUnlocked) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#050510] text-[#00ffff] font-sans">
        <div className="w-full max-w-sm p-8 border border-[#00ffff]/20 bg-black/40 backdrop-blur-md rounded-2xl flex flex-col items-center gap-6">
          <SquareTerminal className="w-12 h-12 text-[#00ffff]" />
          <div className="text-center">
            <h1 className="text-2xl tracking-[0.2em] font-light uppercase">Samarth <span className="text-[#0044ff] font-bold">OS</span></h1>
            <p className="text-xs text-[#00ffff]/60 tracking-widest uppercase mt-2">Authentication Required</p>
          </div>
          <form 
            onSubmit={(e) => {
              e.preventDefault();
              if (passcode === '29') {
                setIsUnlocked(true);
              } else {
                setPasscode('');
              }
            }}
            className="w-full flex flex-col gap-4"
          >
            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              className="w-full bg-black/50 border border-[#00ffff]/30 rounded-xl px-4 py-3 text-center tracking-[1em] focus:outline-none focus:border-[#00ffff] focus:ring-1 focus:ring-[#00ffff]"
              placeholder="••••"
              autoFocus
            />
            <button
              type="submit"
              className="w-full bg-[#00ffff]/10 hover:bg-[#00ffff]/20 border border-[#00ffff]/30 rounded-xl px-4 py-3 tracking-widest uppercase transition-colors"
            >
              Unlock
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden bg-[#050510] text-[#00ffff] font-sans selection:bg-[#0044ff] selection:text-white">
      {/* Background ambient light */}
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none" 
           style={{ background: 'radial-gradient(circle at 50% 30%, rgba(0, 100, 255, 0.05) 0%, transparent 60%)' }}>
      </div>

      {/* Header */}
      <header className="p-6 border-b border-[#00ffff]/20 bg-black/40 backdrop-blur-md z-20 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <SquareTerminal className="w-6 h-6 text-[#00ffff]" />
          <div>
            <h1 className="text-xl tracking-[0.2em] font-light uppercase">
              Samarth <span className="text-[#0044ff] font-bold">OS</span>
            </h1>
            <p className="text-xs text-[#00ffff]/60 tracking-widest uppercase">System Online // Awaiting Command</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <select
            value={persona}
            onChange={(e) => setPersona(e.target.value)}
            className="bg-transparent border border-[#00ffff]/30 rounded-full px-3 py-1 text-xs text-[#00ffff]/80 uppercase tracking-widest cursor-pointer hover:bg-[#00ffff]/10 transition-colors focus:outline-none appearance-none text-center"
            title="AI Persona Mode"
          >
            <option value="normal" className="bg-[#050510] text-[#00ffff]">Normal</option>
            <option value="witty" className="bg-[#050510] text-[#00ffff]">Too Witty</option>
          </select>
          <select
            value={selectedVoiceURI}
            onChange={(e) => setSelectedVoiceURI(e.target.value)}
            className="bg-transparent border border-[#00ffff]/30 rounded-full px-3 py-1 text-xs text-[#00ffff]/80 uppercase tracking-widest cursor-pointer hover:bg-[#00ffff]/10 transition-colors focus:outline-none appearance-none max-w-[100px] truncate"
            title="Select TTS Voice"
          >
            <option value="" className="bg-[#050510] text-[#00ffff]">Auto Voice</option>
            {availableVoices
              .filter(v => language === 'hi-IN' ? (v.lang.includes('hi') || v.lang.includes('IN') || v.lang.includes('in')) : v.lang.includes('en'))
              .map(v => (
              <option key={v.voiceURI} value={v.voiceURI} className="bg-[#050510] text-[#00ffff]">
                {v.name}
              </option>
            ))}
          </select>
          <button
            onClick={() => setLanguage(l => l === 'en-US' ? 'hi-IN' : 'en-US')}
            className="flex items-center gap-2 px-3 py-1.5 text-xs border border-[#00ffff]/30 rounded-full text-[#00ffff]/80 hover:bg-[#00ffff]/10 transition-colors uppercase tracking-widest"
            title="Toggle Voice Language"
          >
            Lang: {language === 'en-US' ? 'EN' : 'HI'}
          </button>
          <button 
            onClick={toggleAudio}
            className="p-2 rounded-full hover:bg-[#00ffff]/10 transition-colors text-[#00ffff]/80"
            title={audioEnabled ? "Disable TTS" : "Enable TTS"}
          >
            {audioEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col md:flex-row relative z-10 overflow-hidden">
        
        {/* Left Side: Visualizer Orb */}
        <div className="flex-1 flex flex-col items-center justify-center p-8 border-b md:border-b-0 md:border-r border-[#00ffff]/20 bg-gradient-to-br from-black/60 to-transparent relative">
          
          <div className="mb-12 text-center">
            <h2 className="text-[#00ffff]/50 text-sm tracking-[0.3em] uppercase mb-2">
              Samarth Core
            </h2>
            <div className="text-2xl font-light tracking-widest">{isProcessing ? "THINKING..." : (isSpeaking ? "CHATTING" : (isListening ? "LISTENING..." : "IDLE"))}</div>
          </div>

          {/* Glowing Orb */}
          <div className="orb-container mb-12">
            <div className="orb-ring orb-ring-1"></div>
            <div className="orb-ring orb-ring-2"></div>
            <div className="orb-ring orb-ring-3"></div>
            <div className={`orb-core ${isSpeaking || isProcessing || isListening ? 'speaking' : ''}`}></div>
          </div>
          
          {/* Status readouts */}
          <div className="grid grid-cols-2 gap-8 text-xs tracking-widest text-[#00ffff]/40 w-full max-w-sm uppercase">
            <div className="flex flex-col gap-1 border-l pl-3 border-[#00ffff]/20">
              <span>Network: <span className="text-[#00ffff]">SECURE</span></span>
              <span>Uplink: <span className="text-[#00ffff]">100%</span></span>
            </div>
            <div className="flex flex-col gap-1 border-l pl-3 border-[#00ffff]/20">
              <span>Memory: <span className="text-[#00ffff]">OPTIMAL</span></span>
              <span>Audio I/O: <span className={audioEnabled ? "text-[#00ffff]" : "text-red-500"}>{audioEnabled ? 'ACTIVE' : 'MUTED'}</span></span>
            </div>
          </div>
        </div>

        {/* Right Side: Chat Interface */}
        <div className="flex-1 flex flex-col bg-black/20 h-[50vh] md:h-auto">
          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div className="text-[10px] tracking-widest text-[#00ffff]/40 uppercase mb-1">
                  {msg.role === 'user' ? 'Creator' : 'Samarth'}
                </div>
                <div className={`
                  max-w-[85%] p-4 backdrop-blur-sm
                  ${msg.role === 'user' 
                    ? 'bg-[#0044ff]/20 border border-[#0044ff]/40 text-right' 
                    : 'bg-[#00ffff]/10 border-l-2 border-[#00ffff] text-left'}
                `}>
                  <p className="text-sm leading-relaxed font-light whitespace-pre-wrap">{msg.content}</p>
                </div>
              </div>
            ))}
            {isProcessing && (
              <div className="flex flex-col items-start">
                <div className="text-[10px] tracking-widest text-[#00ffff]/40 uppercase mb-1">Samarth</div>
                <div className="p-4 bg-[#00ffff]/5 border-l-2 border-[#00ffff]/50">
                  <div className="flex space-x-2">
                    <div className="w-1.5 h-1.5 bg-[#00ffff] rounded-full animate-pulse"></div>
                    <div className="w-1.5 h-1.5 bg-[#00ffff] rounded-full animate-pulse" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-1.5 h-1.5 bg-[#00ffff] rounded-full animate-pulse" style={{ animationDelay: '300ms' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Input Area */}
          <div className="p-6 bg-black/60 border-t border-[#00ffff]/20 backdrop-blur-md">
            {micError && (
              <div className="mb-4 p-3 bg-red-950/50 border border-red-500/40 rounded text-red-200 text-xs flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{micError}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider bg-red-900/60 hover:bg-red-800 text-white px-2 py-1 rounded transition-colors"
                  >
                    Open in Tab <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setMicError(null)}
                    className="p-1 hover:text-white text-red-300"
                    title="Dismiss"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
            <form 
              onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}
              className="flex gap-4 items-end"
            >
              <button
                type="button"
                onClick={toggleListening}
                className={`p-4 rounded-none border transition-all ${
                  isListening 
                    ? 'bg-[#00ffff] text-black border-[#00ffff] animate-pulse' 
                    : 'bg-[#00ffff]/10 text-[#00ffff] border-[#00ffff]/30 hover:bg-[#00ffff]/20 hover:border-[#00ffff]'
                }`}
              >
                <Mic className="w-5 h-5" />
              </button>
              
              <div className="flex-1 relative">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Say something to your buddy..."
                  className="w-full bg-transparent border-b-2 border-[#00ffff]/30 px-4 py-4 focus:outline-none focus:border-[#00ffff] text-lg font-light tracking-wide placeholder:text-[#00ffff]/30 transition-colors"
                  disabled={isProcessing || isListening}
                />
              </div>

              <button
                type="submit"
                disabled={!inputValue.trim() || isProcessing}
                className="p-4 bg-[#0044ff]/20 text-[#00ffff] border border-[#0044ff]/50 hover:bg-[#0044ff]/40 hover:border-[#00ffff] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                <Send className="w-5 h-5" />
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
