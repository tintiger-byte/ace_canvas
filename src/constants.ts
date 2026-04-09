export interface Artwork {
  id: string;
  title: string;
  artist: string;
  url: string;
}

export const SAMPLE_ARTWORKS: Artwork[] = [
  {
    id: '1',
    title: '별이 빛나는 밤 (The Starry Night)',
    artist: '빈센트 반 고흐 (Vincent van Gogh)',
    url: 'https://images.unsplash.com/photo-1541185933-ef5d8ed016c2?auto=format&fit=crop&q=80&w=1000'
  },
  {
    id: '2',
    title: '진주 귀걸이를 한 소녀 (Girl with a Pearl Earring)',
    artist: '요하네스 페르메이르 (Johannes Vermeer)',
    url: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&q=80&w=1000'
  },
  {
    id: '3',
    title: '기억의 지속 (The Persistence of Memory)',
    artist: '살바도르 달리 (Salvador Dalí)',
    url: 'https://images.unsplash.com/photo-1576016770956-debb63d92058?auto=format&fit=crop&q=80&w=1000'
  },
  {
    id: '4',
    title: '수련 (Water Lilies)',
    artist: '클로드 모네 (Claude Monet)',
    url: 'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?auto=format&fit=crop&q=80&w=1000'
  },
  {
    id: '5',
    title: '절규 (The Scream)',
    artist: '에드바르트 뭉크 (Edvard Munch)',
    url: 'https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?auto=format&fit=crop&q=80&w=1000'
  }
];
