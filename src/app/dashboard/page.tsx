'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, useAuthStore } from '@/lib/auth';

interface Room {
  id: string;
  name: string;
  description?: string;
  participants: number;
  isPublic: boolean;
  isFocusMode: boolean;
  maxParticipants: number;
  currentTrack: {
    id: string;
    title: string;
    artist?: string;
    thumbnail?: string;
    duration?: number;
    videoId: string;
  } | null;
  createdAt: string;
  updatedAt: string;
  owner: {
    id: string;
    username: string;
    avatar?: string;
  };
}

interface Activity {
  id: string;
  type: string;
  message?: string;
  metadata?: string;
  createdAt: string;
  user: {
    id: string;
    username: string;
    avatar?: string;
  };
}

export default function Dashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const [roomName, setRoomName] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [userRooms, setUserRooms] = useState<Room[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const fetchData = useCallback(async () => {
    const currentUser = useAuthStore.getState().user;
    if (!currentUser?.id) return;
    
    try {
      const [roomsResponse, activitiesResponse] = await Promise.all([
        fetch(`/api/rooms?userId=${currentUser.id}`),
        fetch('/api/rooms/activities')
      ]);

      if (roomsResponse.ok) {
        const roomsData = await roomsResponse.json();
        setUserRooms(roomsData.rooms || []);
      }

      if (activitiesResponse.ok) {
        const activitiesData = await activitiesResponse.json();
        setActivities(activitiesData.activities || []);
      }
    } catch {
      console.error('Error fetching data');
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const createRoom = async () => {
    if (!roomName.trim() || !user) return;
    
    setIsCreating(true);
    
    try {
      const response = await fetch('/api/rooms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          name: roomName,
          isPublic,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setUserRooms([data.room, ...userRooms]);
        setRoomName('');
        router.push(`/room/${data.room.id}`);
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to create room');
      }
    } catch (error) {
      console.error('Error creating room:', error);
      alert('Failed to create room');
    } finally {
      setIsCreating(false);
    }
  };

  const joinRoom = (roomId: string) => {
    router.push(`/room/${roomId}`);
  };

  const deleteRoom = async (roomId: string) => {
    if (!user) return;
    
    try {
      const response = await fetch(`/api/rooms/${roomId}?userId=${user.id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setUserRooms(userRooms.filter(room => room.id !== roomId));
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to delete room');
      }
    } catch (error) {
      console.error('Error deleting room:', error);
      alert('Failed to delete room');
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-900 text-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mx-auto mb-4"></div>
          <p>Loading dashboard...</p>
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
                onClick={() => router.push('/')}
                className="text-purple-400 hover:text-purple-300 transition-colors"
              >
                ← Back to Home
              </button>
              <h1 className="text-2xl font-bold">Your Rooms</h1>
            </div>
            
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-300">JukeboxDuo</span>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Create Room Section */}
        <div className="bg-gray-800 rounded-xl p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Create New Room</h2>
          <div className="space-y-4">
            <input
              type="text"
              placeholder="Room name..."
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-purple-400"
            />
            
            <div className="flex items-center space-x-4">
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="w-4 h-4 text-purple-600 bg-gray-700 border-gray-600 rounded focus:ring-purple-500"
                />
                <span>Public room (anyone can join)</span>
              </label>
            </div>
            
            <button
              onClick={createRoom}
              disabled={!roomName.trim() || isCreating}
              className="w-full py-3 bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              {isCreating ? 'Creating...' : 'Create Room'}
            </button>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <button className="bg-gradient-to-r from-purple-600 to-blue-600 p-6 rounded-xl hover:opacity-90 transition-opacity">
            <h3 className="text-lg font-semibold mb-2">🎵 Quick Start</h3>
            <p className="text-sm opacity-90">Create a room and start listening instantly</p>
          </button>
          
          <button className="bg-gradient-to-r from-green-600 to-teal-600 p-6 rounded-xl hover:opacity-90 transition-opacity">
            <h3 className="text-lg font-semibold mb-2">🎧 Focus Mode</h3>
            <p className="text-sm opacity-90">Solo room for deep work and studying</p>
          </button>
          
          <button className="bg-gradient-to-r from-orange-600 to-red-600 p-6 rounded-xl hover:opacity-90 transition-opacity">
            <h3 className="text-lg font-semibold mb-2">🔥 Join Random</h3>
            <p className="text-sm opacity-90">Discover and join public rooms</p>
          </button>
        </div>

        {/* Your Rooms */}
        <div>
          <h2 className="text-xl font-semibold mb-4">Your Rooms</h2>
          
          {userRooms.length === 0 ? (
            <div className="bg-gray-800 rounded-xl p-12 text-center">
              <div className="text-6xl mb-4">🎵</div>
              <h3 className="text-xl font-medium mb-2">No rooms yet</h3>
              <p className="text-gray-400 mb-6">Create your first room to start listening with friends</p>
              <button
                onClick={() => {
                  const input = document.querySelector('input[placeholder="Room name..."]') as HTMLInputElement;
                  input?.focus();
                }}
                className="px-6 py-3 bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors"
              >
                Create Your First Room
              </button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {userRooms.map((room) => (
                <div key={room.id} className="bg-gray-800 rounded-xl p-6 hover:bg-gray-750 transition-colors">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-semibold">{room.name}</h3>
                      <div className="flex items-center space-x-2 text-sm text-gray-400 mt-1">
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          room.isPublic 
                            ? 'bg-green-900 text-green-300' 
                            : 'bg-gray-700 text-gray-300'
                        }`}>
                          {room.isPublic ? 'Public' : 'Private'}
                        </span>
                        <span>• {room.participants} listeners</span>
                      </div>
                    </div>
                    <button
                      onClick={() => deleteRoom(room.id)}
                      className="text-gray-400 hover:text-red-400 transition-colors"
                    >
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd"/>
                      </svg>
                    </button>
                  </div>
                  
                  {room.currentTrack ? (
                    <div className="mb-4">
                      <p className="text-sm text-gray-400">Now Playing:</p>
                      <p className="font-medium text-sm">{room.currentTrack.title}</p>
                      {room.currentTrack.artist && (
                        <p className="text-xs text-gray-500">{room.currentTrack.artist}</p>
                      )}
                    </div>
                  ) : (
                    <div className="mb-4">
                      <p className="text-sm text-gray-400">No music playing</p>
                    </div>
                  )}
                  
                  <div className="flex space-x-2">
                    <button
                      onClick={() => joinRoom(room.id)}
                      className="flex-1 py-2 bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors text-sm font-medium"
                    >
                      Join Room
                    </button>
                    <button
                      onClick={() => navigator.clipboard.writeText(`${window.location.origin}/room/${room.id}`)}
                      className="px-3 py-2 bg-gray-700 rounded-lg hover:bg-gray-600 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M8 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z"/>
                        <path d="M6 3a2 2 0 00-2 2v11a2 2 0 002 2h8a2 2 0 002-2V5a2 2 0 00-2-2 3 3 0 01-3 3H9a3 3 0 01-3-3z"/>
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="mt-12">
          <h2 className="text-xl font-semibold mb-4">Recent Activity</h2>
          <div className="bg-gray-800 rounded-xl p-6">
            {activities.length === 0 ? (
              <p className="text-gray-400 text-center py-4">No recent activity</p>
            ) : (
              <div className="space-y-4">
                {activities.map((activity) => (
                  <div key={activity.id} className="flex items-center space-x-4">
                    <div className={`w-2 h-2 rounded-full ${
                      activity.type === 'join' ? 'bg-green-400' :
                      activity.type === 'add_track' ? 'bg-blue-400' :
                      activity.type === 'create' ? 'bg-purple-400' :
                      'bg-gray-400'
                    }`}></div>
                    <p className="text-sm">
                      <span className="font-medium">{activity.user.username}</span>
                      {activity.type === 'join' && ' joined '}
                      {activity.type === 'add_track' && ' added '}
                      {activity.type === 'create' && ' created '}
                      {activity.message && <span className="font-medium">{activity.message}</span>}
                    </p>
                    <span className="text-xs text-gray-400">
                      {new Date(activity.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
