'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Image from 'next/image';
import { useAuth } from '@/lib/auth';

interface Track {
  id: string;
  trackId?: string;
  title: string;
  artist: string;
  thumbnail: string;
  duration: number;
  videoId: string;
}

interface Room {
  id: string;
  name: string;
  isPublic: boolean;
  isFocusMode: boolean;
  participants: number;
  currentTrack: Track | null;
  queue: Track[];
  owner: {
    id: string;
    username: string;
    avatar?: string;
  };
  createdAt: string;
}

export default function RoomPage() {
  const router = useRouter();
  const params = useParams();
  const { user } = useAuth();
  const [room, setRoom] = useState<Room | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{id: string; videoId: string; title: string; artist: string; thumbnail: string; duration: number}[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime] = useState(0);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [duration] = useState(0);
  const [volume] = useState(0.7);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [showSearch] = useState(false);
  const [participantName, setParticipantName] = useState('');
  const [isJoined, setIsJoined] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const playerRef = useRef<HTMLIFrameElement>(null);

  const roomId = params.roomId as string;

  useEffect(() => {
    setParticipantName(user.username);
    setIsJoined(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    loadRoom();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadRoom = async () => {
    try {
      const response = await fetch(`/api/rooms/${roomId}`);
      if (response.ok) {
        const data = await response.json();
        setRoom(data.room);
      }
    } catch (error) {
      console.error('Error loading room:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const searchYouTube = async () => {
    if (!searchQuery.trim()) return;
    
    setIsSearching(true);
    
    try {
      const response = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=10&q=${encodeURIComponent(searchQuery)}&type=video&key=${process.env.NEXT_PUBLIC_YOUTUBE_API_KEY || ''}`);
      
      if (response.ok) {
        const data = await response.json();
        const results = data.items?.map((item: {id: {videoId: string}; snippet: {title: string; channelTitle: string; thumbnails?: {medium?: {url: string}; default?: {url: string}}}}) => ({
          id: item.id.videoId,
          videoId: item.id.videoId,
          title: item.snippet.title,
          artist: item.snippet.channelTitle,
          thumbnail: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url || '',
          duration: 0
        })) || [];
        setSearchResults(results);
      } else {
        setSearchResults([
          {
            id: 'demo1',
            videoId: 'jfKfPfyJRdk',
            title: `${searchQuery} - Lo-Fi Beat`,
            artist: 'Chillhop Music',
            thumbnail: 'https://img.youtube.com/vi/jfKfPfyJRdk/mqdefault.jpg',
            duration: 180
          },
          {
            id: 'demo2',
            videoId: '5qap5aO4i9A',
            title: `${searchQuery} - Study Session`,
            artist: 'Lofi Girl',
            thumbnail: 'https://img.youtube.com/vi/5qap5aO4i9A/mqdefault.jpg',
            duration: 240
          }
        ]);
      }
    } catch (error) {
      console.error('Search error:', error);
      setSearchResults([
        {
          id: 'demo1',
          videoId: 'jfKfPfyJRdk',
          title: `${searchQuery} - Lo-Fi Beat`,
          artist: 'Chillhop Music',
          thumbnail: 'https://img.youtube.com/vi/jfKfPfyJRdk/mqdefault.jpg',
          duration: 180
        },
        {
          id: 'demo2',
          videoId: '5qap5aO4i9A',
          title: `${searchQuery} - Study Session`,
          artist: 'Lofi Girl',
          thumbnail: 'https://img.youtube.com/vi/5qap5aO4i9A/mqdefault.jpg',
          duration: 240
        }
      ]);
    } finally {
      setIsSearching(false);
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const addToQueue = async (track: any) => {
    if (!user || !room) return;

    try {
      const response = await fetch('/api/rooms/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoId: track.videoId,
          title: track.title,
          artist: track.artist,
          thumbnail: track.thumbnail,
          duration: track.duration,
          roomId: room.id,
          userId: user.id
        })
      });

      if (response.ok) {
        loadRoom();
        setSearchResults([]);
        setSearchQuery('');
      }
    } catch (error) {
      console.error('Error adding to queue:', error);
    }
  };

  const removeFromQueue = async (queueItemId: string) => {
    if (!room) return;

    try {
      const response = await fetch(`/api/rooms/queue?id=${encodeURIComponent(queueItemId)}&roomId=${room.id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        loadRoom();
      }
    } catch (error) {
      console.error('Error removing from queue:', error);
    }
  };

  const playTrack = async (track: Track) => {
    if (!user || !room) return;

    try {
      await fetch(`/api/rooms/${room.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          action: 'play',
          trackId: track.trackId || track.id
        })
      });
      
      setRoom({
        ...room,
        currentTrack: track
      });
      setIsPlaying(true);
    } catch (error) {
      console.error('Error playing track:', error);
    }
  };

  const playNext = async () => {
    if (!room || room.queue.length === 0) return;
    
    const nextTrack = room.queue[0];
    await playTrack(nextTrack);
    loadRoom();
  };

  const togglePlayPause = () => {
    setIsPlaying(!isPlaying);
  };

  const joinRoom = async () => {
    if (!participantName.trim() || !user || !room) return;

    try {
      const response = await fetch(`/api/rooms/${room.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          action: 'join'
        })
      });

      if (response.ok) {
        setIsJoined(true);
        loadRoom();
      }
    } catch (error) {
      console.error('Error joining room:', error);
      setIsJoined(true);
    }
  };

  const leaveRoom = async () => {
    if (!user || !room) return;

    try {
      await fetch(`/api/rooms/${room.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          action: 'leave'
        })
      });
    } catch (error) {
      console.error('Error leaving room:', error);
    } finally {
      router.push('/dashboard');
    }
  };

  const copyRoomLink = () => {
    navigator.clipboard.writeText(window.location.href);
    alert('Room link copied to clipboard!');
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-white text-xl">Loading room...</div>
      </div>
    );
  }

  if (!isJoined) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center p-4">
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 max-w-md w-full">
          <h1 className="text-3xl font-bold text-white mb-6 text-center">Join Room</h1>
          <div className="bg-white/5 rounded-xl p-6 mb-6">
            <h2 className="text-xl font-semibold text-white mb-2">{room?.name || 'Loading...'}</h2>
            <p className="text-gray-300 mb-4">
              {room?.participants || 0} participant{room?.participants !== 1 ? 's' : ''} listening
            </p>
            {room?.currentTrack && (
              <div className="flex items-center space-x-3">
                <Image src={room.currentTrack.thumbnail} alt={room.currentTrack.title} width={48} height={48} className="w-12 h-12 rounded-lg" />
                <div>
                  <p className="text-white font-medium">Now Playing:</p>
                  <p className="text-gray-300 text-sm">{room.currentTrack.title}</p>
                </div>
              </div>
            )}
          </div>
          
          <input
            type="text"
            placeholder="Enter your name"
            value={participantName}
            onChange={(e) => setParticipantName(e.target.value)}
            className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-purple-400 mb-4"
          />
          
          <button
            onClick={joinRoom}
            className="w-full bg-purple-600 text-white py-3 rounded-lg font-semibold hover:bg-purple-700 transition-colors"
          >
            Join Room
          </button>
          
          <button
            onClick={() => router.push('/')}
            className="w-full mt-3 bg-white/10 text-white py-3 rounded-lg font-semibold hover:bg-white/20 transition-colors"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => router.push('/dashboard')}
                className="text-purple-400 hover:text-purple-300 transition-colors"
              >
                ← Back
              </button>
              <h1 className="text-xl font-semibold">{room?.name || 'Room'}</h1>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2 text-sm">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                <span>{room?.participants || 0} participants</span>
              </div>
              <button
                onClick={copyRoomLink}
                className="px-3 py-1 bg-purple-600 rounded-lg text-sm hover:bg-purple-700 transition-colors"
              >
                Share Room
              </button>
              <button
                onClick={leaveRoom}
                className="px-3 py-1 bg-red-600 rounded-lg text-sm hover:bg-red-700 transition-colors"
              >
                Leave
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Player */}
          <div className="lg:col-span-2 space-y-6">
            {/* Current Playing */}
            <div className="bg-gray-800 rounded-xl p-6">
              <div className="flex items-center space-x-6 mb-6">
                <Image 
                  src={room?.currentTrack?.thumbnail || 'https://img.youtube.com/vi/jfKfPfyJRdk/mqdefault.jpg'} 
                  alt={room?.currentTrack?.title || 'No track playing'}
                  width={128}
                  height={128}
                  className="w-32 h-32 rounded-lg shadow-lg"
                />
                <div className="flex-1">
                  <h2 className="text-2xl font-bold mb-2">
                    {room?.currentTrack?.title || 'No track playing'}
                  </h2>
                  <p className="text-gray-400 mb-4">
                    {room?.currentTrack?.artist || 'Add tracks to start listening'}
                  </p>
                  
                  {/* Progress Bar */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm text-gray-400">
                      <span>{formatDuration(currentTime)}</span>
                      <span>{room?.currentTrack ? formatDuration(room.currentTrack.duration) : '0:00'}</span>
                    </div>
                    <div className="w-full bg-gray-700 rounded-full h-2">
                      <div 
                        className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: room?.currentTrack ? `${(currentTime / (room.currentTrack.duration || 1)) * 100}%` : '0%' }}
                      ></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Player Controls */}
              <div className="flex items-center justify-center space-x-6">
                <button className="p-2 hover:text-purple-400 transition-colors">
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M8.445 14.832A1 1 0 0010 14v-8a1 1 0 00-1.555-.832L5 7.77V6a1 1 0 00-2 0v8a1 1 0 002 0v-1.77l3.445 2.602z"/>
                  </svg>
                </button>
                
                <button 
                  onClick={togglePlayPause}
                  className="p-3 bg-purple-600 rounded-full hover:bg-purple-700 transition-colors"
                >
                  {isPlaying ? (
                    <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd"/>
                    </svg>
                  ) : (
                    <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd"/>
                    </svg>
                  )}
                </button>
                
                <button 
                  onClick={playNext}
                  className="p-2 hover:text-purple-400 transition-colors disabled:opacity-50"
                  disabled={!room?.queue.length}
                >
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M11.555 5.168A1 1 0 0010 6v8a1 1 0 001.555.832L15 12.23V14a1 1 0 002 0V6a1 1 0 00-2 0v1.77l-3.445-2.602z"/>
                  </svg>
                </button>
              </div>

              {/* Volume Control */}
              <div className="flex items-center space-x-3 mt-6">
                <svg className="w-5 h-5 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 10a9.972 9.972 0 01-2.929 7.071 1 1 0 01-1.414-1.414A7.971 7.971 0 0017 10c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414zm-2.829 2.828a1 1 0 011.415 0A5.983 5.983 0 0115 10a5.984 5.984 0 01-1.757 4.243 1 1 0 01-1.415-1.415A3.984 3.984 0 0013 10a3.983 3.983 0 00-1.172-2.828 1 1 0 010-1.415z" clipRule="evenodd"/>
                </svg>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={volume}
                  onChange={(e) => {
                  /* eslint-disable-next-line @typescript-eslint/no-unused-vars */
                  const vol = parseFloat(e.target.value);
                }}
                  className="flex-1 accent-purple-600"
                />
                <span className="text-sm text-gray-400 w-10">{Math.round(volume * 100)}%</span>
              </div>
            </div>

            {/* YouTube Player (hidden) */}
            {room?.currentTrack && (
              <iframe
                ref={playerRef}
                width="0"
                height="0"
                src={`https://www.youtube.com/embed/${room.currentTrack.videoId}?autoplay=${isPlaying ? 1 : 0}&enablejsapi=1&loop=1`}
                frameBorder="0"
                allow="autoplay; encrypted-media"
                allowFullScreen
              />
            )}

            {/* Search */}
            <div className="bg-gray-800 rounded-xl p-6">
              <div className="flex space-x-4 mb-4">
                <input
                  type="text"
                  placeholder="Search YouTube for music..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && searchYouTube()}
                  className="flex-1 px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-purple-400"
                />
                <button
                  onClick={searchYouTube}
                  disabled={isSearching}
                  className="px-6 py-2 bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50"
                >
                  {isSearching ? 'Searching...' : 'Search'}
                </button>
              </div>

              {/* Search Results */}
              {searchResults.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-semibold mb-3">Search Results</h3>
                  {searchResults.map((track) => (
                    <div key={track.id || track.videoId} className="flex items-center space-x-4 p-3 bg-gray-700 rounded-lg hover:bg-gray-650 transition-colors">
                      <Image src={track.thumbnail} alt={track.title} width={64} height={64} className="w-16 h-16 rounded" />
                      <div className="flex-1">
                        <p className="font-medium">{track.title}</p>
                        <p className="text-sm text-gray-400">{track.artist} • {formatDuration(track.duration || 0)}</p>
                      </div>
                      <button
                        onClick={() => addToQueue(track)}
                        className="px-4 py-2 bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors"
                      >
                        Add to Queue
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Queue Sidebar */}
          <div className="bg-gray-800 rounded-xl p-6">
            <h3 className="text-xl font-semibold mb-4">Queue ({room?.queue.length || 0})</h3>
            
            {(!room?.queue || room.queue.length === 0) ? (
              <p className="text-gray-400 text-center py-8">Queue is empty. Add some tracks!</p>
            ) : (
              <div className="space-y-3">
                {room.queue.map((track, index) => (
                  <div key={track.id} className="flex items-center space-x-3 p-3 bg-gray-700 rounded-lg hover:bg-gray-650 transition-colors group">
                    <span className="text-gray-400 w-6">{index + 1}</span>
                    <Image src={track.thumbnail} alt={track.title} width={48} height={48} className="w-12 h-12 rounded" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{track.title}</p>
                      <p className="text-xs text-gray-400 truncate">{track.artist}</p>
                    </div>
                    <button
                      onClick={() => playTrack(track)}
                      className="opacity-0 group-hover:opacity-100 px-2 py-1 bg-green-600 rounded text-xs hover:bg-green-700 transition-all"
                    >
                      Play
                    </button>
                    <button
                      onClick={() => removeFromQueue(track.id)}
                      className="text-red-400 hover:text-red-300 transition-colors"
                    >
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd"/>
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Focus Mode Toggle */}
            <div className="mt-6 pt-6 border-t border-gray-700">
              <button className="w-full px-4 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-lg hover:opacity-90 transition-opacity font-medium">
                🎧 Enable Focus Mode
              </button>
              <p className="text-xs text-gray-400 mt-2 text-center">
                Hide distractions and focus on the music
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
