import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const queueItemId = searchParams.get('id');
    const roomId = searchParams.get('roomId');

    if (!queueItemId || !roomId) {
      return NextResponse.json({ error: 'Queue item ID and room ID are required' }, { status: 400 });
    }

    await prisma.queueItem.delete({
      where: { id: parseInt(queueItemId) }
    });

    const remainingItems = await prisma.queueItem.findMany({
      where: { roomId },
      orderBy: { position: 'asc' }
    });

    for (let i = 0; i < remainingItems.length; i++) {
      await prisma.queueItem.update({
        where: { id: remainingItems[i].id },
        data: { position: i + 1 }
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error removing from queue:', error);
    return NextResponse.json({ error: 'Failed to remove from queue' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { queueItemId, newPosition, roomId } = body;

    if (!queueItemId || newPosition === undefined || !roomId) {
      return NextResponse.json({ error: 'Queue item ID, new position, and room ID are required' }, { status: 400 });
    }

    const currentItem = await prisma.queueItem.findFirst({
      where: { id: queueItemId, roomId }
    });

    if (!currentItem) {
      return NextResponse.json({ error: 'Queue item not found' }, { status: 404 });
    }

    const oldPosition = currentItem.position;

    if (oldPosition === newPosition) {
      return NextResponse.json({ success: true });
    }

    if (oldPosition < newPosition) {
      await prisma.queueItem.updateMany({
        where: {
          roomId,
          position: { gt: oldPosition, lte: newPosition }
        },
        data: {
          position: { decrement: 1 }
        }
      });
    } else {
      await prisma.queueItem.updateMany({
        where: {
          roomId,
          position: { gte: newPosition, lt: oldPosition }
        },
        data: {
          position: { increment: 1 }
        }
      });
    }

    await prisma.queueItem.update({
      where: { id: queueItemId },
      data: { position: newPosition }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error reordering queue:', error);
    return NextResponse.json({ error: 'Failed to reorder queue' }, { status: 500 });
  }
}
