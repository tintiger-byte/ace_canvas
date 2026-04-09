import React, { useEffect, useState } from 'react';
import { auth, db } from './firebase';
import { onAuthStateChanged, signInAnonymously, GoogleAuthProvider, signInWithPopup, User, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { Palette, Users, Play, LogIn, LogOut, Trophy, Sparkles, Image as ImageIcon, Settings, UserPlus } from 'lucide-react';
import { cn } from './lib/utils';
import TeacherDashboard from './components/TeacherDashboard';
import StudentDashboard from './components/StudentDashboard';
import GameRoom from './components/GameRoom';
import HallOfFame from './components/HallOfFame';

type View = 'landing' | 'teacher-dashboard' | 'student-dashboard' | 'game-room' | 'hall-of-fame' | 'signup' | 'login' | 'settings';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [view, setView] = useState<View>('landing');
  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const [role, setRole] = useState<'teacher' | 'student' | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          setRole(userDoc.data().role);
        }
      }
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const handleTeacherSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const result = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(result.user, { displayName });
      await setDoc(doc(db, 'users', result.user.uid), {
        uid: result.user.uid,
        email,
        displayName,
        role: 'teacher',
        updatedAt: serverTimestamp()
      });
      setRole('teacher');
      setView('teacher-dashboard');
    } catch (err: any) {
      if (err.code === 'auth/operation-not-allowed') {
        setError('Firebase 콘솔에서 이메일/비밀번호 인증이 활성화되지 않았습니다. Firebase 콘솔 > Authentication > Sign-in method에서 이메일/비밀번호를 "사용 설정"으로 변경해 주세요.');
      } else {
        setError(err.message);
      }
    }
  };

  const handleTeacherLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await signInWithEmailAndPassword(auth, email, password);
      setRole('teacher');
      setView('teacher-dashboard');
    } catch (err: any) {
      if (err.code === 'auth/operation-not-allowed') {
        setError('Firebase 콘솔에서 이메일/비밀번호 인증이 활성화되지 않았습니다. Firebase 콘솔 > Authentication > Sign-in method에서 이메일/비밀번호를 "사용 설정"으로 변경해 주세요.');
      } else {
        setError(err.message);
      }
    }
  };

  const handleStudentJoin = async (name: string) => {
    try {
      const result = await signInAnonymously(auth);
      const user = result.user;
      await updateProfile(user, { displayName: name });
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        displayName: name,
        role: 'student',
        updatedAt: serverTimestamp()
      }, { merge: true });
      setRole('student');
      setView('student-dashboard');
    } catch (error) {
      console.error('Student Join Error:', error);
    }
  };

  const handleLogout = async () => {
    await auth.signOut();
    setRole(null);
    setView('landing');
    setActiveGameId(null);
  };

  if (!isAuthReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-museum-bg">
        <motion.div 
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="text-museum-accent"
        >
          <Palette size={48} />
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-museum-bg text-museum-ink selection:bg-museum-accent/20">
      {/* Navigation */}
      <nav className="p-6 flex justify-between items-center max-w-7xl mx-auto">
        <div 
          className="flex items-center gap-2 cursor-pointer" 
          onClick={() => setView('landing')}
        >
          <div className="bg-museum-accent text-white p-2 rounded-xl">
            <Palette size={24} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">ACE CANVAS</h1>
        </div>
        
        <div className="flex items-center gap-4">
          {user ? (
            <>
              <span className="text-sm font-medium opacity-60">
                {user.displayName || '익명 사용자'} ({role === 'teacher' ? '교사' : '학생'})
              </span>
              <button 
                onClick={handleLogout}
                className="p-2 hover:bg-black/5 rounded-full transition-colors"
                title="로그아웃"
              >
                <LogOut size={20} />
              </button>
            </>
          ) : (
            <div className="flex gap-4">
              <button 
                onClick={() => setView('hall-of-fame')}
                className="text-sm font-medium opacity-60 hover:opacity-100 transition-opacity"
              >
                명예의 전당
              </button>
              <button 
                onClick={() => setView('login')}
                className="text-sm font-medium opacity-60 hover:opacity-100 transition-opacity"
              >
                로그인
              </button>
              <button 
                onClick={() => setView('signup')}
                className="text-sm font-medium text-museum-accent hover:opacity-80 transition-opacity"
              >
                회원 가입
              </button>
            </div>
          )}
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 pb-20">
        <AnimatePresence mode="wait">
          {view === 'landing' && (
            <motion.div
              key="landing"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center justify-center py-20 text-center"
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-museum-accent/10 text-museum-accent rounded-full text-sm font-semibold mb-8">
                <Sparkles size={16} />
                <span>AI 기반 미술 감상 교육 플랫폼</span>
              </div>
              
              <h2 className="text-6xl md:text-8xl font-serif font-bold mb-8 leading-tight">
                작품을 감상하고,<br />
                <span className="italic text-museum-accent">당신의 언어로</span> 그리세요.
              </h2>
              
              <p className="text-xl text-black/60 max-w-2xl mb-12 leading-relaxed">
                ACE CANVAS는 교사와 학생이 함께하는 실시간 미술 감상 게임입니다. 
                작품을 깊이 있게 묘사하고, AI가 생성한 이미지와 비교하며 감상의 즐거움을 발견하세요.
              </p>

              <div className="flex flex-col sm:flex-row gap-6">
                <button 
                  onClick={() => {
                    setRole('teacher');
                    setView('login');
                  }}
                  className="btn-primary flex items-center gap-3 text-lg bg-blue-600 hover:bg-blue-700"
                >
                  <Play size={20} />
                  교사로 시작하기
                </button>
                <button 
                  onClick={() => {
                    setRole('student');
                    setView('login');
                  }}
                  className="btn-primary flex items-center gap-3 text-lg bg-green-600 hover:bg-green-700"
                >
                  <Users size={20} />
                  학생으로 참여하기
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-6 mt-4">
                <button 
                  onClick={() => setView('signup')}
                  className="btn-secondary flex items-center gap-3 text-lg"
                >
                  <UserPlus size={20} />
                  교사 회원가입
                </button>
                <button 
                  onClick={() => setView('hall-of-fame')}
                  className="btn-secondary flex items-center gap-3 text-lg"
                >
                  <Trophy size={20} />
                  명예의 전당
                </button>
              </div>

              {/* Feature Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-32 w-full">
                <FeatureCard 
                  icon={<ImageIcon className="text-museum-accent" />}
                  title="심층 감상"
                  description="제시된 작품을 관찰하고 자신만의 언어로 구체적으로 묘사합니다."
                />
                <FeatureCard 
                  icon={<Trophy className="text-museum-accent" />}
                  title="투표와 선정"
                  description="가장 잘 묘사된 글을 선정하여 AI 이미지 생성의 토대로 삼습니다."
                />
                <FeatureCard 
                  icon={<Sparkles className="text-museum-accent" />}
                  title="AI 피드백"
                  description="AI가 제공하는 맞춤형 피드백으로 감상의 깊이를 더해갑니다."
                />
              </div>
            </motion.div>
          )}

          {view === 'signup' && (
            <motion.div key="signup" className="max-w-md mx-auto py-20">
              <div className="museum-card p-10 space-y-8">
                <div className="text-center">
                  <UserPlus className="text-museum-accent mx-auto mb-4" size={48} />
                  <h2 className="text-3xl font-bold">교사 회원 가입</h2>
                </div>
                <form onSubmit={handleTeacherSignup} className="space-y-6">
                  <input type="text" placeholder="이름" value={displayName} onChange={e => setDisplayName(e.target.value)} className="w-full p-4 bg-black/5 rounded-2xl" required />
                  <input type="email" placeholder="이메일" value={email} onChange={e => setEmail(e.target.value)} className="w-full p-4 bg-black/5 rounded-2xl" required />
                  <input type="password" placeholder="비밀번호" value={password} onChange={e => setPassword(e.target.value)} className="w-full p-4 bg-black/5 rounded-2xl" required />
                  {error && <p className="text-red-500 text-sm">{error}</p>}
                  <button type="submit" className="btn-primary w-full py-4">가입하기</button>
                </form>
              </div>
            </motion.div>
          )}

          {view === 'login' && (
            <motion.div key="login" className="max-w-md mx-auto py-20">
              <div className="museum-card p-10 space-y-8">
                <div className="text-center">
                  <LogIn className="text-museum-accent mx-auto mb-4" size={48} />
                  <h2 className="text-3xl font-bold">로그인</h2>
                </div>
                <div className="flex gap-4 mb-8">
                  <button onClick={() => setRole('teacher')} className={cn("flex-1 py-2 rounded-full text-sm font-bold", role === 'teacher' ? "bg-museum-accent text-white" : "bg-black/5")}>교사</button>
                  <button onClick={() => setRole('student')} className={cn("flex-1 py-2 rounded-full text-sm font-bold", role === 'student' ? "bg-museum-accent text-white" : "bg-black/5")}>학생</button>
                </div>
                {role === 'teacher' ? (
                  <form onSubmit={handleTeacherLogin} className="space-y-6">
                    <input type="email" placeholder="이메일" value={email} onChange={e => setEmail(e.target.value)} className="w-full p-4 bg-black/5 rounded-2xl" required />
                    <input type="password" placeholder="비밀번호" value={password} onChange={e => setPassword(e.target.value)} className="w-full p-4 bg-black/5 rounded-2xl" required />
                    {error && <p className="text-red-500 text-sm">{error}</p>}
                    <button type="submit" className="btn-primary w-full py-4">로그인</button>
                  </form>
                ) : (
                  <StudentDashboard onJoinGame={(id) => { setActiveGameId(id); setView('game-room'); }} onSetName={handleStudentJoin} isLoggedIn={!!user} />
                )}
              </div>
            </motion.div>
          )}

          {view === 'hall-of-fame' && <HallOfFame />}

          {view === 'teacher-dashboard' && (
            <TeacherDashboard 
              onStartGame={(gameId) => {
                setActiveGameId(gameId);
                setView('game-room');
              }} 
            />
          )}

          {view === 'student-dashboard' && (
            <StudentDashboard 
              onJoinGame={(gameId) => {
                setActiveGameId(gameId);
                setView('game-room');
              }}
              onSetName={handleStudentJoin}
              isLoggedIn={!!user}
            />
          )}

          {view === 'game-room' && activeGameId && (
            <GameRoom 
              gameId={activeGameId} 
              role={role || 'student'} 
              onExit={() => setView(role === 'teacher' ? 'teacher-dashboard' : 'student-dashboard')}
            />
          )}
          
          {view === 'settings' && (
            <div className="py-20 text-center">
              <h2 className="text-3xl font-bold mb-8">게임 설정</h2>
              <p className="opacity-60">설정 기능은 준비 중입니다.</p>
              <button onClick={() => setView('landing')} className="btn-secondary mt-8">돌아가기</button>
            </div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <div className="museum-card p-8 text-left">
      <div className="mb-4">{icon}</div>
      <h3 className="text-xl font-bold mb-3">{title}</h3>
      <p className="text-black/60 leading-relaxed">{description}</p>
    </div>
  );
}
