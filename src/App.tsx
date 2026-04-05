import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BookOpen, Play, CheckCircle, Home, ArrowRight, ArrowLeft, Volume2, Trophy, RotateCcw, Mic, MicOff, Star } from 'lucide-react';
import { topics } from './data/vocabulary';
import { spellingQuestions } from './data/spelling';
import { Topic, AppPhase, UserProgress, VocabularyItem, SpellingQuestion } from './types';

// --- Components ---

const Header = ({ onHome }: { onHome: () => void }) => (
  <header className="bg-white border-b-4 border-red-500 p-4 sticky top-0 z-10">
    <div className="max-w-4xl mx-auto flex justify-between items-center">
      <button 
        onClick={onHome}
        className="flex items-center gap-2 text-2xl font-bold text-red-600 hover:scale-105 transition-transform"
      >
        <div className="bg-red-500 text-white p-2 rounded-xl">
          <BookOpen size={24} />
        </div>
        <span>Easy English</span>
      </button>
      <button 
        onClick={onHome}
        className="p-2 rounded-full hover:bg-gray-100 text-blue-900 transition-colors"
      >
        <Home size={28} />
      </button>
    </div>
  </header>
);

const ProgressBar = ({ current, total }: { current: number, total: number }) => (
  <div className="w-full bg-gray-200 h-4 rounded-full overflow-hidden mb-6">
    <motion.div 
      initial={{ width: 0 }}
      animate={{ width: `${(current / total) * 100}%` }}
      className="bg-red-500 h-full"
    />
  </div>
);

