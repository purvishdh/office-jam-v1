import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { deleteRoom, joinRoom, getRoomActivities } from '@/lib/actions';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    await deleteRoom(id, userId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting room:', error);
    return NextResponse.json({ error: 'Failed to delete room' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { userId, action, trackId } = body;

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    if (action === 'join') {
      await joinRoom(id, userId);
      return NextResponse.json({ success: true });
    }

    if (action === 'add-track' && trackId) {
      const track = await prisma.track.findUnique({
        where: { id: trackId }
      });
      if (!track) {
        return NextResponse.json({ error: 'Track not found' }, { status: 404 });
      }

      const lastQueueItem = await prisma.queueItem.findFirst({
        where: { roomId: id },
        orderBy: { position: 'desc' }
      });

      const newPosition = lastQueueItem ? lastQueueItem.position + 1 : 1;

      await prisma.queueItem.create({
        data: {
          trackId,
          roomId: id,
          addedBy: userId,
          position: newPosition
        }
      });

      await prisma.activity.create({
        data: {
          type: 'add_track',
          userId,
          roomId: id,
          message: track.title
        }
      });

      return NextResponse.json({ success: true });
    }

    if (action === 'play' && trackId) {
      await prisma.room.update({
        where: { id },
        data: { currentTrackId: trackId }
      });

      await prisma.activity.create({
        data: {
          type: 'play',
          userId,
          roomId: id
        }
      });

      return NextResponse.json({ success: true });
    }

    if (action === 'leave') {
      await prisma.participant.deleteMany({
        where: {
          userId,
          roomId: id
        }
      });

      await prisma.activity.create({
        data: {
          type: 'leave',
          userId,
          roomId: id
        }
      });

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Error performing room action:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to perform action' }, { status: 500 });
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const activitiesOnly = searchParams.get('activities') === 'true';
    const limit = parseInt(searchParams.get('limit') || '10');

    if (activitiesOnly) {
      const activities = await getRoomActivities(id, limit);
      return NextResponse.json({ activities });
    }

    const room = await prisma.room.findUnique({
      where: { id },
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
        queueItems: {
          include: {
            track: true
          },
          orderBy: {
            position: 'asc'
          }
        },
        _count: {
          select: {
            participants: true
          }
        }
      }
    });

    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const formattedRoom = {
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
      queue: room.queueItems.map(item => ({
        id: item.id,
        trackId: item.track.id,
        title: item.track.title,
        artist: item.track.artist,
        thumbnail: item.track.thumbnail,
        duration: item.track.duration,
        videoId: item.track.videoId,
        position: item.position
      })),
      createdAt: room.createdAt.toISOString(),
      updatedAt: room.updatedAt.toISOString(),
      owner: room.owner
    };

    return NextResponse.json({ room: formattedRoom });
  } catch (error) {
    console.error('Error fetching room:', error);
    return NextResponse.json({ error: 'Failed to fetch room' }, { status: 500 });
  }
}
