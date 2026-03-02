'use server';

import { prisma } from '@/lib/prisma';

export async function getUserRooms(userId: string) {
  try {
    const rooms = await prisma.room.findMany({
      where: {
        ownerId: userId
      },
      include: {
        owner: {
          select: {
            id: true,
            username: true,
            avatar: true
          }
        },
        currentTrack: true,
        participants: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                avatar: true
              }
            }
          }
        },
        _count: {
          select: {
            participants: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    return rooms.map(room => ({
      id: room.id,
      name: room.name,
      description: room.description,
      isPublic: room.isPublic,
      isFocusMode: room.isFocusMode,
      maxParticipants: room.maxParticipants,
      participants: room._count.participants,
      currentTrack: room.currentTrack ? {
        id: room.currentTrack.id,
        title: room.currentTrack.title,
        artist: room.currentTrack.artist,
        thumbnail: room.currentTrack.thumbnail,
        duration: room.currentTrack.duration,
        videoId: room.currentTrack.videoId
      } : null,
      createdAt: room.createdAt.toISOString(),
      updatedAt: room.updatedAt.toISOString(),
      owner: room.owner
    }));
  } catch (error) {
    console.error('Error fetching user rooms:', error);
    return [];
  }
}

export async function createRoom(userId: string, roomData: {
  name: string;
  description?: string;
  isPublic: boolean;
  isFocusMode?: boolean;
  maxParticipants?: number;
}) {
  try {
    const room = await prisma.room.create({
      data: {
        name: roomData.name,
        description: roomData.description,
        isPublic: roomData.isPublic,
        isFocusMode: roomData.isFocusMode || false,
        maxParticipants: roomData.maxParticipants || 10,
        ownerId: userId
      },
      include: {
        owner: {
          select: {
            id: true,
            username: true,
            avatar: true
          }
        },
        currentTrack: true,
        _count: {
          select: {
            participants: true
          }
        }
      }
    });

    return {
      id: room.id,
      name: room.name,
      description: room.description,
      isPublic: room.isPublic,
      isFocusMode: room.isFocusMode,
      maxParticipants: room.maxParticipants,
      participants: room._count.participants,
      currentTrack: room.currentTrack ? {
        id: room.currentTrack.id,
        title: room.currentTrack.title,
        artist: room.currentTrack.artist,
        thumbnail: room.currentTrack.thumbnail,
        duration: room.currentTrack.duration,
        videoId: room.currentTrack.videoId
      } : null,
      createdAt: room.createdAt.toISOString(),
      updatedAt: room.updatedAt.toISOString(),
      owner: room.owner
    };
  } catch (error) {
    console.error('Error creating room:', error);
    throw new Error('Failed to create room');
  }
}

export async function deleteRoom(roomId: string, userId: string) {
  try {
    const room = await prisma.room.findFirst({
      where: {
        id: roomId,
        ownerId: userId
      }
    });

    if (!room) {
      throw new Error('Room not found or you do not have permission to delete it');
    }

    await prisma.room.delete({
      where: {
        id: roomId
      }
    });

    return { success: true };
  } catch (error) {
    console.error('Error deleting room:', error);
    throw new Error('Failed to delete room');
  }
}

export async function getPublicRooms() {
  try {
    const rooms = await prisma.room.findMany({
      where: {
        isPublic: true
      },
      include: {
        owner: {
          select: {
            id: true,
            username: true,
            avatar: true
          }
        },
        currentTrack: true,
        _count: {
          select: {
            participants: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: 20
    });

    return rooms.map(room => ({
      id: room.id,
      name: room.name,
      description: room.description,
      isPublic: room.isPublic,
      isFocusMode: room.isFocusMode,
      maxParticipants: room.maxParticipants,
      participants: room._count.participants,
      currentTrack: room.currentTrack ? {
        id: room.currentTrack.id,
        title: room.currentTrack.title,
        artist: room.currentTrack.artist,
        thumbnail: room.currentTrack.thumbnail,
        duration: room.currentTrack.duration,
        videoId: room.currentTrack.videoId
      } : null,
      createdAt: room.createdAt.toISOString(),
      updatedAt: room.updatedAt.toISOString(),
      owner: room.owner
    }));
  } catch (error) {
    console.error('Error fetching public rooms:', error);
    return [];
  }
}

export async function joinRoom(roomId: string, userId: string) {
  try {
    const existingParticipant = await prisma.participant.findUnique({
      where: {
        userId_roomId: {
          userId,
          roomId
        }
      }
    });

    if (existingParticipant) {
      throw new Error('You are already in this room');
    }

    const room = await prisma.room.findUnique({
      where: { id: roomId },
      include: {
        _count: {
          select: {
            participants: true
          }
        }
      }
    });

    if (!room) {
      throw new Error('Room not found');
    }

    if (room._count.participants >= room.maxParticipants) {
      throw new Error('Room is full');
    }

    await prisma.participant.create({
      data: {
        userId,
        roomId
      }
    });

    await prisma.activity.create({
      data: {
        type: 'join',
        userId,
        roomId
      }
    });

    return { success: true };
  } catch (error) {
    console.error('Error joining room:', error);
    throw error;
  }
}

export async function getRoomActivities(roomId: string, limit: number = 10) {
  try {
    const activities = await prisma.activity.findMany({
      where: {
        roomId
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatar: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: limit
    });

    return activities.map(activity => ({
      id: activity.id,
      type: activity.type,
      message: activity.message,
      metadata: activity.metadata,
      createdAt: activity.createdAt.toISOString(),
      user: activity.user
    }));
  } catch (error) {
    console.error('Error fetching room activities:', error);
    return [];
  }
}