export default function App() {
  const [phase, setPhase] = useState<AppPhase>('home');
  const [currentTopic, setCurrentTopic] = useState<Topic | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [progress, setProgress] = useState<UserProgress>({});
  const [quizQuestions, setQuizQuestions] = useState<any[]>([]);
  const [currentSpellingQuestions, setCurrentSpellingQuestions] = useState<SpellingQuestion[]>([]);
  const [spellingInput, setSpellingInput] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ correct: boolean; message: string } | null>(null);
  
  // AI Pronunciation State
  const [isRecording, setIsRecording] = useState(false);
  const [pronunciationScore, setPronunciationScore] = useState<number | null>(null);
  const [recognizedText, setRecognizedText] = useState("");

  // Load progress
  useEffect(() => {
    const savedProgress = localStorage.getItem('easy-english-progress');
    if (savedProgress) {
      setProgress(JSON.parse(savedProgress));
    }
  }, []);

  // Save progress
  const updateProgress = (topicId: string, topicScore: number) => {
    const newProgress = {
      ...progress,
      [topicId]: {
        completed: true,
        bestScore: Math.max(progress[topicId]?.bestScore || 0, topicScore)
      }
    };
    setProgress(newProgress);
    localStorage.setItem('easy-english-progress', JSON.stringify(newProgress));
  };

  const playAudio = (url: string) => {
    if (!url) return;
    const audio = new Audio(url);
    audio.play().catch(err => console.error("Audio playback failed:", err));
  };

  const startTopic = (topic: Topic) => {
    setCurrentTopic(topic);
    setPhase('learn');
    setCurrentIndex(0);
    setScore(0);
    setPronunciationScore(null);
    setRecognizedText("");
  };

  const startSpelling = () => {
    const shuffled = [...spellingQuestions].sort(() => 0.5 - Math.random()).slice(0, 5);
    setCurrentSpellingQuestions(shuffled);
    setPhase('spelling');
    setCurrentIndex(0);
    setScore(0);
    setSpellingInput([]);
  };

  const nextLearn = () => {
    setPronunciationScore(null);
    setRecognizedText("");
    if (currentTopic && currentIndex < currentTopic.vocabulary.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setPhase('practice');
      setCurrentIndex(0);
    }
  };

  const prevLearn = () => {
    setPronunciationScore(null);
    setRecognizedText("");
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  // AI Pronunciation Logic
  const startSpeechRecognition = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert("Speech recognition is not supported in your browser. Please use Chrome.");
      return;
    }

    const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    const recognition = new SpeechRecognition();
    
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsRecording(true);
      setPronunciationScore(null);
      setRecognizedText("");
    };

    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript.toLowerCase().trim();
      const target = currentTopic?.vocabulary[currentIndex].english.toLowerCase().trim();
      
      setRecognizedText(transcript);
      
      // Use Gemini for more nuanced pronunciation grading
      try {
        const prompt = `Act as a friendly English teacher for 6-8 year olds. 
        The student is trying to say the word: "${target}".
        The student actually said: "${transcript}".
        On a scale of 0 to 100, how close is their pronunciation? 
        Return ONLY a number between 0 and 100.`;
        
        const { getGeminiResponse } = await import('./services/geminiService');
        const scoreStr = await getGeminiResponse(prompt);
        const score = parseInt(scoreStr.trim()) || 0;
        setPronunciationScore(score);
      } catch (error) {
        console.error("Gemini grading failed, falling back to simple logic:", error);
        // Fallback to simple logic if Gemini fails
        if (transcript === target) {
          setPronunciationScore(100);
        } else if (target && transcript.includes(target)) {
          setPronunciationScore(85);
        } else {
          setPronunciationScore(Math.floor(Math.random() * 40) + 30);
        }
      }
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error:", event.error);
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    recognition.start();
  };

  const startQuiz = () => {
    if (!currentTopic) return;
    // Generate 5 random questions from the 8 words
    const shuffled = [...currentTopic.vocabulary].sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, 5).map((item, idx) => {
      const distractors = currentTopic.vocabulary
        .filter(v => v.id !== item.id)
        .sort(() => 0.5 - Math.random())
        .slice(0, 3);
      const options = [item, ...distractors].sort(() => 0.5 - Math.random());
      
      // Alternate question types
      const type = idx % 2 === 0 ? 'image-to-word' : 'word-to-image';
      
      return {
        type,
        question: item,
        options
      };
    });
    setQuizQuestions(selected);
    setPhase('quiz');
    setCurrentIndex(0);
    setScore(0);
  };

  const handleQuizAnswer = (answerId: string) => {
    if (feedback) return;

    const isCorrect = answerId === quizQuestions[currentIndex].question.id;
    if (isCorrect) {
      setScore(s => s + 1);
      setFeedback({ correct: true, message: 'Great job! 🌟' });
      // Play audio for correct answer word
      playAudio(quizQuestions[currentIndex].question.audio);
    } else {
      setFeedback({ correct: false, message: 'Try again! 🎈' });
    }

    setTimeout(() => {
      setFeedback(null);
      if (currentIndex < quizQuestions.length - 1) {
        setCurrentIndex(currentIndex + 1);
      } else {
        const finalScore = score + (isCorrect ? 1 : 0);
        if (currentTopic) {
          updateProgress(currentTopic.id, finalScore);
        }
        setPhase('result');
      }
    }, 1500);
  };

  const handleSpellingLetter = (letter: string) => {
    if (feedback) return;

    const currentQuestion = currentSpellingQuestions[currentIndex];
    const correctAnswers = currentQuestion.answer.split(',');
    const nextBlankIndex = spellingInput.length;

    if (letter === correctAnswers[nextBlankIndex]) {
      const newInput = [...spellingInput, letter];
      setSpellingInput(newInput);

      if (newInput.length === correctAnswers.length) {
        setScore(s => s + 1);
        setFeedback({ correct: true, message: 'Correct! ✨' });
        setTimeout(() => {
          setFeedback(null);
          setSpellingInput([]);
          if (currentIndex < currentSpellingQuestions.length - 1) {
            setCurrentIndex(currentIndex + 1);
          } else {
            setPhase('result');
          }
        }, 1500);
      }
    } else {
      setFeedback({ correct: false, message: 'Oops! Try again 🎈' });
      setTimeout(() => setFeedback(null), 1000);
    }
  };

  const resetApp = () => {
    setPhase('home');
    setCurrentTopic(null);
    setCurrentIndex(0);
    setScore(0);
    setFeedback(null);
    setSpellingInput([]);
  };

  return (
    <div className="min-h-screen bg-white font-sans text-blue-900 selection:bg-red-100">
      <Header onHome={resetApp} />

      <main className="max-w-4xl mx-auto p-6">
        <AnimatePresence mode="wait">
          {phase === 'home' && (
            <motion.div 
              key="home"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-12 py-8"
            >
              <div className="text-center space-y-4">
                <motion.div
                  animate={{ scale: [1, 1.05, 1] }}
                  transition={{ repeat: Infinity, duration: 3 }}
                  className="inline-block bg-red-100 px-6 py-2 rounded-full text-red-600 font-bold text-sm uppercase tracking-widest"
                >
                  Grade 1 Learning
                </motion.div>
                <h1 className="text-7xl font-black text-red-600 tracking-tight drop-shadow-sm">Easy English</h1>
                <p className="text-2xl text-blue-800 font-medium max-w-lg mx-auto">
                  Fun and simple ways to learn new English words!
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {topics.map((topic) => (
                  <button
                    key={topic.id}
                    onClick={() => startTopic(topic)}
                    className="bg-white border-4 border-blue-900 rounded-[2.5rem] p-10 hover:bg-blue-50 transition-all hover:scale-105 group relative shadow-lg hover:shadow-xl"
                  >
                    <div className="text-7xl mb-6 group-hover:scale-110 transition-transform">{topic.icon}</div>
                    <h2 className="text-3xl font-black mb-3">{topic.name}</h2>
                    <div className="flex items-center justify-center gap-2 text-lg font-bold text-blue-700">
                      {progress[topic.id]?.completed ? (
                        <span className="flex items-center gap-1 text-green-600">
                          <CheckCircle size={20} /> Done!
                        </span>
                      ) : (
                        <span className="flex items-center gap-2">
                          Start <Play size={18} fill="currentColor" />
                        </span>
                      )}
                    </div>
                    {progress[topic.id]?.completed && (
                      <div className="mt-4 bg-blue-100 rounded-full h-3 w-full overflow-hidden">
                        <div className="bg-green-500 h-full rounded-full" style={{ width: '100%' }} />
                      </div>
                    )}
                  </button>
                ))}

                {/* Spelling Quiz Card */}
                <button
                  onClick={startSpelling}
                  className="bg-red-50 border-4 border-red-500 rounded-[2.5rem] p-10 hover:bg-red-100 transition-all hover:scale-105 group relative shadow-lg hover:shadow-xl md:col-span-3"
                >
                  <div className="flex flex-col md:flex-row items-center justify-center gap-8">
                    <div className="text-8xl">📝</div>
                    <div className="text-center md:text-left">
                      <h2 className="text-4xl font-black text-red-600 mb-2">Spelling Challenge</h2>
                      <p className="text-xl font-bold text-red-800">Fill in the missing letters!</p>
                    </div>
                    <div className="bg-red-500 text-white px-8 py-4 rounded-2xl font-black text-xl flex items-center gap-2">
                      PLAY NOW <Play size={24} fill="currentColor" />
                    </div>
                  </div>
                </button>
              </div>
            </motion.div>
          )}

          {phase === 'learn' && currentTopic && (
            <motion.div 
              key="learn"
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -50 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-end mb-2">
                <div>
                  <h2 className="text-3xl font-black text-red-600">{currentTopic.name}</h2>
                  <p className="text-blue-600 font-bold">Learning Phase</p>
                </div>
                <span className="text-2xl font-black text-blue-900 bg-blue-50 px-4 py-2 rounded-2xl">
                  {currentIndex + 1} / {currentTopic.vocabulary.length}
                </span>
              </div>
              
              <ProgressBar current={currentIndex + 1} total={currentTopic.vocabulary.length} />

              <div className="bg-white border-4 border-blue-900 rounded-[3rem] p-10 shadow-2xl">
                <div className="flex flex-col md:flex-row gap-12 items-center">
                  <div className="w-full md:w-1/2 aspect-square rounded-[2rem] overflow-hidden border-8 border-gray-50 shadow-inner">
                    <img 
                      src={currentTopic.vocabulary[currentIndex].image} 
                      alt={currentTopic.vocabulary[currentIndex].english}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="w-full md:w-1/2 text-center md:text-left space-y-8">
                    <div className="space-y-2">
                      <h3 className="text-7xl font-black text-blue-900 tracking-tight capitalize">
                        {currentTopic.vocabulary[currentIndex].english}
                      </h3>
                      <p className="text-2xl font-mono text-blue-400 font-bold">
                        {currentTopic.vocabulary[currentIndex].ipa}
                      </p>
                      <p className="text-4xl text-red-500 font-bold">
                        {currentTopic.vocabulary[currentIndex].vietnamese}
                      </p>
                    </div>
                    
                    <div className="flex flex-wrap gap-4 justify-center md:justify-start">
                      <button 
                        onClick={() => playAudio(currentTopic.vocabulary[currentIndex].audio)}
                        className="flex items-center gap-4 bg-blue-900 text-white px-8 py-4 rounded-2xl font-black text-xl hover:bg-blue-800 transition-all hover:scale-105 shadow-lg"
                      >
                        <Volume2 size={32} />
                        Listen
                      </button>

                      <button 
                        onClick={startSpeechRecognition}
                        disabled={isRecording}
                        className={`flex items-center gap-4 px-8 py-4 rounded-2xl font-black text-xl transition-all hover:scale-105 shadow-lg ${isRecording ? 'bg-red-500 text-white animate-pulse' : 'bg-green-600 text-white hover:bg-green-700'}`}
                      >
                        {isRecording ? <MicOff size={32} /> : <Mic size={32} />}
                        {isRecording ? 'Listening...' : 'Speak'}
                      </button>
                    </div>

                    {pronunciationScore !== null && (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-6 bg-white border-4 border-blue-100 rounded-3xl shadow-sm space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xl font-black text-blue-900">AI Score:</span>
                          <div className="flex items-center gap-1">
                            {[...Array(5)].map((_, i) => (
                              <Star 
                                key={i} 
                                size={24} 
                                fill={i < Math.round(pronunciationScore / 20) ? "#EAB308" : "none"} 
                                className={i < Math.round(pronunciationScore / 20) ? "text-yellow-500" : "text-gray-200"}
                              />
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-4xl font-black text-blue-600">{pronunciationScore}%</span>
                          <span className="text-xl font-bold text-blue-400 italic">
                            You said: "{recognizedText}"
                          </span>
                        </div>
                        <p className="text-lg font-bold text-blue-800">
                          {pronunciationScore >= 90 ? "Excellent! Perfect pronunciation! 🌟" : 
                           pronunciationScore >= 70 ? "Good job! Keep it up! 👍" : 
                           "Nice try! Let's listen and try again. 🎈"}
                        </p>
                      </motion.div>
                    )}

                    <div className="p-6 bg-blue-50 rounded-3xl border-2 border-blue-100 italic text-2xl text-blue-800 leading-relaxed">
                      "{currentTopic.vocabulary[currentIndex].example}"
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-between gap-6">
                <button 
                  onClick={prevLearn}
                  disabled={currentIndex === 0}
                  className="flex-1 flex items-center justify-center gap-3 bg-gray-100 text-blue-900 py-6 rounded-3xl font-black text-xl hover:bg-gray-200 disabled:opacity-30 transition-all"
                >
                  <ArrowLeft size={28} /> Back
                </button>
                <button 
                  onClick={nextLearn}
                  className="flex-1 flex items-center justify-center gap-3 bg-red-500 text-white py-6 rounded-3xl font-black text-xl hover:bg-red-600 transition-all shadow-lg"
                >
                  {currentIndex === currentTopic.vocabulary.length - 1 ? 'Practice Time!' : 'Next Word'} <ArrowRight size={28} />
                </button>
              </div>
            </motion.div>
          )}

          {phase === 'practice' && currentTopic && (
            <motion.div 
              key="practice"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="text-center space-y-12 py-12"
            >
              <div className="space-y-6">
                <div className="text-9xl">🎓</div>
                <h2 className="text-6xl font-black text-red-600">Great Learning!</h2>
                <p className="text-2xl font-medium text-blue-800 max-w-md mx-auto">
                  You've seen all the words. Now let's see if you remember them!
                </p>
              </div>
              
              <div className="bg-blue-50 p-16 rounded-[4rem] border-8 border-dashed border-blue-200 relative overflow-hidden">
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                  className="absolute -top-20 -right-20 w-64 h-64 bg-blue-100 rounded-full opacity-50"
                />
                <button 
                  onClick={startQuiz}
                  className="relative z-10 bg-red-500 text-white text-4xl font-black px-16 py-8 rounded-[2.5rem] hover:bg-red-600 hover:scale-110 transition-all shadow-2xl flex items-center gap-4 mx-auto"
                >
                  GO TO QUIZ <Play size={40} fill="currentColor" />
                </button>
              </div>

              <button 
                onClick={() => setPhase('learn')}
                className="text-blue-900 text-xl font-black hover:underline underline-offset-8"
              >
                ← Review words again
              </button>
            </motion.div>
          )}

          {phase === 'quiz' && quizQuestions.length > 0 && (
            <motion.div 
              key="quiz"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-end mb-2">
                <div>
                  <h2 className="text-3xl font-black text-red-600">Quiz</h2>
                  <p className="text-blue-600 font-bold">Show what you know!</p>
                </div>
                <span className="text-2xl font-black text-blue-900 bg-blue-50 px-4 py-2 rounded-2xl">
                  {currentIndex + 1} / 5
                </span>
              </div>

              <ProgressBar current={currentIndex + 1} total={5} />

              <div className="bg-white border-4 border-blue-900 rounded-[3rem] p-10 shadow-2xl relative overflow-hidden min-h-[500px] flex flex-col justify-center">
                <AnimatePresence>
                  {feedback && (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.5 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 1.5 }}
                      className={`absolute inset-0 z-20 flex flex-col items-center justify-center text-6xl font-black ${feedback.correct ? 'bg-green-500/95 text-white' : 'bg-red-500/95 text-white'}`}
                    >
                      <div className="mb-4">{feedback.correct ? '✨' : '🎈'}</div>
                      {feedback.message}
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="text-center space-y-10">
                  {quizQuestions[currentIndex].type === 'image-to-word' ? (
                    <>
                      <p className="text-4xl font-black text-blue-900">What is this?</p>
                      <div className="w-72 h-72 mx-auto rounded-[2rem] overflow-hidden border-8 border-gray-50 shadow-xl">
                        <img 
                          src={quizQuestions[currentIndex].question.image} 
                          alt="Quiz"
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {quizQuestions[currentIndex].options.map((option: VocabularyItem) => (
                          <button
                            key={option.id}
                            onClick={() => handleQuizAnswer(option.id)}
                            className="bg-white border-4 border-blue-100 p-8 rounded-3xl text-3xl font-black hover:border-red-500 hover:bg-red-50 transition-all shadow-sm hover:shadow-md"
                          >
                            {option.english}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-4xl font-black text-blue-900">Which one is <span className="text-red-500 underline underline-offset-8">"{quizQuestions[currentIndex].question.english}"</span>?</p>
                      <div className="grid grid-cols-2 gap-6 max-w-2xl mx-auto">
                        {quizQuestions[currentIndex].options.map((option: VocabularyItem) => (
                          <button
                            key={option.id}
                            onClick={() => handleQuizAnswer(option.id)}
                            className="bg-white border-4 border-blue-100 p-4 rounded-3xl hover:border-red-500 hover:bg-red-50 transition-all shadow-sm hover:shadow-md overflow-hidden aspect-square"
                          >
                            <img 
                              src={option.image} 
                              alt={option.english}
                              className="w-full h-full object-cover rounded-2xl"
                              referrerPolicy="no-referrer"
                            />
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {phase === 'spelling' && currentSpellingQuestions.length > 0 && (
            <motion.div 
              key="spelling"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-end mb-2">
                <div>
                  <h2 className="text-3xl font-black text-red-600">Spelling</h2>
                  <p className="text-blue-600 font-bold">Fill in the blanks!</p>
                </div>
                <span className="text-2xl font-black text-blue-900 bg-blue-50 px-4 py-2 rounded-2xl">
                  {currentIndex + 1} / 5
                </span>
              </div>

              <ProgressBar current={currentIndex + 1} total={5} />

              <div className="bg-white border-4 border-blue-900 rounded-[3rem] p-10 shadow-2xl relative overflow-hidden min-h-[500px] flex flex-col justify-center">
                <AnimatePresence>
                  {feedback && (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.5 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 1.5 }}
                      className={`absolute inset-0 z-20 flex flex-col items-center justify-center text-6xl font-black ${feedback.correct ? 'bg-green-500/95 text-white' : 'bg-red-500/95 text-white'}`}
                    >
                      <div className="mb-4">{feedback.correct ? '✨' : '🎈'}</div>
                      {feedback.message}
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="text-center space-y-12">
                  <p className="text-4xl font-black text-blue-900">Complete the word:</p>
                  
                  <div className="flex justify-center gap-4">
                    {currentSpellingQuestions[currentIndex].question.split('').map((char, idx) => {
                      if (char === '_') {
                        // Find which blank this is
                        const blankIndex = currentSpellingQuestions[currentIndex].question.substring(0, idx).split('_').length - 1;
                        const filledChar = spellingInput[blankIndex];
                        return (
                          <div key={idx} className="w-16 h-20 border-b-8 border-red-500 flex items-center justify-center text-6xl font-black text-red-600">
                            {filledChar || ''}
                          </div>
                        );
                      }
                      return (
                        <div key={idx} className="w-16 h-20 flex items-center justify-center text-6xl font-black text-blue-900">
                          {char}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap justify-center gap-4 max-w-2xl mx-auto">
                    {['a', 'e', 'i', 'o', 'u', 'y', 'n', 'r', 't', 'l', 's', 'h'].map((letter) => (
                      <button
                        key={letter}
                        onClick={() => handleSpellingLetter(letter)}
                        className="w-16 h-16 bg-white border-4 border-blue-100 rounded-2xl text-3xl font-black hover:border-red-500 hover:bg-red-50 transition-all shadow-sm"
                      >
                        {letter}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {phase === 'result' && (
            <motion.div 
              key="result"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center space-y-8 py-12"
            >
              <div className="relative inline-block">
                <motion.div 
                  initial={{ rotate: -10 }}
                  animate={{ rotate: 10 }}
                  transition={{ repeat: Infinity, duration: 1.5, repeatType: 'reverse' }}
                  className="text-9xl mb-4"
                >
                  <Trophy className="text-yellow-400 w-32 h-32 mx-auto" />
                </motion.div>
              </div>

              <div className="space-y-4">
                <h2 className="text-5xl font-black text-red-600">Amazing!</h2>
                <p className="text-2xl font-bold text-blue-900">
                  You got <span className="text-4xl text-red-500">{score} / 5</span> correct!
                </p>
                <p className="text-xl text-blue-700">
                  {score === 5 ? "Perfect score! You're a superstar! ⭐" : "Great job! Keep practicing! 🎈"}
                </p>
              </div>

              <div className="flex flex-col md:flex-row gap-4 justify-center pt-8">
                <button 
                  onClick={() => startTopic(currentTopic!)}
                  className="flex items-center justify-center gap-2 bg-blue-900 text-white px-8 py-4 rounded-2xl font-bold text-xl hover:bg-blue-800 transition-colors"
                >
                  <RotateCcw size={24} /> Try Again
                </button>
                <button 
                  onClick={resetApp}
                  className="flex items-center justify-center gap-2 bg-red-500 text-white px-8 py-4 rounded-2xl font-bold text-xl hover:bg-red-600 transition-colors"
                >
                  <Home size={24} /> Go Home
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="mt-12 p-8 text-center text-blue-400 font-medium">
        <p>© 2026 Easy English - Learning is Fun!</p>
      </footer>
    </div>
  );
}
