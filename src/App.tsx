import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipForward, SkipBack, Terminal, Cpu, HardDrive, AlertTriangle, Volume2, VolumeX } from 'lucide-react';

// --- Types ---
type Point = { x: number; y: number };
type Track = { id: string; title: string; artist: string; url: string; duration: string; color: string };

// --- Constants ---
const GRID_SIZE = 20;
const INITIAL_SNAKE = [{ x: 10, y: 10 }, { x: 10, y: 11 }, { x: 10, y: 12 }];
const INITIAL_DIRECTION = { x: 0, y: -1 };
const INITIAL_SPEED = 120;
const MIN_SPEED = 40;
const SPEED_DECREMENT = 4;

// Raw Cryptic Tracks
const TRACKS: Track[] = [
  { id: '1', title: 'SEQ_PULSE_01', artist: 'SYS.ADMIN', url: 'https://actions.google.com/sounds/v1/science_fiction/alien_breath.ogg', duration: '0x2A', color: 'text-[#00FFFF]' },
  { id: '2', title: 'MEM_CORRUPTION', artist: 'NULL_PTR', url: 'https://actions.google.com/sounds/v1/science_fiction/sci_fi_hover.ogg', duration: '0x3F', color: 'text-[#FF00FF]' },
  { id: '3', title: 'BUFFER_OVERFLOW', artist: 'DAEMON', url: 'https://actions.google.com/sounds/v1/science_fiction/sweep_up.ogg', duration: '0x1C', color: 'text-[#00FFFF]' },
];

