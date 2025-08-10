import { createContext, useContext, useEffect, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import './App.css'


interface User {
  id: string;
  name: string;
}
type UserID = string

interface Match {
  id: string;
  player1: User;
  player2: User;
  board: (null | "X" | "O")[][];
  turn: number;       // 0 or 1, could also make a union type: 0 | 1
  gameOver: boolean;
  winner: User | null;
};

interface AppContextProps {
  user: User | null,
  users: User[],
  match: Match | null
  invites: UserID[],
  socket: Socket | null
  invitePlayer: (id: UserID) => void
  acceptInvite: (id: UserID) => void
  clickCell: (matchID: string, row: number, col: number) => void
}
const AppContext = createContext<AppContextProps | null>(null)

function useAppContext() {
  const context = useContext(AppContext)
  if (context === null) {
    throw new Error('useAppContext must be used within a AppContextProvider')
  }
  return context;
}

function AppContextProvider({ children }: { children: React.ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [users, setUsers] = useState<User[]>([])
  const [invites, setInvites] = useState<UserID[]>([])
  const [match, setMatch] = useState<Match | null>(null)

  const invitePlayer = (id: UserID) => {
    socket?.emit('invitePlayer', id)
  }
  const acceptInvite = (id: UserID) => {
    if (invites.indexOf(id) === -1) return
    socket?.emit('acceptInvite', id)
    // remove invite
    setInvites((invites) => invites.filter((invite) => invite !== id))
  }
  const clickCell = (matchID: string, row: number, col: number) => {
    if (!match) return
    socket?.emit('clickCell', { matchID, row, col })
  }


  const value: AppContextProps = {
    user, socket, users, invites, match,


    invitePlayer, acceptInvite, clickCell
  }

  useEffect(() => {
    const newSocket = io('http://localhost:3000')
    setSocket(newSocket)

    newSocket.on("loggedIn", (user: User) => {
      setUser(user)
    })

    newSocket.on("users", (users: User[]) => {
      setUsers(users)
    })

    newSocket.on("invite", (inviterID: UserID) => {
      setInvites((invites) => [...invites, inviterID])
    })

    newSocket.on("match", (match: Match) => {
      setMatch(match)
    })

    return () => {
      newSocket.close()
    }
  }, [])

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  )
}
function Login() {
  const { socket } = useAppContext();
  const [name, setName] = useState('');
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (!name) return;
    event.preventDefault();
    socket?.emit('login', name);
  };
  return (
    <form onSubmit={handleSubmit} className="login-form panel">
      <input value={name} onChange={(e) => setName(e.target.value)} type="text" placeholder="Nickname" />
      <button type="submit">Start</button>
    </form>
  );
}
function Lobby() {
  const { user, users, invitePlayer } = useAppContext();
  if (!user) return null;
  return (
    <div className="lobby panel">
      {users.map((_user, index) => {
        const isMe = _user.id === user.id;
        return (
          <p
            key={_user.id ?? index}
            className={`player ${isMe ? 'me' : 'clickable'}`}
            onClick={() => !isMe && invitePlayer(_user.id)}
            role={isMe ? undefined : 'button'}
            tabIndex={isMe ? -1 : 0}
            onKeyDown={(e) => { if (!isMe && (e.key === 'Enter' || e.key === ' ')) invitePlayer(_user.id); }}
          >
            {isMe ? `(You) ${user.name}` : _user.name}
          </p>
        );
      })}
      <MatchInvites />
    </div>
  );
}

function MatchInvites() {
  const { users, invites, acceptInvite } = useAppContext();
  if (invites.length === 0) return null;
  return (
    <div className="match-invites panel">
      <h3>Match Invites</h3>
      {invites.map((id, index) => (
        <div className="match-invite" key={id ?? index}>
          {users.find((u) => u.id === id)?.name ?? 'Unknown'}
          <button onClick={() => acceptInvite(id)}>Accept</button>
        </div>
      ))}
    </div>
  );
}


const MatchView: React.FC = () => {
  const { match, clickCell } = useAppContext();
  if (!match) return null;

  const currentPlayer = match.turn === 0 ? match.player1 : match.player2;

  return (
    <div className="match-view panel">
      <h2>Match</h2>
      <div className="match-info">
        <p><strong>Player 1:</strong> {match.player1.name}</p>
        <p><strong>Player 2:</strong> {match.player2.name}</p>
        {match.gameOver ? (
          <p className="status">Winner: {match.winner ? match.winner.name : "It's a draw!"}</p>
        ) : (
          <p className="status">Turn: {currentPlayer.name}</p>
        )}
      </div>

      <div className="board">
        {match.board.map((row, rowIndex) => (
          <div className="board-row" key={rowIndex}>
            {row.map((cell, colIndex) => {
              const isEmpty = cell === null;
              return (
                <div
                  className={`board-cell ${isEmpty ? 'empty' : 'filled'}`}
                  key={colIndex}
                  onClick={() => { if (isEmpty) clickCell(match.id, rowIndex, colIndex); }}
                  aria-disabled={!isEmpty}
                >
                  {cell ?? ''}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

function TicTacToe() {
  const { user, match } = useAppContext()
  return (
    <div>
      {user ? (match ? <MatchView /> : <Lobby />) : (<Login />)}
    </div>
  )
}

function App() {
  return (
    <AppContextProvider>
      <TicTacToe />
    </AppContextProvider>
  )
}

export default App
