import React, { useEffect, useState } from 'react';
import { db } from '../firebase';
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { motion } from 'motion/react';
import { Trophy, Star, User, Image as ImageIcon } from 'lucide-react';

export default function HallOfFame() {
  const [entries, setEntries] = useState<any[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'hallOfFame'), orderBy('createdAt', 'desc'), limit(20));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setEntries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsubscribe();
  }, []);

  return (
    <div className="space-y-12 py-10">
      <div className="text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-yellow-500/10 text-yellow-600 rounded-full text-sm font-bold">
          <Trophy size={16} />
          <span>명예의 전당</span>
        </div>
        <h2 className="text-5xl font-serif font-bold">우수 감상작 목록</h2>
        <p className="text-xl opacity-60 max-w-2xl mx-auto">
          작품을 가장 깊이 있게 관찰하고 아름답게 표현한 학생들의 작품입니다.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {entries.map((entry) => (
          <motion.div
            key={entry.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="museum-card group"
          >
            <div className="aspect-[4/3] overflow-hidden relative">
              <img 
                src={entry.generatedImageUrl || entry.artworkUrl} 
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                alt="Excellent Work"
              />
              <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm p-2 rounded-full shadow-sm">
                <Star className="text-yellow-500 fill-yellow-500" size={16} />
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold opacity-40 uppercase tracking-widest">
                <ImageIcon size={12} />
                <span>{entry.artworkTitle}</span>
              </div>
              <p className="text-lg font-serif italic leading-relaxed">
                "{entry.description}"
              </p>
              <div className="flex items-center gap-2 pt-4 border-t border-black/5">
                <div className="w-8 h-8 bg-museum-accent text-white rounded-full flex items-center justify-center text-xs font-bold">
                  {entry.studentName?.[0]}
                </div>
                <span className="font-medium">{entry.studentName} 학생</span>
              </div>
            </div>
          </motion.div>
        ))}
        {entries.length === 0 && (
          <div className="col-span-full py-20 text-center opacity-40 italic">
            아직 등록된 우수작이 없습니다.
          </div>
        )}
      </div>
    </div>
  );
}