export default function App() {
  // --- Game State ---
  const [snake, setSnake] = useState<Point[]>(INITIAL_SNAKE);
  const [direction, setDirection] = useState<Point>(INITIAL_DIRECTION);
  const [nextDirection, setNextDirection] = useState<Point>(INITIAL_DIRECTION);
  const [food, setFood] = useState<Point>({ x: 5, y: 5 });
  const [gameOver, setGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [speed, setSpeed] = useState(INITIAL_SPEED);

  // --- Music State ---
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [audioError, setAudioError] = useState(false);

  // --- Initialization ---
  useEffect(() => {
    const savedHighScore = localStorage.getItem('snakeHighScore');
    if (savedHighScore) {
      setHighScore(parseInt(savedHighScore, 10));
    }
    generateFood(INITIAL_SNAKE);
  }, []);

  // --- Audio Effects ---
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) {
        // give it a tiny delay to ensure src is updated
        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch((e) => {
            console.log('WARN: AUDIO_SYS FAULT', e);
            setIsPlaying(false);
            setAudioError(true);
          });
        }
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying, currentTrackIndex]);

  const handleAudioTimeUpdate = () => {
    if (audioRef.current && audioRef.current.duration) {
      setProgress((audioRef.current.currentTime / audioRef.current.duration) * 100);
    }
  };

  const handleTrackEnded = () => {
    handleNextTrack();
  };

  const handleNextTrack = () => {
    setCurrentTrackIndex((prev) => (prev + 1) % TRACKS.length);
    setProgress(0);
    setAudioError(false);
    if (isPlaying) {
      setTimeout(() => setIsPlaying(true), 50);
    }
  };

  const handlePrevTrack = () => {
    setCurrentTrackIndex((prev) => (prev - 1 + TRACKS.length) % TRACKS.length);
    setProgress(0);
    setAudioError(false);
  };

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
    setAudioError(false);
  };

  // --- Game Helpers ---
  const generateFood = useCallback((currentSnake: Point[]) => {
    let newFood: Point;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      const onSnake = currentSnake.some(segment => segment.x === newFood.x && segment.y === newFood.y);
      if (!onSnake) break;
    }
    setFood(newFood);
  }, []);

  const handleGameOver = useCallback(() => {
    setGameOver(true);
    setHasStarted(false);
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('snakeHighScore', score.toString());
    }
  }, [score, highScore]);

  const resetGame = () => {
    setSnake(INITIAL_SNAKE);
    setDirection(INITIAL_DIRECTION);
    setNextDirection(INITIAL_DIRECTION);
    setScore(0);
    setSpeed(INITIAL_SPEED);
    setGameOver(false);
    setHasStarted(true);
    setIsPaused(false);
    generateFood(INITIAL_SNAKE);
  };

  // --- Game Loop Engine ---
  const gameLoop = useCallback(() => {
    if (!hasStarted || isPaused || gameOver) return;

    setSnake((prevSnake) => {
      const head = prevSnake[0];
      const newHead = { x: head.x + nextDirection.x, y: head.y + nextDirection.y };

      // Check walls
      if (
        newHead.x < 0 || newHead.x >= GRID_SIZE ||
        newHead.y < 0 || newHead.y >= GRID_SIZE
      ) {
        handleGameOver();
        return prevSnake;
      }

      // Check self collision
      if (prevSnake.some((segment) => segment.x === newHead.x && segment.y === newHead.y)) {
        handleGameOver();
        return prevSnake;
      }

      const newSnake = [newHead, ...prevSnake];

      // Check food
      if (newHead.x === food.x && newHead.y === food.y) {
        setScore((s) => s + 10);
        setSpeed((s) => Math.max(MIN_SPEED, s - SPEED_DECREMENT));
        generateFood(newSnake);
      } else {
        newSnake.pop(); // remove tail if didn't eat
      }

      setDirection(nextDirection);
      return newSnake;
    });
  }, [hasStarted, isPaused, gameOver, nextDirection, food, generateFood, handleGameOver]);

  // Game Loop interval
  useEffect(() => {
    if (!hasStarted || isPaused || gameOver) return;
    const id = setInterval(gameLoop, speed);
    return () => clearInterval(id);
  }, [gameLoop, hasStarted, isPaused, gameOver, speed]);

  // --- Keyboard Controls ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }

      if (e.key === ' ' || e.key === 'Enter') {
        if (gameOver) {
          resetGame();
        } else if (!hasStarted) {
          setHasStarted(true);
        } else {
          setIsPaused(p => !p);
        }
        return;
      }

      if (!hasStarted || isPaused || gameOver) return;

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          if (direction.y !== 1) setNextDirection({ x: 0, y: -1 });
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          if (direction.y !== -1) setNextDirection({ x: 0, y: 1 });
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          if (direction.x !== 1) setNextDirection({ x: -1, y: 0 });
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          if (direction.x !== -1) setNextDirection({ x: 1, y: 0 });
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [direction, hasStarted, isPaused, gameOver]);

  // Manual touch setters
  const handleTouchDir = (x: number, y: number) => {
    if (x !== 0 && direction.x !== -x) setNextDirection({ x, y: 0 });
    if (y !== 0 && direction.y !== -y) setNextDirection({ x: 0, y });
  };


  return (
    <div className="min-h-screen bg-[#000000] text-[#00FFFF] font-sans flex flex-col items-center py-6 px-4 relative overflow-hidden">
      
      {/* --- Environment / Background Effects --- */}
      <div className="crt-overlay"></div>

      {/* --- Header --- */}
      <header className="mb-8 text-center z-10 w-full mt-4">
        <h1 
          className="glitch-text font-display text-4xl md:text-5xl font-black tracking-tighter"
          data-text="SNAKE_BEATS.EXE"
        >
          SNAKE_BEATS.EXE
        </h1>
        <p className="font-sans text-xl mt-2 tracking-[0.2em] animate-pulse">
           &gt;_ BUILD_ID: 0x8F9B2
        </p>
      </header>

      <div className="flex flex-col lg:flex-row gap-8 w-full max-w-[1400px] justify-center items-start z-10">
        
        {/* =======================
            LEFT PANEL: AUDIO_SUBSYSTEM 
            ======================= */}
        <div className="w-full lg:w-[320px] flex-shrink-0 bg-transparent border-2 border-[#00FFFF] shadow-[4px_4px_0_#FF00FF] p-6 relative group overflow-hidden">
           
           <div className="flex items-center justify-between mb-6 pb-2 border-b-2 border-[#00FFFF] border-dashed">
             <div className="flex items-center gap-2">
                <Terminal className="text-[#FF00FF] w-5 h-5" />
                <h2 className="font-display text-xs uppercase text-[#00FFFF]">AUDIO_SUBSYS</h2>
             </div>
             <span className="text-xl font-bold text-[#FF00FF] animate-pulse">REC</span>
           </div>

           {/* Audio Element Hidden */}
           <audio 
             ref={audioRef} 
             src={TRACKS[currentTrackIndex].url}
             onTimeUpdate={handleAudioTimeUpdate}
             onEnded={handleTrackEnded}
             onError={(e) => {
               console.error("Audio error", e);
               setAudioError(true);
             }}
           />

           {/* Now Playing Art/Equalizer Fake */}
           <div className="relative w-full aspect-[2/1] bg-black border-2 border-[#FF00FF] mb-6 flex items-center justify-center">
              {isPlaying && !audioError ? (
                <div className="flex gap-1 items-end justify-center h-16 w-full px-4">
                  {[...Array(12)].map((_, i) => (
                    <div
                      key={i}
                      className="w-full bg-[#00FFFF] border-t-2 border-[#FF00FF]"
                      style={{
                         height: `${20 + Math.random() * 80}%`,
                         animation: `equalize ${0.2 + Math.random() * 0.3}s infinite alternate`
                      }}
                    />
                  ))}
                  <style>{`@keyframes equalize { 0% { height: 10%; } 100% { height: 100%; } }`}</style>
                </div>
              ) : (
                <div className="flex flex-col items-center opacity-80 text-[#FF00FF]">
                  <AlertTriangle className="w-8 h-8 mb-2 stroke-current" />
                  <span className="font-sans text-xl uppercase tracking-widest">{audioError ? 'ERR: NO_SIGNAL' : 'STATE: IDLE'}</span>
                </div>
              )}
           </div>

           {/* Track Info */}
           <div className="text-left mb-6 font-display">
             <p className="text-[10px] text-[#FF00FF] mb-1">CURRENT_THREAD:</p>
             <h3 className={`text-sm truncate uppercase bg-[#00FFFF] text-black p-1 inline-block mb-1 shadow-[2px_2px_0_#FF00FF]`}>
               {TRACKS[currentTrackIndex].title}
             </h3>
             <p className="text-[10px] text-[#00FFFF] uppercase mt-2">&gt; AUTHOR: {TRACKS[currentTrackIndex].artist}</p>
           </div>

           {/* Progress Bar */}
           <div className="w-full h-4 border-2 border-[#00FFFF] bg-black mb-6 relative">
              <div 
                className="absolute top-0 left-0 h-full bg-[#FF00FF]"
                style={{ width: `${progress}%` }}
              />
           </div>

           {/* Controls */}
           <div className="flex justify-between items-center gap-2 mb-6">
             <button onClick={handlePrevTrack} className="border-2 border-[#00FFFF] p-2 hover:bg-[#FF00FF] hover:text-black hover:border-[#FF00FF] transition-none text-2xl font-bold">
               &lt;&lt;
             </button>
             <button 
                onClick={togglePlay} 
                className="flex-1 border-2 border-[#FF00FF] bg-[#FF00FF] text-black py-2 font-display text-xs hover:bg-black hover:text-[#FF00FF] transition-none flex justify-center items-center gap-2"
             >
               {isPlaying && !audioError ? <Pause fill="currentColor" stroke="none" className="w-4 h-4"/> : <Play fill="currentColor" stroke="none" className="w-4 h-4"/> }
               {isPlaying && !audioError ? "HALT" : "EXEC"}
             </button>
             <button onClick={handleNextTrack} className="border-2 border-[#00FFFF] p-2 hover:bg-[#00FFFF] hover:text-black transition-none text-2xl font-bold">
               &gt;&gt;
             </button>
           </div>

           {/* Volume Controls */}
           <div className="flex items-center gap-3 p-2 border-2 border-[#00FFFF] border-dashed">
             <button onClick={() => setIsMuted(!isMuted)} className="hover:text-[#FF00FF]">
               {isMuted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
             </button>
             <input
               type="range"
               min="0" max="1" step="0.01"
               value={isMuted ? 0 : volume}
               onChange={(e) => {
                 setVolume(parseFloat(e.target.value));
                 if (isMuted) setIsMuted(false);
               }}
               className="w-full h-2 bg-[#00FFFF] appearance-none cursor-pointer border-y-2 border-black"
               style={{
                  background: `linear-gradient(to right, #FF00FF ${(isMuted?0:volume)*100}%, #00FFFF ${(isMuted?0:volume)*100}%)`
               }}
             />
           </div>

           {/* Playlist Mini List */}
           <div className="mt-8 border-t-2 border-[#00FFFF] pt-4">
             <p className="text-xl uppercase mb-2 font-bold">&gt; QUEUE_DUMP:</p>
             <div className="flex flex-col gap-2 font-sans text-xl">
               {TRACKS.map((track, idx) => (
                 <button
                   key={track.id}
                   onClick={() => {
                     setCurrentTrackIndex(idx);
                     setIsPlaying(true);
                     setAudioError(false);
                   }}
                   className={`flex justify-between items-center px-2 py-1 transition-none text-left border ${currentTrackIndex === idx ? 'border-[#FF00FF] bg-black text-[#FF00FF]' : 'border-transparent hover:bg-[#00FFFF] hover:text-black'}`}
                 >
                   <span className="uppercase">
                     {currentTrackIndex === idx ? '> ' : '  '}{track.title}
                   </span>
                   <span className="text-sm border-l border-current pl-2">{track.duration}</span>
                 </button>
               ))}
             </div>
           </div>
        </div>


        {/* =======================
            CENTER PANEL: GAME ENGINE 
            ======================= */}
        <div className="flex-shrink-0 flex flex-col items-center w-full max-w-[min(100vw-32px,550px)]">
          {/* Score Header */}
          <div className="w-full flex justify-between items-center mb-6 p-4 border-2 border-[#00FFFF] shadow-[4px_4px_0_#FF00FF] bg-black">
             
            <div className="flex flex-col">
              <span className="text-xl text-[#00FFFF] uppercase mb-1">CYCLE_COUNT</span>
              <span className="font-display text-2xl text-[#FF00FF]">{score}</span>
            </div>
            
            <div className="flex flex-col items-center">
              {!hasStarted && !gameOver && (
                 <button 
                   onClick={resetGame}
                   className="px-4 py-3 bg-[#00FFFF] text-black font-display text-[10px] uppercase hover:bg-[#FF00FF] hover:text-black transition-none scale-100 active:scale-95 border-2 border-black"
                 >
                   INITIATE_UPLINK
                 </button>
              )}
               {hasStarted && !gameOver && (
                 <button 
                   onClick={() => setIsPaused(!isPaused)}
                   className={`px-4 py-3 font-display uppercase text-[10px] transition-none border-2 ${isPaused ? 'bg-black text-[#FF00FF] border-[#FF00FF] hover:bg-[#FF00FF] hover:text-black' : 'bg-black text-[#00FFFF] border-[#00FFFF] hover:bg-[#00FFFF] hover:text-black'}`}
                 >
                   {isPaused ? '> RESUME_SYS' : '> HALT_SYS'}
                 </button>
              )}
            </div>

            <div className="flex flex-col text-right">
              <span className="text-xl text-[#FF00FF] uppercase mb-1">MAX_CYCLE</span>
              <span className="font-display text-2xl text-[#00FFFF]">{highScore}</span>
            </div>
          </div>

          {/* Game Board Container */}
          <div 
             className="relative bg-black border-4 border-[#00FFFF] shadow-[6px_6px_0_#FF00FF] w-full aspect-square relative"
          >
             {/* Dynamic color effect based on score */}
             <div className="absolute inset-0 border-8 border-transparent pointer-events-none transition-colors duration-1000" style={{ borderColor: score > 200 ? '#FF00FF' : 'transparent' }}></div>

             {/* Render Snake */}
             {snake.map((segment, index) => {
                const isHead = index === 0;
                return (
                  <div
                    key={`${segment.x}-${segment.y}-${index}`}
                    className={`absolute transition-none`}
                    style={{
                      left: `${(segment.x / GRID_SIZE) * 100}%`,
                      top: `${(segment.y / GRID_SIZE) * 100}%`,
                      width: `${100 / GRID_SIZE}%`,
                      height: `${100 / GRID_SIZE}%`,
                    }}
                  >
                     <div className={`w-full h-full border border-black ${isHead ? 'bg-[#FF00FF] z-10' : 'bg-[#00FFFF]'}`} >
                        {isHead && (
                           // Inner "eye" for the snake head
                           <div className="w-1/2 h-1/2 bg-black m-auto mt-1"></div>
                        )}
                     </div>
                  </div>
                );
             })}

             {/* Render Food */}
             <div
                className="absolute flex items-center justify-center p-0.5"
                style={{
                  left: `${(food.x / GRID_SIZE) * 100}%`,
                  top: `${(food.y / GRID_SIZE) * 100}%`,
                  width: `${100 / GRID_SIZE}%`,
                  height: `${100 / GRID_SIZE}%`,
                }}
             >
                <div 
                   className="w-full h-full bg-[#FF00FF] border-2 border-[#00FFFF]"
                   style={{
                      animation: 'ping 0.8s cubic-bezier(0, 0, 0.2, 1) infinite'
                   }}
                />
             </div>

             {/* Overlays */}
             {!hasStarted && !gameOver && (
                <div 
                  className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center p-4 border-4 border-[#00FFFF] border-dashed outline outline-4 outline-black -outline-offset-8"
                >
                  <p className="font-display text-[#00FFFF] text-sm md:text-md uppercase mb-6 text-center leading-loose">
                    &gt; AWAITING_INPUT_SIGNAL_
                  </p>
                  <div className="px-3 py-1 bg-[#FF00FF] text-black font-sans text-2xl animate-pulse">PRESS SPACE TO BEGIN</div>
                </div>
             )}
             
             {isPaused && hasStarted && !gameOver && (
                <div 
                  className="absolute inset-0 bg-black/80 flex items-center justify-center"
                >
                  <p className="glitch-text font-display text-[#FF00FF] text-2xl" data-text="EXECUTION_HALTED">EXECUTION_HALTED</p>
                </div>
             )}

             {gameOver && (
                <div 
                  className="absolute inset-0 bg-[#FF00FF]/20 flex flex-col items-center justify-center border-4 border-[#FF00FF] backdrop-blur-sm"
                  style={{ animation: 'text-flicker 0.2s infinite' }}
                >
                  <div className="bg-black border-4 border-[#00FFFF] p-6 text-center max-w-[80%] shadow-[8px_8px_0_#FF00FF]">
                     <AlertTriangle className="text-[#FF00FF] w-12 h-12 mx-auto mb-4" />
                     <h2 className="font-display text-xl md:text-2xl text-[#FF00FF] mb-2 leading-tight">FATAL_EXCEPTION 0x00A1</h2>
                     <p className="font-sans text-2xl text-[#00FFFF] mb-6">&gt; MEMORY_SEGMENTATION_FAULT</p>
                     
                     <button 
                       onClick={resetGame}
                       className="px-6 py-2 bg-[#00FFFF] text-black font-display text-[10px] uppercase hover:bg-[#FF00FF] transition-none w-full border-2 border-black"
                     >
                       REBOOT_SYSTEM_NOW
                     </button>
                  </div>
                </div>
             )}
          </div>
        </div>


        {/* =======================
            RIGHT PANEL: I/O_INSTR 
            ======================= */}
        <div className="w-full lg:w-[280px] flex-shrink-0 flex flex-col gap-6">
          {/* Instructions Desktop */}
          <div className="hidden lg:block bg-black border-2 border-[#00FFFF] p-6 shadow-[4px_4px_0_#FF00FF] relative">
             <h3 className="font-display text-[12px] uppercase text-[#FF00FF] mb-6 border-b-2 border-dashed border-[#00FFFF] pb-2">&gt; I/O_INSTRUCTIONS</h3>
             
             <ul className="space-y-6 font-sans text-2xl">
               <li className="flex flex-col gap-2">
                 <span className="text-[#00FFFF] font-bold">:: VECTOR_CONTROL</span>
                 <div className="grid grid-cols-2 gap-4 mt-2">
                   <div className="border border-[#FF00FF] p-2 text-center text-[#FF00FF]">WASD</div>
                   <div className="border border-[#00FFFF] p-2 text-center text-[#00FFFF]">ARROWS</div>
                 </div>
               </li>
               <li className="flex flex-col gap-2">
                 <span className="text-[#00FFFF] font-bold">:: EXEC_FLOW</span>
                 <div className="border border-[#FF00FF] p-2 text-center text-black bg-[#FF00FF] mt-2 font-display text-[10px]">
                    [SPACE_BAR]
                 </div>
                 <span className="text-center text-sm mt-1">INTERRUPT / RESUME</span>
               </li>
             </ul>
          </div>

          {/* Touch Controls (Mobile) */}
          <div className="lg:hidden bg-black border-2 border-[#00FFFF] p-4 shadow-[4px_4px_0_#FF00FF] flex flex-col items-center gap-4">
             <h3 className="font-display text-[10px] uppercase text-[#FF00FF] w-full text-center border-b-2 border-dashed border-[#00FFFF] pb-2">&gt; MANUAL_OVERRIDE</h3>
             
             <div className="grid grid-cols-3 gap-1 p-2 bg-[#00FFFF]/10 border border-[#00FFFF]">
                <div />
                <button 
                  onClick={() => handleTouchDir(0, -1)}
                  className="w-16 h-16 bg-black border-2 border-[#00FFFF] active:bg-[#FF00FF] active:border-[#FF00FF] flex items-center justify-center transition-none uppercase"
                >
                  <span className="text-2xl">W</span>
                </button>
                <div />
                
                <button 
                  onClick={() => handleTouchDir(-1, 0)}
                  className="w-16 h-16 bg-black border-2 border-[#00FFFF] active:bg-[#FF00FF] active:border-[#FF00FF] flex items-center justify-center transition-none uppercase"
                >
                   <span className="text-2xl">A</span>
                </button>
                <div className="w-16 h-16 bg-[#00FFFF]/20 flex items-center justify-center border-2 border-dashed border-[#00FFFF]">
                   <Cpu className="text-[#00FFFF] w-6 h-6" />
                </div>
                <button 
                  onClick={() => handleTouchDir(1, 0)}
                   className="w-16 h-16 bg-black border-2 border-[#00FFFF] active:bg-[#FF00FF] active:border-[#FF00FF] flex items-center justify-center transition-none uppercase"
                >
                   <span className="text-2xl">D</span>
                </button>

                <div />
                <button 
                  onClick={() => handleTouchDir(0, 1)}
                  className="w-16 h-16 bg-black border-2 border-[#00FFFF] active:bg-[#FF00FF] active:border-[#FF00FF] flex items-center justify-center transition-none uppercase"
                >
                   <span className="text-2xl">S</span>
                </button>
                <div />
             </div>
          </div>
          
          <div className="bg-black border-2 border-[#00FFFF] p-4 shadow-[4px_4px_0_#FF00FF] flex items-center justify-center">
             <div className="flex w-full items-center gap-4">
               <HardDrive className="w-10 h-10 text-[#FF00FF] flex-shrink-0" />
               <div className="flex flex-col w-full text-right">
                 <span className="font-sans text-xl font-bold text-[#00FFFF] uppercase border-b-2 border-dashed border-[#FF00FF] pb-1 mb-1">CONNECT_STAT</span>
                 <span className="font-display text-xs text-black bg-[#00FFFF] p-1 mt-1 animate-pulse text-center">LINK_ESTABLISHED</span>
               </div>
             </div>
          </div>

        </div>
      </div>
    </div>
  );
}
