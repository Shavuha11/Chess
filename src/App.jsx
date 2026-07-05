import { useState, useCallback, useEffect, useRef } from 'react'
import { Chess } from 'chess.js'
import './App.css'

const PIECE_UNICODE = {
  wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1']

const INITIAL_TIME = 15 * 60 // 15 минут в секундах

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds))
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

function App() {
  const [game, setGame] = useState(() => new Chess())
  const [selected, setSelected] = useState(null)
  const [legalMoves, setLegalMoves] = useState([])
  const [lastMove, setLastMove] = useState(null)

  const [whiteTime, setWhiteTime] = useState(INITIAL_TIME)
  const [blackTime, setBlackTime] = useState(INITIAL_TIME)
  const [timeoutWinner, setTimeoutWinner] = useState(null) // 'w' | 'b' | null
  const [hasStarted, setHasStarted] = useState(false) // таймер запускается после первого хода

  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  const intervalRef = useRef(null)
  const board = game.board()

  const gameOver = game.isGameOver() || timeoutWinner !== null

  // ── Таймер ──
  useEffect(() => {
    if (!hasStarted || gameOver) {
      clearInterval(intervalRef.current)
      return
    }

    intervalRef.current = setInterval(() => {
      if (game.turn() === 'w') {
        setWhiteTime(prev => {
          const next = prev - 0.1
          if (next <= 0) {
            setTimeoutWinner('b')
            return 0
          }
          return next
        })
      } else {
        setBlackTime(prev => {
          const next = prev - 0.1
          if (next <= 0) {
            setTimeoutWinner('w')
            return 0
          }
          return next
        })
      }
    }, 100)

    return () => clearInterval(intervalRef.current)
  }, [hasStarted, gameOver, game])

  function resetGame() {
    clearInterval(intervalRef.current)
    setGame(new Chess())
    setSelected(null)
    setLegalMoves([])
    setLastMove(null)
    setWhiteTime(INITIAL_TIME)
    setBlackTime(INITIAL_TIME)
    setTimeoutWinner(null)
    setHasStarted(false)
  }

  function adjustTime(deltaSeconds) {
    setWhiteTime(prev => Math.max(0, prev + deltaSeconds))
    setBlackTime(prev => Math.max(0, prev + deltaSeconds))
    setMenuOpen(false)
  }

  // Закрытие меню по клику вне его
  useEffect(() => {
    if (!menuOpen) return
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [menuOpen])

  const handleSquareClick = useCallback((square) => {
    if (gameOver) return

    const piece = game.get(square)

    if (selected) {
      // Try to make a move
      if (legalMoves.includes(square)) {
        const gameCopy = new Chess(game.fen())
        const moveObj = { from: selected, to: square, promotion: 'q' }
        const result = gameCopy.move(moveObj)
        if (result) {
          setGame(gameCopy)
          setLastMove({ from: selected, to: square })
          setSelected(null)
          setLegalMoves([])
          if (!hasStarted) setHasStarted(true)
          return
        }
      }

      // Clicked another own piece — reselect
      if (piece && piece.color === game.turn()) {
        const moves = game.moves({ square, verbose: true }).map(m => m.to)
        setSelected(square)
        setLegalMoves(moves)
        return
      }

      // Deselect
      setSelected(null)
      setLegalMoves([])
    } else {
      // Select a piece
      if (piece && piece.color === game.turn()) {
        const moves = game.moves({ square, verbose: true }).map(m => m.to)
        setSelected(square)
        setLegalMoves(moves)
      }
    }
  }, [game, selected, legalMoves, gameOver, hasStarted])

  function getStatus() {
    if (timeoutWinner) {
      const winner = timeoutWinner === 'w' ? 'Белые' : 'Чёрные'
      const loser = timeoutWinner === 'w' ? 'у чёрных' : 'у белых'
      return { text: `Время вышло ${loser}! ${winner} победили 🏆`, type: 'checkmate' }
    }
    if (game.isCheckmate()) {
      const winner = game.turn() === 'w' ? 'Чёрные' : 'Белые'
      return { text: `Мат! ${winner} победили 🏆`, type: 'checkmate' }
    }
    if (game.isDraw()) {
      if (game.isStalemate()) return { text: 'Пат — ничья', type: 'draw' }
      if (game.isThreefoldRepetition()) return { text: 'Троекратное повторение — ничья', type: 'draw' }
      if (game.isInsufficientMaterial()) return { text: 'Недостаточно материала — ничья', type: 'draw' }
      return { text: 'Ничья', type: 'draw' }
    }
    if (game.isCheck()) {
      const whose = game.turn() === 'w' ? 'Белым' : 'Чёрным'
      return { text: `Шах ${whose}! ⚠️`, type: 'check' }
    }
    const turn = game.turn() === 'w' ? 'Белые' : 'Чёрные'
    return { text: `Ход: ${turn}`, type: 'normal' }
  }

  const status = getStatus()
  const activeColor = !gameOver ? game.turn() : null

  return (
    <div className="app">
      <header className="header">
        <h1 className="title">♟ Шахматы</h1>
        <div className="avatar-menu" ref={menuRef}>
          <button
            className="avatar-btn"
            onClick={() => setMenuOpen(o => !o)}
            aria-label="Управление временем"
          >
            ⏱
          </button>
          {menuOpen && (
            <div className="time-menu">
              <span className="time-menu-label">Время обоим</span>
              <div className="time-menu-buttons">
                <button className="time-btn minus" onClick={() => adjustTime(-5 * 60)}>−5 мин</button>
                <button className="time-btn plus" onClick={() => adjustTime(5 * 60)}>+5 мин</button>
              </div>
            </div>
          )}
        </div>
      </header>

      <div className="game-area">
        <div className={`status-bar status-${status.type}`}>
          {status.text}
        </div>

        <div className="clocks">
          <div className={`clock clock-black ${activeColor === 'b' ? 'active' : ''} ${blackTime <= 30 ? 'low-time' : ''}`}>
            <span className="clock-label">Чёрные</span>
            <span className="clock-time">{formatTime(blackTime)}</span>
          </div>
          <div className={`clock clock-white ${activeColor === 'w' ? 'active' : ''} ${whiteTime <= 30 ? 'low-time' : ''}`}>
            <span className="clock-label">Белые</span>
            <span className="clock-time">{formatTime(whiteTime)}</span>
          </div>
        </div>

        <div className="board-wrapper">
          <div className="rank-labels left">
            {RANKS.map(r => <span key={r} className="rank-label">{r}</span>)}
          </div>

          <div className="board">
            {RANKS.map((rank, rankIdx) =>
              FILES.map((file, fileIdx) => {
                const square = file + rank
                const piece = board[rankIdx][fileIdx]
                const isLight = (rankIdx + fileIdx) % 2 === 0
                const isSelected = selected === square
                const isLegal = legalMoves.includes(square)
                const isLastFrom = lastMove?.from === square
                const isLastTo = lastMove?.to === square
                const hasPiece = !!piece

                return (
                  <div
                    key={square}
                    className={[
                      'square',
                      isLight ? 'light' : 'dark',
                      isSelected ? 'selected' : '',
                      isLastFrom || isLastTo ? 'last-move' : '',
                    ].join(' ')}
                    onClick={() => handleSquareClick(square)}
                  >
                    {isLegal && (
                      <div className={hasPiece ? 'capture-hint' : 'move-hint'} />
                    )}
                    {piece && (
                      <span className={`piece piece-${piece.color}`}>
                        {PIECE_UNICODE[piece.color + piece.type.toUpperCase()]}
                      </span>
                    )}
                  </div>
                )
              })
            )}
          </div>

          <div className="rank-labels right">
            {RANKS.map(r => <span key={r} className="rank-label">{r}</span>)}
          </div>
        </div>

        <div className="file-labels">
          {FILES.map(f => <span key={f} className="file-label">{f}</span>)}
        </div>

        <button className="new-game-btn" onClick={resetGame}>
          Новая игра
        </button>
      </div>
    </div>
  )
}

export default App