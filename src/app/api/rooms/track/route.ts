import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { videoId, title, artist, thumbnail, duration, roomId, userId } = body;

    if (!videoId || !title) {
      return NextResponse.json({ error: 'Video ID and title are required' }, { status: 400 });
    }

    let track = await prisma.track.findUnique({
      where: { videoId }
    });

    if (!track) {
      track = await prisma.track.create({
        data: {
          videoId,
          title,
          artist: artist || 'Unknown',
          thumbnail: thumbnail || '',
          duration: duration || 0
        }
      });
    }

    if (roomId && userId) {
      const lastQueueItem = await prisma.queueItem.findFirst({
        where: { roomId },
        orderBy: { position: 'desc' }
      });

      const newPosition = lastQueueItem ? lastQueueItem.position + 1 : 1;

      await prisma.queueItem.create({
        data: {
          trackId: track.id,
          roomId,
          addedBy: userId,
          position: newPosition
        }
      });

      await prisma.activity.create({
        data: {
          type: 'add_track',
          userId,
          roomId,
          message: track.title
        }
      });

      return NextResponse.json({ track, success: true }, { status: 201 });
    }

    return NextResponse.json({ track });
  } catch (error) {
    console.error('Error creating/finding track:', error);
    return NextResponse.json({ error: 'Failed to process track' }, { status: 500 });
  }
}
