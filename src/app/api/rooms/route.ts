import { NextRequest, NextResponse } from 'next/server';
import { getUserRooms, createRoom, getPublicRooms } from '@/lib/actions';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const publicOnly = searchParams.get('public') === 'true';

    if (publicOnly) {
      const rooms = await getPublicRooms();
      return NextResponse.json({ rooms });
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    const rooms = await getUserRooms(userId);
    return NextResponse.json({ rooms });
  } catch (error) {
    console.error('Error fetching rooms:', error);
    return NextResponse.json({ error: 'Failed to fetch rooms' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, name, description, isPublic, isFocusMode, maxParticipants } = body;

    if (!userId || !name) {
      return NextResponse.json({ error: 'User ID and room name are required' }, { status: 400 });
    }

    const room = await createRoom(userId, {
      name,
      description,
      isPublic,
      isFocusMode,
      maxParticipants
    });

    return NextResponse.json({ room }, { status: 201 });
  } catch (error) {
    console.error('Error creating room:', error);
    return NextResponse.json({ error: 'Failed to create room' }, { status: 500 });
  }
}
