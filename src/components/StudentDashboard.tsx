import React, { useState } from 'react';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { signInAnonymously, updateProfile } from 'firebase/auth';
import { motion } from 'motion/react';
import { LogIn, User } from 'lucide-react';

interface StudentDashboardProps {
  onJoinGame: (gameId: string) => void;
  onSetName: (name: string) => void;
  isLoggedIn: boolean;
}

export default function StudentDashboard({ onJoinGame, onSetName, isLoggedIn }: StudentDashboardProps) {
  const [name, setName] = useState('');
  const [joinCode, setJoinCode] = useState('111111');
  const [error, setError] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !joinCode) return;
    setIsJoining(true);
    setError('');

    try {
      // 1. Authenticate student anonymously first to satisfy Firestore rules
      if (!auth.currentUser) {
        const authResult = await signInAnonymously(auth);
        await updateProfile(authResult.user, { displayName: name });
      }

      // 2. Find game by join code
      const gamesRef = collection(db, 'games');
      const q = query(gamesRef, where('joinCode', '==', joinCode.toUpperCase()), where('status', '==', 'waiting'), limit(1));
      
      let querySnapshot;
      try {
        querySnapshot = await getDocs(q);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'games');
        return;
      }

      if (querySnapshot.empty) {
        setError('유효하지 않은 코드이거나 이미 시작된 게임입니다.');
        setIsJoining(false);
        return;
      }

      const gameDoc = querySnapshot.docs[0];
      
      // 3. Set user name and login
      onSetName(name);

      // 4. Add player to game
      onJoinGame(gameDoc.id);
    } catch (err: any) {
      console.error('Join Error:', err);
      if (err.code === 'auth/operation-not-allowed') {
        setError('Firebase 콘솔에서 "익명 인증(Anonymous)"이 활성화되지 않았습니다. Authentication > Sign-in method에서 익명 사용 설정을 켜주세요.');
      } else {
        setError('입장 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
      }
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-20">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="museum-card p-10 space-y-8"
      >
        <div className="text-center">
          <div className="bg-museum-accent/10 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <User className="text-museum-accent" size={32} />
          </div>
          <h2 className="text-3xl font-bold">학생 입장</h2>
          <p className="text-black/60 mt-2">이름과 접속 코드를 입력하세요.</p>
        </div>

        <form onSubmit={handleJoin} className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-semibold opacity-60">이름</label>
            <input 
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 홍길동"
              className="w-full p-4 bg-black/5 rounded-2xl focus:outline-none focus:ring-2 ring-museum-accent/20 transition-all"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold opacity-60">접속 코드</label>
            <input 
              type="text" 
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="6자리 코드"
              className="w-full p-4 bg-black/5 rounded-2xl focus:outline-none focus:ring-2 ring-museum-accent/20 transition-all font-mono text-xl tracking-widest"
              maxLength={6}
              required
            />
          </div>

          {error && (
            <p className="text-red-500 text-sm font-medium text-center">{error}</p>
          )}

          <button 
            type="submit"
            disabled={isJoining}
            className="btn-primary w-full flex items-center justify-center gap-2 text-lg py-4"
          >
            {isJoining ? '입장 중...' : (
              <>
                <LogIn size={20} />
                입장하기
              </>
            )}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
