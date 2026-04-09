import React, { useState } from 'react';
import { db, auth } from '../firebase';
import { collection, addDoc, serverTimestamp, setDoc, doc } from 'firebase/firestore';
import { motion } from 'motion/react';
import { Plus, Play, Layers, Image as ImageIcon } from 'lucide-react';
import { SAMPLE_ARTWORKS } from '../constants';
import { generateJoinCode, cn } from '../lib/utils';

interface TeacherDashboardProps {
  onStartGame: (gameId: string) => void;
}

export default function TeacherDashboard({ onStartGame }: TeacherDashboardProps) {
  const [rounds, setRounds] = useState(3);
  const [selectedArtworks, setSelectedArtworks] = useState<string[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      if (data.url) {
        // Add custom artwork to the list (simulated)
        const newArtwork = {
          id: `custom-${Date.now()}`,
          title: '업로드된 작품',
          artist: '교사 업로드',
          url: data.url
        };
        SAMPLE_ARTWORKS.push(newArtwork);
        setSelectedArtworks([...selectedArtworks, newArtwork.id]);
      }
    } catch (error) {
      console.error('Upload Error:', error);
    } finally {
      setUploading(false);
    }
  };
  const toggleArtwork = (id: string) => {
    if (selectedArtworks.includes(id)) {
      setSelectedArtworks(selectedArtworks.filter(a => a !== id));
    } else {
      if (selectedArtworks.length < rounds) {
        setSelectedArtworks([...selectedArtworks, id]);
      }
    }
  };

  const handleCreateGame = async () => {
    if (selectedArtworks.length === 0) return;
    setIsCreating(true);
    
    try {
      const joinCode = generateJoinCode();
      const gameRef = await addDoc(collection(db, 'games'), {
        teacherId: auth.currentUser?.uid,
        teacherName: auth.currentUser?.displayName,
        status: 'waiting',
        currentRound: 1,
        totalRounds: selectedArtworks.length,
        joinCode,
        createdAt: serverTimestamp()
      });

      // Create rounds
      for (let i = 0; i < selectedArtworks.length; i++) {
        const artwork = SAMPLE_ARTWORKS.find(a => a.id === selectedArtworks[i]);
        if (artwork) {
          await setDoc(doc(db, `games/${gameRef.id}/rounds`, `round-${i + 1}`), {
            roundNumber: i + 1,
            artworkUrl: artwork.url,
            artworkTitle: artwork.title,
            artworkArtist: artwork.artist,
            status: 'describing',
            startTime: serverTimestamp()
          });
        }
      }

      onStartGame(gameRef.id);
    } catch (error) {
      console.error('Create Game Error:', error);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-12 py-10"
    >
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-4xl font-bold mb-2">교사 대시보드</h2>
          <p className="text-black/60 text-lg">새로운 감상 수업을 설계하세요.</p>
        </div>
        <button 
          onClick={handleCreateGame}
          disabled={selectedArtworks.length === 0 || isCreating}
          className="btn-primary flex items-center gap-2"
        >
          {isCreating ? '생성 중...' : (
            <>
              <Play size={20} />
              게임 시작하기
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        {/* Settings */}
        <div className="lg:col-span-1 space-y-8">
          <div className="museum-card p-8">
            <div className="flex items-center gap-3 mb-6">
              <Layers className="text-museum-accent" />
              <h3 className="text-xl font-bold">라운드 설정</h3>
            </div>
            <div className="space-y-4">
              <label className="block text-sm font-medium opacity-60">총 라운드 수 ({rounds})</label>
              <input 
                type="range" 
                min="1" 
                max="5" 
                value={rounds} 
                onChange={(e) => {
                  const val = parseInt(e.target.value);
                  setRounds(val);
                  if (selectedArtworks.length > val) {
                    setSelectedArtworks(selectedArtworks.slice(0, val));
                  }
                }}
                className="w-full accent-museum-accent"
              />
              <p className="text-xs text-black/40 italic">
                * 각 라운드마다 하나의 작품을 감상합니다.
              </p>
            </div>
          </div>

          <div className="museum-card p-8">
            <div className="flex items-center gap-3 mb-6">
              <Plus className="text-museum-accent" />
              <h3 className="text-xl font-bold">작품 직접 업로드</h3>
            </div>
            <div className="space-y-4">
              <label className="btn-secondary w-full flex items-center justify-center gap-2 cursor-pointer">
                <ImageIcon size={20} />
                {uploading ? '업로드 중...' : '이미지 선택'}
                <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} disabled={uploading} />
              </label>
              <p className="text-xs text-black/40 italic">
                * 직접 업로드한 작품으로 감상 수업을 진행할 수 있습니다.
              </p>
            </div>
          </div>

          <div className="museum-card p-8">
            <div className="flex items-center gap-3 mb-6">
              <ImageIcon className="text-museum-accent" />
              <h3 className="text-xl font-bold">선택된 작품 ({selectedArtworks.length}/{rounds})</h3>
            </div>
            <div className="space-y-3">
              {selectedArtworks.length === 0 ? (
                <p className="text-sm text-black/40 italic">작품을 선택해주세요.</p>
              ) : (
                selectedArtworks.map(id => {
                  const artwork = SAMPLE_ARTWORKS.find(a => a.id === id);
                  return (
                    <div key={id} className="flex items-center gap-3 p-2 bg-black/5 rounded-lg">
                      <img src={artwork?.url} className="w-10 h-10 object-cover rounded" />
                      <span className="text-sm font-medium truncate">{artwork?.title}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Artwork Selection */}
        <div className="lg:col-span-2">
          <h3 className="text-2xl font-bold mb-6">작품 라이브러리</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {SAMPLE_ARTWORKS.map(artwork => (
              <div 
                key={artwork.id}
                onClick={() => toggleArtwork(artwork.id)}
                className={cn(
                  "museum-card cursor-pointer group relative",
                  selectedArtworks.includes(artwork.id) && "ring-2 ring-museum-accent"
                )}
              >
                <div className="aspect-video overflow-hidden">
                  <img 
                    src={artwork.url} 
                    alt={artwork.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                </div>
                <div className="p-4">
                  <h4 className="font-bold truncate">{artwork.title}</h4>
                  <p className="text-sm opacity-60 truncate">{artwork.artist}</p>
                </div>
                {selectedArtworks.includes(artwork.id) && (
                  <div className="absolute top-4 right-4 bg-museum-accent text-white p-1 rounded-full">
                    <Plus size={16} className="rotate-45" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
