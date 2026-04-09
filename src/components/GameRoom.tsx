import React, { useEffect, useState, useRef } from 'react';
import { db, auth } from '../firebase';
import { doc, onSnapshot, updateDoc, collection, setDoc, serverTimestamp, query, orderBy, getDocs, addDoc } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { QRCodeCanvas } from 'qrcode.react';
import { Users, Send, CheckCircle2, Trophy, Sparkles, ArrowRight, LogOut, Image as ImageIcon, Play, Mic, MicOff, Clock } from 'lucide-react';
import { generateArtFeedback, generateArtImage } from '../lib/gemini';
import { cn } from '../lib/utils';
import ReactMarkdown from 'react-markdown';

interface GameRoomProps {
  gameId: string;
  role: 'teacher' | 'student';
  onExit: () => void;
}

export default function GameRoom({ gameId, role, onExit }: GameRoomProps) {
  const [game, setGame] = useState<any>(null);
  const [round, setRound] = useState<any>(null);
  const [players, setPlayers] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [mySubmission, setMySubmission] = useState<string>('');
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [timeLeft, setTimeLeft] = useState(180); // 3 minutes timer
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const unsubGame = onSnapshot(doc(db, 'games', gameId), (doc) => {
      setGame({ id: doc.id, ...doc.data() });
    });

    const unsubPlayers = onSnapshot(collection(db, `games/${gameId}/players`), (snapshot) => {
      setPlayers(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    if (role === 'student' && auth.currentUser) {
      setDoc(doc(db, `games/${gameId}/players`, auth.currentUser.uid), {
        uid: auth.currentUser.uid,
        name: auth.currentUser.displayName || '익명',
        joinedAt: serverTimestamp()
      }, { merge: true });
    }

    return () => {
      unsubGame();
      unsubPlayers();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameId, role]);

  useEffect(() => {
    if (game?.currentRound) {
      const unsubRound = onSnapshot(doc(db, `games/${gameId}/rounds`, `round-${game.currentRound}`), (doc) => {
        setRound({ id: doc.id, ...doc.data() });
      });

      const unsubSubmissions = onSnapshot(collection(db, `games/${gameId}/rounds/round-${game.currentRound}/submissions`), (snapshot) => {
        setSubmissions(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      });

      return () => {
        unsubRound();
        unsubSubmissions();
      };
    }
  }, [game?.currentRound, gameId]);

  // Timer logic
  useEffect(() => {
    if (round?.status === 'describing' && !timerRef.current) {
      setTimeLeft(180);
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            if (timerRef.current) clearInterval(timerRef.current);
            timerRef.current = null;
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (round?.status !== 'describing' && timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, [round?.status]);

  const handleStartGame = async () => {
    await updateDoc(doc(db, 'games', gameId), { status: 'playing' });
  };

  const handleVoiceInput = () => {
    if (!('webkitSpeechRecognition' in window)) {
      alert('이 브라우저는 음성 인식을 지원하지 않습니다.');
      return;
    }

    const recognition = new (window as any).webkitSpeechRecognition();
    recognition.lang = 'ko-KR';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setMySubmission(prev => prev + ' ' + transcript);
    };

    recognition.start();
  };

  const handleOCRInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    try {
      // Use Gemini to perform OCR
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = (reader.result as string).split(',')[1];
        const response = await fetch('/api/ocr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: base64 })
        });
        const data = await response.json();
        if (data.text) {
          setMySubmission(prev => prev + ' ' + data.text);
        }
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error('OCR Error:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSubmitDescription = async () => {
    if (!mySubmission.trim() || !auth.currentUser) return;
    setIsProcessing(true);
    try {
      const submissionId = auth.currentUser.uid;
      let feedback = await generateArtFeedback(mySubmission, round.artworkTitle, round.artworkArtist) || '';

      await setDoc(doc(db, `games/${gameId}/rounds/round-${game.currentRound}/submissions`, submissionId), {
        studentId: auth.currentUser.uid,
        studentName: auth.currentUser.displayName,
        description: mySubmission,
        votes: 0,
        aiFeedback: feedback,
        createdAt: serverTimestamp()
      });
      setHasSubmitted(true);
    } catch (error) {
      console.error('Submit Error:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleVote = async (submissionId: string) => {
    const submissionRef = doc(db, `games/${gameId}/rounds/round-${game.currentRound}/submissions`, submissionId);
    const sub = submissions.find(s => s.id === submissionId);
    await updateDoc(submissionRef, { votes: (sub.votes || 0) + 1 });
  };

  const handleAddToHallOfFame = async () => {
    if (!round.winningDescription) return;
    setIsProcessing(true);
    try {
      await addDoc(collection(db, 'hallOfFame'), {
        artworkTitle: round.artworkTitle,
        artworkArtist: round.artworkArtist,
        artworkUrl: round.artworkUrl,
        studentName: round.winningStudentName,
        description: round.winningDescription,
        generatedImageUrl: round.generatedImageUrl,
        createdAt: serverTimestamp()
      });
      alert('명예의 전당에 등록되었습니다!');
    } catch (error) {
      console.error('Hall of Fame Error:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleNextPhase = async () => {
    if (role !== 'teacher') return;
    
    if (round.status === 'describing') {
      await updateDoc(doc(db, `games/${gameId}/rounds/round-${game.currentRound}`), { status: 'voting' });
    } else if (round.status === 'voting') {
      setIsProcessing(true);
      const sorted = [...submissions].sort((a, b) => (b.votes || 0) - (a.votes || 0));
      const winner = sorted[0];
      const imageUrl = await generateArtImage(winner.description);
      
      await updateDoc(doc(db, `games/${gameId}/rounds/round-${game.currentRound}`), { 
        status: 'result',
        winningDescription: winner.description,
        winningStudentName: winner.studentName,
        generatedImageUrl: imageUrl
      });
      setIsProcessing(false);
    } else if (round.status === 'result') {
      if (game.currentRound < game.totalRounds) {
        await updateDoc(doc(db, 'games', gameId), { currentRound: game.currentRound + 1 });
        setHasSubmitted(false);
        setMySubmission('');
      } else {
        await updateDoc(doc(db, 'games', gameId), { status: 'finished' });
      }
    }
  };

  if (!game) return null;

  if (game.status === 'waiting') {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-12">
        <div className="text-center space-y-4">
          <h2 className="text-5xl font-serif font-bold">갤러리 입장 대기 중</h2>
          <p className="text-xl opacity-60">학생들이 접속하기를 기다리고 있습니다.</p>
        </div>

        <div className="flex flex-col md:flex-row gap-12 items-center">
          <div className="museum-card p-8 flex flex-col items-center space-y-6">
            <div className="bg-white p-4 rounded-2xl shadow-inner">
              <QRCodeCanvas value={`${window.location.origin}?join=${game.joinCode}`} size={200} />
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold opacity-40 uppercase tracking-widest mb-1">접속 코드</p>
              <p className="text-5xl font-mono font-bold text-museum-accent">{game.joinCode}</p>
            </div>
          </div>

          <div className="museum-card p-8 w-80">
            <div className="flex items-center gap-3 mb-6">
              <Users className="text-museum-accent" />
              <h3 className="text-xl font-bold">참여 학생 ({players.length})</h3>
            </div>
            <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
              {players.map(p => (
                <div key={p.id} className="flex items-center gap-3 p-3 bg-black/5 rounded-xl">
                  <div className="w-8 h-8 bg-museum-accent text-white rounded-full flex items-center justify-center text-xs font-bold">
                    {p.name[0]}
                  </div>
                  <span className="font-medium">{p.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {role === 'teacher' && (
          <button onClick={handleStartGame} disabled={players.length === 0} className="btn-primary text-xl px-12 py-4 flex items-center gap-3">
            <Play size={24} /> 수업 시작하기
          </button>
        )}
      </div>
    );
  }

  if (game.status === 'finished') {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center space-y-8">
        <div className="bg-museum-accent/10 p-8 rounded-full">
          <Trophy size={80} className="text-museum-accent" />
        </div>
        <h2 className="text-5xl font-serif font-bold">감상 수업 종료</h2>
        <p className="text-xl opacity-60 max-w-lg">모든 라운드가 종료되었습니다. 작품을 깊이 있게 감상하고 표현한 여러분 모두가 훌륭한 예술가입니다.</p>
        <button onClick={onExit} className="btn-primary">대시보드로 돌아가기</button>
      </div>
    );
  }

  return (
    <div className="space-y-8 py-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
          <div className="bg-museum-accent text-white w-12 h-12 rounded-full flex items-center justify-center font-bold text-xl">{game.currentRound}</div>
          <div>
            <h3 className="text-2xl font-bold">라운드 {game.currentRound} / {game.totalRounds}</h3>
            <div className="flex items-center gap-2 text-sm opacity-60">
              <Clock size={14} />
              <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')} 남음</span>
            </div>
          </div>
        </div>
        
        {role === 'teacher' && (
          <div className="flex gap-4">
            {round?.status === 'result' && (
              <button onClick={handleAddToHallOfFame} disabled={isProcessing} className="btn-secondary flex items-center gap-2">
                <Star size={20} className="text-yellow-500" /> 명예의 전당 등록
              </button>
            )}
            <button onClick={handleNextPhase} disabled={isProcessing || (round?.status === 'describing' && submissions.length === 0)} className="btn-primary flex items-center gap-2">
              {isProcessing ? '처리 중...' : (
                <>
                  {round?.status === 'result' ? '다음 라운드' : round?.status === 'voting' ? 'AI 이미지 생성' : '다음 단계로'}
                  <ArrowRight size={20} />
                </>
              )}
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        <div className="space-y-6">
          <div className="museum-card p-4">
            <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-black/5 relative group">
              <img src={round?.artworkUrl} className="w-full h-full object-contain" alt="Artwork" />
            </div>
            <div className="mt-6 text-center">
              <h4 className="text-2xl font-serif font-bold italic">{round?.artworkTitle}</h4>
              <p className="text-lg opacity-60">{round?.artworkArtist}</p>
            </div>
          </div>

          {round?.status === 'result' && round?.generatedImageUrl && (
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="museum-card p-4 border-museum-accent/30 bg-museum-accent/5">
              <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-black/5">
                <img src={round.generatedImageUrl} className="w-full h-full object-contain" alt="AI Generated" />
              </div>
              <div className="mt-6 text-center">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-museum-accent text-white rounded-full text-xs font-bold mb-2">
                  <Sparkles size={12} /> AI GENERATED
                </div>
                <h4 className="text-xl font-bold">선정된 묘사로 생성된 이미지</h4>
                <p className="text-sm opacity-60 mt-2 italic">"{round.winningDescription}"</p>
                <p className="text-xs font-medium mt-1 text-museum-accent">- {round.winningStudentName} 학생</p>
              </div>
            </motion.div>
          )}
        </div>

        <div className="space-y-6">
          <AnimatePresence mode="wait">
            {round?.status === 'describing' && (
              <motion.div key="describing" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
                <div className="museum-card p-8 space-y-6">
                  <div className="flex justify-between items-center">
                    <h3 className="text-2xl font-bold flex items-center gap-3">
                      <ImageIcon className="text-museum-accent" /> 작품 묘사하기
                    </h3>
                    {role === 'student' && (
                      <div className="flex gap-2">
                        <button onClick={handleVoiceInput} className={cn("p-3 rounded-full transition-all", isListening ? "bg-red-500 text-white animate-pulse" : "bg-black/5 hover:bg-black/10")} title="음성 인식">
                          {isListening ? <MicOff size={20} /> : <Mic size={20} />}
                        </button>
                        <label className="p-3 rounded-full bg-black/5 hover:bg-black/10 transition-all cursor-pointer" title="손글씨 인식 (OCR)">
                          <ImageIcon size={20} />
                          <input type="file" className="hidden" accept="image/*" onChange={handleOCRInput} disabled={isProcessing} />
                        </label>
                      </div>
                    )}
                  </div>
                  
                  {role === 'student' ? (
                    <div className="space-y-4">
                      <textarea value={mySubmission} onChange={(e) => setMySubmission(e.target.value)} disabled={hasSubmitted || isProcessing} placeholder="작품의 색감, 구도, 분위기를 글로 표현해보세요..." className="w-full h-48 p-6 bg-black/5 rounded-2xl focus:outline-none focus:ring-2 ring-museum-accent/20 transition-all resize-none text-lg leading-relaxed" />
                      <button onClick={handleSubmitDescription} disabled={!mySubmission.trim() || hasSubmitted || isProcessing} className="btn-primary w-full flex items-center justify-center gap-2 py-4">
                        {hasSubmitted ? <><CheckCircle2 size={20} /> 제출 완료</> : isProcessing ? '제출 중...' : <><Send size={20} /> 제출하기</>}
                      </button>
                      
                      {hasSubmitted && submissions.find(s => s.studentId === auth.currentUser?.uid)?.aiFeedback && (
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-6 bg-museum-accent/10 rounded-2xl border border-museum-accent/20">
                          <h5 className="font-bold text-museum-accent flex items-center gap-2 mb-2"><Sparkles size={16} /> AI 피드백</h5>
                          <div className="text-sm leading-relaxed prose prose-sm">
                            <ReactMarkdown>{submissions.find(s => s.studentId === auth.currentUser?.uid)?.aiFeedback}</ReactMarkdown>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <span className="font-medium">제출 현황</span>
                        <span className="text-museum-accent font-bold">{submissions.length} / {players.length}</span>
                      </div>
                      <div className="w-full bg-black/5 h-2 rounded-full overflow-hidden">
                        <div className="bg-museum-accent h-full transition-all duration-500" style={{ width: `${(submissions.length / players.length) * 100}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {round?.status === 'voting' && (
              <motion.div key="voting" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
                <div className="museum-card p-8 space-y-6">
                  <h3 className="text-2xl font-bold flex items-center gap-3"><Trophy className="text-museum-accent" /> 최고의 묘사 투표</h3>
                  <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
                    {submissions.map((sub) => (
                      <div key={sub.id} className="p-6 bg-black/5 rounded-2xl hover:bg-black/10 transition-colors cursor-pointer group relative" onClick={() => role === 'student' && handleVote(sub.id)}>
                        <p className="text-lg leading-relaxed mb-4 italic">"{sub.description}"</p>
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-medium opacity-40 uppercase tracking-widest">묘사 #{sub.id.substring(0, 4)}</span>
                          {role === 'teacher' && <span className="bg-museum-accent text-white px-3 py-1 rounded-full text-xs font-bold">{sub.votes || 0} 표</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {round?.status === 'result' && (
              <motion.div key="result" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
                <div className="museum-card p-8 space-y-8">
                  <h3 className="text-2xl font-bold flex items-center gap-3"><Sparkles className="text-museum-accent" /> 감상 결과 비교</h3>
                  <div className="space-y-6">
                    <div className="p-6 bg-museum-accent/5 rounded-2xl border border-museum-accent/10">
                      <h5 className="text-sm font-bold opacity-40 uppercase tracking-widest mb-3">선정된 묘사</h5>
                      <p className="text-xl font-serif italic leading-relaxed">"{round.winningDescription}"</p>
                      <p className="text-right mt-4 font-medium text-museum-accent">- {round.winningStudentName} 학생</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function Star({ size, className }: { size: number, className?: string }) {
  return <Sparkles size={size} className={className} />;
}
