import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';

interface SocketContextValue {
  socket: Socket | null;
  connected: boolean;
}

const SocketContext = createContext<SocketContextValue>({ socket: null, connected: false });

export function SocketProvider({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    // Em dev, VITE_SERVER_URL é vazio → usa o proxy do Vite (mesma origem).
    // Em produção, aponta para o backend publicado ( Railway/Render/VPS).
    const serverUrl = import.meta.env.VITE_SERVER_URL || undefined;

    const newSocket = io(serverUrl, {
      path: '/socket.io',
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 1000,
      transports: ['websocket', 'polling'],
    });

    newSocket.on('connect', () => {
      console.log('[socket] connected', newSocket.id);
      setConnected(true);
    });
    newSocket.on('disconnect', () => {
      console.log('[socket] disconnected');
      setConnected(false);
    });
    newSocket.on('connect_error', (err) => {
      console.error('[socket] error', err.message);
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, []);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
