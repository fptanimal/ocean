/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, Clock, Droplets, Play, RefreshCw, ChevronRight, Waves } from 'lucide-react';
import OceanGame from './components/OceanGame';
import { Difficulty, GameState } from './types';
import confetti from 'canvas-confetti';

export default function App() {
  const [gameState, setGameState] = useState<GameState>('START');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [score, setScore] = useState(0);
  const [cleanliness, setCleanliness] = useState(0);
  const [timeRemaining, setTimeRemaining] = useState(60);

  const startGame = (diff: Difficulty) => {
    setDifficulty(diff);
    setScore(0);
    setCleanliness(0);
    setTimeRemaining(60);
    setGameState('PLAYING');
  };

  const handleGameOver = (finalScore: number) => {
    setGameState('END');
    if (finalScore > 100) {
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#60a5fa', '#3b82f6', '#2563eb']
      });
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white font-sans selection:bg-blue-500/30 overflow-hidden relative">
      {/* Dynamic Background */}
      <div className="absolute inset-0 z-0 opacity-20 pointer-events-none">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,#1e293b,transparent)]" />
      </div>

      <AnimatePresence mode="wait">
        {gameState === 'START' && (
          <motion.div
            key="start-screen"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.1 }}
            className="flex flex-col items-center justify-center min-h-screen relative z-10 px-4"
          >
            <div className="text-center mb-16">
              <motion.div
                animate={{ rotate: [-2, 2, -2], y: [0, -15, 0] }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                className="relative inline-block mb-8"
              >
                <div className="absolute -inset-4 bg-blue-500/20 blur-2xl rounded-full" />
                <Waves className="w-24 h-24 text-blue-400 relative z-10 drop-shadow-[0_0_15px_rgba(96,165,250,0.5)]" />
              </motion.div>
              <h1 className="text-7xl font-black italic tracking-tighter mb-4 text-white drop-shadow-[0_5px_0_rgba(30,41,59,1)]">
                OCEAN <span className="text-blue-400">CLEANUP</span>
              </h1>
              <p className="text-slate-300 max-w-lg mx-auto text-xl font-medium tracking-tight">
                Pilot your boat and dive into high-stakes eco-mining. 
                <span className="block text-blue-400 font-black mt-2">CAN YOU SAVE THE REEF?</span>
              </p>
            </div>

            <div className="flex flex-col gap-6 w-full max-w-md">
              <div className="grid grid-cols-3 gap-3 mb-4">
                {(['easy', 'medium', 'hard'] as Difficulty[]).map((level) => (
                  <button
                    key={level}
                    onClick={() => setDifficulty(level)}
                    className={`p-4 rounded-2xl border-4 transition-all font-black uppercase text-xs tracking-widest ${
                      difficulty === level 
                        ? 'bg-blue-600 border-blue-400 text-white shadow-[0_4px_0_0_rgba(30,58,138,1)]' 
                        : 'bg-slate-800 border-slate-700 text-slate-500 hover:border-slate-500'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>

              <motion.button
                id="btn-game-start"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => startGame(difficulty)}
                className="group relative h-24 bg-gradient-to-b from-yellow-300 to-orange-500 rounded-full border-b-[10px] border-orange-800 flex items-center justify-center gap-4 px-16 transition-all hover:brightness-110 active:border-b-0 active:translate-y-2 shadow-[0_20px_40px_rgba(234,179,8,0.3)] overflow-hidden"
              >
                <div className="absolute top-0 left-0 w-full h-[50%] bg-white/20 pointer-events-none" />
                <span className="text-4xl font-black text-white italic tracking-tighter drop-shadow-[0_4px_0_rgba(154,52,18,1)]">
                  START GAME
                </span>
              </motion.button>
            </div>
          </motion.div>
        )}

        {gameState === 'PLAYING' && (
          <motion.div
            key="playing-screen"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="h-screen w-screen flex flex-col items-center justify-start relative z-10"
          >
            {/* Game Canvas */}
            <div className="flex-1 w-full relative">
              <OceanGame
                difficulty={difficulty}
                onUpdateScore={(s) => setScore(prev => prev + s)}
                onUpdateCleanliness={(c) => setCleanliness(prev => Math.min(100, Math.max(0, prev + c)))}
                onTimeTick={(t) => setTimeRemaining(t)}
                onGameOver={handleGameOver}
                cleanliness={cleanliness}
                score={score}
                timer={timeRemaining}
              />
            </div>
          </motion.div>
        )}

        {gameState === 'END' && (
          <motion.div
            key="end-screen"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.1 }}
            className="flex flex-col items-center justify-center min-h-screen relative z-10 px-4"
          >
            <div className="bg-slate-900/90 backdrop-blur-2xl p-10 rounded-[3rem] border-8 border-slate-700 shadow-[0_20px_0_0_rgba(15,23,42,1)] text-center max-w-md w-full relative">
              <div className="absolute -top-16 left-1/2 -translate-x-1/2 p-4 bg-yellow-500 border-8 border-slate-900 rounded-full shadow-xl">
                <Trophy className="w-16 h-16 text-yellow-900" />
              </div>

              <h2 className="text-5xl font-black italic tracking-tighter mb-4 mt-8">MISSION <span className="text-blue-400">COMPLETE!</span></h2>
              
              <div className="bg-slate-950/50 p-6 rounded-3xl border-4 border-slate-800 mb-8 mt-6">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-slate-500 font-black uppercase text-xs">Total Score</span>
                  <span className="text-3xl font-black text-yellow-400">{score.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-black uppercase text-xs">Ocean Clarity</span>
                  <span className="text-3xl font-black text-teal-400">{Math.round(cleanliness)}%</span>
                </div>
              </div>

              <p className="text-slate-400 mb-8 font-medium italic">
                {cleanliness >= 80
                  ? "AMAZING! The ocean is pristine and the fish are happy!"
                  : "NOT BAD! But the sea still needs your help. Try again!"}
              </p>

              <div className="flex flex-col gap-4">
                <button
                  onClick={() => setGameState('START')}
                  className="w-full flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-500 text-white py-5 rounded-2xl transition-all border-b-8 border-blue-800 active:border-b-0 active:translate-y-2 shadow-lg"
                >
                  <RefreshCw className="w-6 h-6" /> 
                  <span className="text-2xl font-black italic tracking-tighter uppercase">Play Again</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function HUDItem({ icon, label, value, suffix = "" }: { icon: React.ReactNode, label: string, value: number | string, suffix?: string }) {
  return (
    <div className="bg-slate-800/80 backdrop-blur-md px-4 py-2 rounded-2xl border border-slate-700 shadow-xl flex items-center gap-3 min-w-[120px]">
      <div className="p-2 rounded-xl bg-slate-900/50 whitespace-nowrap">
        {icon}
      </div>
      <div className="flex flex-col">
        <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">{label}</span>
        <span className="text-lg font-bold font-mono tracking-tight leading-none overflow-hidden text-ellipsis whitespace-nowrap">
          {value}{suffix}
        </span>
      </div>
    </div>
  );
}

